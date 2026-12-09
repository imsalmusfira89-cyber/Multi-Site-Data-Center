from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    id: int
    username: str
    full_name: str
    role: Literal["admin", "operator", "viewer"]


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class ForgotPasswordResetRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    recovery_key: str = Field(min_length=4, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class AdminResetPasswordRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    new_password: str = Field(min_length=8, max_length=128)


class MessageResponse(BaseModel):
    status: str
    message: str


class SiteSummary(BaseModel):
    id: str
    name: str
    cidr: str
    api_vip: str
    vpn_peer_ip: str
    role: str
    status: str
    is_active_traffic: bool
    nodes_ready: int
    nodes_total: int
    pods_running: int
    pods_total: int
    vpn_tunnel_up: bool
    last_backup_at: datetime | None = None


class SiteHealthDetail(BaseModel):
    site: SiteSummary
    control_plane_ready: bool
    etcd_healthy: bool
    cnpg_role: str
    vpn_handshake_age_sec: int | None = None
    data_source: str


class NodeItem(BaseModel):
    name: str
    site_id: str
    role: str
    ip: str
    status: str
    cpu_percent: float
    memory_percent: float
    kubelet_version: str


class AlertItem(BaseModel):
    id: str
    name: str
    severity: str
    site_id: str
    state: str
    summary: str
    starts_at: str


class BackupCreateRequest(BaseModel):
    site_id: Literal["site-a", "site-b"] = "site-a"
    backup_type: Literal["velero", "etcd", "cnpg"] = "velero"
    namespaces: str = "sna-platform,database"


class BackupResponse(BaseModel):
    id: int
    backup_name: str
    site_id: str
    backup_type: str
    namespaces: str
    status: str
    size_mb: float
    replicated_to_peer: bool
    triggered_by: str
    created_at: datetime


class RestoreRequest(BaseModel):
    target_site: Literal["site-a", "site-b"] = "site-b"
    confirmation: bool = True


class DrActionRequest(BaseModel):
    confirmation_token: str = Field(min_length=4, max_length=128)
    reason: str = Field(default="Scheduled disaster recovery drill", max_length=255)


class DrStep(BaseModel):
    step: str
    status: str
    duration_sec: float


class DrActionResponse(BaseModel):
    event_id: int
    action: str
    source_site: str
    target_site: str
    status: str
    rto_seconds: float
    rpo_seconds: float
    steps: list[DrStep]


class RtoRpoItem(BaseModel):
    id: int
    action: str
    source_site: str
    target_site: str
    rto_seconds: float
    rpo_seconds: float
    status: str
    initiated_by: str
    reason: str
    created_at: datetime


class AuditLogItem(BaseModel):
    id: int
    actor: str
    actor_role: str
    action: str
    resource: str
    site_id: str
    status: str
    details: str
    created_at: datetime
