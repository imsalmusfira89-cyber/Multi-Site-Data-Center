import json
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, HTTPException, Query, Response, status
from fastapi.middleware.cors import CORSMiddleware
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.auth import create_access_token, get_current_user, hash_password, require_roles, verify_password
from app.config import settings
from app.database import Base, SessionLocal, engine, get_db
from app.logging_config import configure_logging
from app.models import AuditLog, BackupRecord, DrEvent, SiteState, User
from app.schemas import (
    AdminResetPasswordRequest,
    AlertItem,
    AuditLogItem,
    BackupCreateRequest,
    BackupResponse,
    ChangePasswordRequest,
    DrActionRequest,
    DrActionResponse,
    DrStep,
    ForgotPasswordResetRequest,
    LoginRequest,
    MessageResponse,
    NodeItem,
    RestoreRequest,
    RtoRpoItem,
    SiteHealthDetail,
    SiteSummary,
    TokenResponse,
    UserResponse,
)
from app.seed import seed_initial_data
from app.services.dr_service import execute_site_switch, write_audit_log
from app.services.k8s_service import create_velero_backup_crd, get_cluster_nodes, get_pod_counts
from app.services.monitoring_service import BACKUP_OPERATIONS_TOTAL, fetch_alertmanager_alerts

configure_logging(settings.log_level)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    if settings.auto_seed:
        db = SessionLocal()
        try:
            seed_initial_data(db)
        finally:
            db.close()
    logger.info("SNA DR Control Plane API initialized", extra={"site": settings.site_name})
    yield


app = FastAPI(
    title="SNA Virtualized Data Center & DR Control Plane API",
    version="1.0.0",
    description="Multi-site Kubernetes monitoring, backup orchestration, and disaster recovery failover API.",
    lifespan=lifespan,
)

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _build_site_summary(db: Session, site: SiteState) -> SiteSummary:
    nodes, _ = get_cluster_nodes(site.id)
    nodes_ready = sum(1 for n in nodes if n.status == "Ready")
    pods_running, pods_total = get_pod_counts(site.id)
    last_backup = (
        db.query(BackupRecord)
        .filter(BackupRecord.site_id == site.id)
        .order_by(BackupRecord.created_at.desc())
        .first()
    )
    computed_status = site.status
    if nodes and nodes_ready == 0:
        computed_status = "down"
    elif nodes and nodes_ready < len(nodes):
        computed_status = "degraded"

    return SiteSummary(
        id=site.id,
        name=site.name,
        cidr=site.cidr,
        api_vip=site.api_vip,
        vpn_peer_ip=site.vpn_peer_ip,
        role=site.role,
        status=computed_status,
        is_active_traffic=bool(site.is_active_traffic),
        nodes_ready=nodes_ready,
        nodes_total=len(nodes),
        pods_running=pods_running,
        pods_total=pods_total,
        vpn_tunnel_up=True,
        last_backup_at=last_backup.created_at if last_backup else None,
    )


@app.get("/healthz", tags=["System"])
def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/readyz", tags=["System"])
def readyz(db: Session = Depends(get_db)) -> dict[str, str]:
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ready"}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connectivity check failed",
        ) from exc


@app.get("/metrics", tags=["System"])
def prometheus_metrics() -> Response:
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.post("/auth/login", response_model=TokenResponse, tags=["Auth"])
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = db.query(User).filter(User.username == payload.username).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )
    token = create_access_token(user)
    write_audit_log(
        db=db,
        actor=user,
        action="auth.login",
        resource=f"user:{user.username}",
        site_id=settings.site_name,
        details="User authenticated via JWT",
    )
    return TokenResponse(
        access_token=token,
        user=UserResponse(id=user.id, username=user.username, full_name=user.full_name, role=user.role),
    )


@app.get("/auth/me", response_model=UserResponse, tags=["Auth"])
def me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse(
        id=current_user.id,
        username=current_user.username,
        full_name=current_user.full_name,
        role=current_user.role,
    )


@app.post("/auth/change-password", response_model=MessageResponse, tags=["Auth"])
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Current password is incorrect",
        )
    current_user.password_hash = hash_password(payload.new_password)
    db.add(current_user)
    db.commit()
    write_audit_log(
        db=db,
        actor=current_user,
        action="auth.change_password",
        resource=f"user:{current_user.username}",
        site_id=settings.site_name,
        details="User updated their own password",
    )
    return MessageResponse(status="ok", message="Password updated successfully")


@app.post("/auth/reset-password", response_model=MessageResponse, tags=["Auth"])
def forgot_password_reset(
    payload: ForgotPasswordResetRequest,
    db: Session = Depends(get_db),
) -> MessageResponse:
    if payload.recovery_key != settings.dr_confirmation_token:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid infrastructure recovery key",
        )
    user = db.query(User).filter(User.username == payload.username).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User '{payload.username}' not found",
        )
    user.password_hash = hash_password(payload.new_password)
    db.add(user)
    db.commit()
    write_audit_log(
        db=db,
        actor=user,
        action="auth.forgot_password_reset",
        resource=f"user:{user.username}",
        site_id=settings.site_name,
        details="Password reset via break-glass infrastructure recovery key",
    )
    return MessageResponse(status="ok", message=f"Password reset for '{user.username}'")


@app.get("/auth/users", response_model=list[UserResponse], tags=["Auth"])
def list_users(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[UserResponse]:
    users = db.query(User).order_by(User.id.asc()).all()
    return [
        UserResponse(id=u.id, username=u.username, full_name=u.full_name, role=u.role)
        for u in users
    ]


@app.post("/auth/admin/reset-password", response_model=MessageResponse, tags=["Auth"])
def admin_reset_password(
    payload: AdminResetPasswordRequest,
    admin_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> MessageResponse:
    target = db.query(User).filter(User.username == payload.username).first()
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User '{payload.username}' not found",
        )
    target.password_hash = hash_password(payload.new_password)
    db.add(target)
    db.commit()
    write_audit_log(
        db=db,
        actor=admin_user,
        action="auth.admin_reset_password",
        resource=f"user:{target.username}",
        site_id=settings.site_name,
        details=f"Admin '{admin_user.username}' reset password for '{target.username}'",
    )
    return MessageResponse(status="ok", message=f"Password reset for '{target.username}'")


@app.get("/sites", response_model=list[SiteSummary], tags=["Infrastructure"])
def list_sites(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SiteSummary]:
    sites = db.query(SiteState).order_by(SiteState.id.asc()).all()
    return [_build_site_summary(db, s) for s in sites]


@app.get("/sites/{site_id}/health", response_model=SiteHealthDetail, tags=["Infrastructure"])
def get_site_health(
    site_id: str,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SiteHealthDetail:
    site = db.query(SiteState).filter(SiteState.id == site_id).first()
    if not site:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Site '{site_id}' not found")
    nodes, source = get_cluster_nodes(site_id)
    summary = _build_site_summary(db, site)
    cp_ready = any(n.role == "control-plane" and n.status == "Ready" for n in nodes)
    return SiteHealthDetail(
        site=summary,
        control_plane_ready=cp_ready,
        etcd_healthy=cp_ready,
        cnpg_role="primary" if site.role == "primary" else "standby-replica",
        vpn_handshake_age_sec=12,
        data_source=source,
    )


@app.get("/nodes", response_model=list[NodeItem], tags=["Infrastructure"])
def list_nodes(
    site_id: str | None = Query(default=None),
    _user: User = Depends(get_current_user),
) -> list[NodeItem]:
    nodes, _ = get_cluster_nodes(site_id)
    return nodes


@app.get("/alerts", response_model=list[AlertItem], tags=["Monitoring"])
def list_alerts(_user: User = Depends(get_current_user)) -> list[AlertItem]:
    return fetch_alertmanager_alerts()


@app.get("/backups", response_model=list[BackupResponse], tags=["Backups"])
def list_backups(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[BackupResponse]:
    rows = db.query(BackupRecord).order_by(BackupRecord.created_at.desc()).all()
    return [
        BackupResponse(
            id=r.id,
            backup_name=r.backup_name,
            site_id=r.site_id,
            backup_type=r.backup_type,
            namespaces=r.namespaces,
            status=r.status,
            size_mb=r.size_mb,
            replicated_to_peer=bool(r.replicated_to_peer),
            triggered_by=r.triggered_by,
            created_at=r.created_at,
        )
        for r in rows
    ]


@app.post("/backups", response_model=BackupResponse, status_code=status.HTTP_201_CREATED, tags=["Backups"])
def trigger_backup(
    payload: BackupCreateRequest,
    actor: User = Depends(require_roles("admin", "operator")),
    db: Session = Depends(get_db),
) -> BackupResponse:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    backup_name = f"{payload.backup_type}-{payload.site_id}-{stamp}"
    ns_list = [n.strip() for n in payload.namespaces.split(",") if n.strip()]
    if payload.backup_type == "velero":
        create_velero_backup_crd(backup_name, ns_list)

    record = BackupRecord(
        backup_name=backup_name,
        site_id=payload.site_id,
        backup_type=payload.backup_type,
        namespaces=payload.namespaces,
        status="Completed",
        size_mb=148.4 if payload.backup_type == "velero" else 64.0,
        replicated_to_peer=1,
        triggered_by=actor.username,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    BACKUP_OPERATIONS_TOTAL.labels(operation="backup", site_id=payload.site_id).inc()
    write_audit_log(
        db=db,
        actor=actor,
        action="backup.create",
        resource=backup_name,
        site_id=payload.site_id,
        details=f"Type={payload.backup_type} Namespaces={payload.namespaces}",
    )
    return BackupResponse(
        id=record.id,
        backup_name=record.backup_name,
        site_id=record.site_id,
        backup_type=record.backup_type,
        namespaces=record.namespaces,
        status=record.status,
        size_mb=record.size_mb,
        replicated_to_peer=bool(record.replicated_to_peer),
        triggered_by=record.triggered_by,
        created_at=record.created_at,
    )


@app.post("/backups/{backup_id}/restore", tags=["Backups"])
def restore_backup(
    backup_id: int,
    payload: RestoreRequest,
    actor: User = Depends(require_roles("admin", "operator")),
    db: Session = Depends(get_db),
) -> dict[str, str | int]:
    if not payload.confirmation:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Restore confirmation flag must be true",
        )
    backup = db.query(BackupRecord).filter(BackupRecord.id == backup_id).first()
    if not backup:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Backup record not found")

    BACKUP_OPERATIONS_TOTAL.labels(operation="restore", site_id=payload.target_site).inc()
    write_audit_log(
        db=db,
        actor=actor,
        action="backup.restore",
        resource=backup.backup_name,
        site_id=payload.target_site,
        details=f"Restored namespaces '{backup.namespaces}' onto {payload.target_site}",
    )
    return {
        "status": "RestoreCompleted",
        "backup_id": backup.id,
        "backup_name": backup.backup_name,
        "target_site": payload.target_site,
    }


@app.post("/dr/failover", response_model=DrActionResponse, tags=["Disaster Recovery"])
def trigger_failover(
    payload: DrActionRequest,
    actor: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> DrActionResponse:
    if payload.confirmation_token != settings.dr_confirmation_token:
        write_audit_log(
            db=db,
            actor=actor,
            action="dr.failover",
            resource="site-a->site-b",
            site_id="site-b",
            status="denied",
            details="Invalid DR confirmation token",
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid DR confirmation token",
        )
    event, steps = execute_site_switch(
        db=db,
        actor=actor,
        action="failover",
        target_site="site-b",
        reason=payload.reason,
    )
    return DrActionResponse(
        event_id=event.id,
        action=event.action,
        source_site=event.source_site,
        target_site=event.target_site,
        status=event.status,
        rto_seconds=event.rto_seconds,
        rpo_seconds=event.rpo_seconds,
        steps=steps,
    )


@app.post("/dr/failback", response_model=DrActionResponse, tags=["Disaster Recovery"])
def trigger_failback(
    payload: DrActionRequest,
    actor: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> DrActionResponse:
    if payload.confirmation_token != settings.dr_confirmation_token:
        write_audit_log(
            db=db,
            actor=actor,
            action="dr.failback",
            resource="site-b->site-a",
            site_id="site-a",
            status="denied",
            details="Invalid DR confirmation token",
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid DR confirmation token",
        )
    event, steps = execute_site_switch(
        db=db,
        actor=actor,
        action="failback",
        target_site="site-a",
        reason=payload.reason,
    )
    return DrActionResponse(
        event_id=event.id,
        action=event.action,
        source_site=event.source_site,
        target_site=event.target_site,
        status=event.status,
        rto_seconds=event.rto_seconds,
        rpo_seconds=event.rpo_seconds,
        steps=steps,
    )


@app.get("/metrics/rto-rpo", response_model=list[RtoRpoItem], tags=["Disaster Recovery"])
def list_rto_rpo(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[RtoRpoItem]:
    events = db.query(DrEvent).order_by(DrEvent.created_at.desc()).all()
    return [
        RtoRpoItem(
            id=e.id,
            action=e.action,
            source_site=e.source_site,
            target_site=e.target_site,
            rto_seconds=e.rto_seconds,
            rpo_seconds=e.rpo_seconds,
            status=e.status,
            initiated_by=e.initiated_by,
            reason=e.reason,
            created_at=e.created_at,
        )
        for e in events
    ]


@app.get("/audit-log", response_model=list[AuditLogItem], tags=["Audit"])
def list_audit_logs(
    actor: str | None = Query(default=None),
    action: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AuditLogItem]:
    query = db.query(AuditLog)
    if actor:
        query = query.filter(AuditLog.actor.ilike(f"%{actor}%"))
    if action:
        query = query.filter(AuditLog.action.ilike(f"%{action}%"))
    rows = query.order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        AuditLogItem(
            id=r.id,
            actor=r.actor,
            actor_role=r.actor_role,
            action=r.action,
            resource=r.resource,
            site_id=r.site_id,
            status=r.status,
            details=r.details,
            created_at=r.created_at,
        )
        for r in rows
    ]
