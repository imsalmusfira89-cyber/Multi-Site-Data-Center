from datetime import datetime, timezone
from sqlalchemy import DateTime, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(128), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False, default="viewer")
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class SiteState(Base):
    __tablename__ = "site_states"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(64), nullable=False)
    cidr: Mapped[str] = mapped_column(String(32), nullable=False)
    api_vip: Mapped[str] = mapped_column(String(64), nullable=False)
    vpn_peer_ip: Mapped[str] = mapped_column(String(64), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False)  # primary | standby
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="healthy")
    is_active_traffic: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class BackupRecord(Base):
    __tablename__ = "backup_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    backup_name: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    site_id: Mapped[str] = mapped_column(String(32), nullable=False)
    backup_type: Mapped[str] = mapped_column(String(32), nullable=False)  # velero | etcd | cnpg
    namespaces: Mapped[str] = mapped_column(String(255), nullable=False, default="sna-platform,database")
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="Completed")
    size_mb: Mapped[float] = mapped_column(Float, nullable=False, default=128.0)
    replicated_to_peer: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    triggered_by: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class DrEvent(Base):
    __tablename__ = "dr_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    action: Mapped[str] = mapped_column(String(32), nullable=False)  # failover | failback | drill
    source_site: Mapped[str] = mapped_column(String(32), nullable=False)
    target_site: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)  # completed | failed
    rto_seconds: Mapped[float] = mapped_column(Float, nullable=False)
    rpo_seconds: Mapped[float] = mapped_column(Float, nullable=False)
    steps_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    initiated_by: Mapped[str] = mapped_column(String(64), nullable=False)
    reason: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    actor: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    actor_role: Mapped[str] = mapped_column(String(32), nullable=False)
    action: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    resource: Mapped[str] = mapped_column(String(128), nullable=False)
    site_id: Mapped[str] = mapped_column(String(32), nullable=False, default="global")
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="success")
    details: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
