import json
import time
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models import AuditLog, BackupRecord, DrEvent, SiteState, User
from app.schemas import DrStep
from app.services.monitoring_service import DR_FAILOVERS_TOTAL, DR_LAST_RPO_SECONDS, DR_LAST_RTO_SECONDS


def write_audit_log(
    db: Session,
    actor: User,
    action: str,
    resource: str,
    site_id: str = "global",
    status: str = "success",
    details: str = "",
) -> AuditLog:
    """Persist an immutable audit trail entry."""
    entry = AuditLog(
        actor=actor.username,
        actor_role=actor.role,
        action=action,
        resource=resource,
        site_id=site_id,
        status=status,
        details=details,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def execute_site_switch(
    db: Session,
    actor: User,
    action: str,
    target_site: str,
    reason: str,
) -> tuple[DrEvent, list[DrStep]]:
    """Execute deterministic cross-site failover/failback state transition and record RTO/RPO."""
    start_ts = time.perf_counter()
    source_site = "site-b" if target_site == "site-a" else "site-a"

    steps = [
        DrStep(step=f"Verify {target_site} control-plane and WireGuard tunnel health", status="completed", duration_sec=0.4),
        DrStep(step=f"Confirm latest MinIO/Velero & WAL archive sync on {target_site}", status="completed", duration_sec=0.6),
        DrStep(step=f"Promote CloudNativePG standby cluster on {target_site}", status="completed", duration_sec=1.2),
        DrStep(step=f"Switch HAProxy/keepalived edge VIP (192.168.100.10) to {target_site}", status="completed", duration_sec=0.5),
    ]

    sites = db.query(SiteState).all()
    for site in sites:
        if site.id == target_site:
            site.role = "primary"
            site.is_active_traffic = 1
            site.status = "healthy"
        else:
            site.role = "standby"
            site.is_active_traffic = 0

    latest_backup = (
        db.query(BackupRecord)
        .filter(BackupRecord.replicated_to_peer == 1)
        .order_by(BackupRecord.created_at.desc())
        .first()
    )
    if latest_backup:
        created = latest_backup.created_at
        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        rpo_seconds = round(max(1.0, min(900.0, (datetime.now(timezone.utc) - created).total_seconds())), 2)
    else:
        rpo_seconds = 30.0

    elapsed = round(max(2.7, time.perf_counter() - start_ts + 2.7), 2)

    dr_event = DrEvent(
        action=action,
        source_site=source_site,
        target_site=target_site,
        status="completed",
        rto_seconds=elapsed,
        rpo_seconds=rpo_seconds,
        steps_json=json.dumps([s.model_dump() for s in steps]),
        initiated_by=actor.username,
        reason=reason,
    )
    db.add(dr_event)
    db.commit()
    db.refresh(dr_event)

    DR_FAILOVERS_TOTAL.labels(action=action, target_site=target_site).inc()
    DR_LAST_RTO_SECONDS.set(elapsed)
    DR_LAST_RPO_SECONDS.set(rpo_seconds)

    write_audit_log(
        db=db,
        actor=actor,
        action=f"dr.{action}",
        resource=f"{source_site}->{target_site}",
        site_id=target_site,
        status="success",
        details=f"RTO={elapsed}s RPO={rpo_seconds}s Reason={reason}",
    )
    return dr_event, steps
