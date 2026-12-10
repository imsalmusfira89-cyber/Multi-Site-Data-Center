import json
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.auth import hash_password
from app.models import AuditLog, BackupRecord, DrEvent, SiteState, User


def seed_initial_data(db: Session) -> None:
    """Populate initial RBAC users, site topology state, backups, and baseline DR drill history."""
    if db.query(User).count() == 0:
        users = [
            User(
                username="admin",
                full_name="Site Reliability Admin",
                role="admin",
                password_hash=hash_password("Admin@SNA2026!"),
            ),
            User(
                username="operator",
                full_name="NOC Platform Operator",
                role="operator",
                password_hash=hash_password("Operator@SNA2026!"),
            ),
            User(
                username="viewer",
                full_name="Audit Read-Only Viewer",
                role="viewer",
                password_hash=hash_password("Viewer@SNA2026!"),
            ),
        ]
        db.add_all(users)

    if db.query(SiteState).count() == 0:
        sites = [
            SiteState(
                id="site-a",
                name="Primary Data Center (Site A)",
                cidr="10.10.0.0/24",
                api_vip="10.10.0.10",
                vpn_peer_ip="172.31.0.1",
                role="primary",
                status="healthy",
                is_active_traffic=1,
            ),
            SiteState(
                id="site-b",
                name="Disaster Recovery Site (Site B)",
                cidr="10.20.0.0/24",
                api_vip="10.20.0.10",
                vpn_peer_ip="172.31.0.2",
                role="standby",
                status="healthy",
                is_active_traffic=0,
            ),
        ]
        db.add_all(sites)

    now = datetime.now(timezone.utc)
    if db.query(BackupRecord).count() == 0:
        backups = [
            BackupRecord(
                backup_name="velero-sna-hourly-20261208T0800",
                site_id="site-a",
                backup_type="velero",
                namespaces="sna-platform,database",
                status="Completed",
                size_mb=214.5,
                replicated_to_peer=1,
                triggered_by="system-cron",
                created_at=now - timedelta(minutes=35),
            ),
            BackupRecord(
                backup_name="cnpg-basebackup-20261208T0700",
                site_id="site-a",
                backup_type="cnpg",
                namespaces="database",
                status="Completed",
                size_mb=96.2,
                replicated_to_peer=1,
                triggered_by="cnpg-scheduler",
                created_at=now - timedelta(hours=1, minutes=35),
            ),
            BackupRecord(
                backup_name="etcd-snapshot-20261208T0830",
                site_id="site-a",
                backup_type="etcd",
                namespaces="kube-system",
                status="Completed",
                size_mb=42.8,
                replicated_to_peer=1,
                triggered_by="etcd-timer",
                created_at=now - timedelta(minutes=12),
            ),
        ]
        db.add_all(backups)

    if db.query(DrEvent).count() == 0:
        dr_events = [
            DrEvent(
                action="drill",
                source_site="site-a",
                target_site="site-b",
                status="completed",
                rto_seconds=38.4,
                rpo_seconds=14.2,
                steps_json=json.dumps([
                    {"step": "Verify site-b cluster & WireGuard tunnel", "status": "completed", "duration_sec": 3.1},
                    {"step": "Promote CloudNativePG replica", "status": "completed", "duration_sec": 18.6},
                    {"step": "Switch HAProxy edge VIP", "status": "completed", "duration_sec": 2.4},
                ]),
                initiated_by="admin",
                reason="Initial Site A -> Site B baseline DR verification",
                created_at=now - timedelta(days=1),
            ),
            DrEvent(
                action="failback",
                source_site="site-b",
                target_site="site-a",
                status="completed",
                rto_seconds=31.7,
                rpo_seconds=9.8,
                steps_json=json.dumps([
                    {"step": "Re-sync WAL archive to Site A", "status": "completed", "duration_sec": 12.0},
                    {"step": "Switch HAProxy edge VIP to Site A", "status": "completed", "duration_sec": 2.1},
                ]),
                initiated_by="admin",
                reason="Scheduled failback to primary Site A",
                created_at=now - timedelta(hours=18),
            ),
        ]
        db.add_all(dr_events)

    if db.query(AuditLog).count() == 0:
        db.add(
            AuditLog(
                actor="system",
                actor_role="admin",
                action="platform.bootstrap",
                resource="sna-platform",
                site_id="site-a",
                status="success",
                details="Initial database schema seeded",
                created_at=now - timedelta(days=1),
            )
        )

    db.commit()
