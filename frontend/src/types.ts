export type UserRole = "admin" | "operator" | "viewer";

export interface User {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface SiteSummary {
  id: string;
  name: string;
  cidr: string;
  api_vip: string;
  vpn_peer_ip: string;
  role: string;
  status: string;
  is_active_traffic: boolean;
  nodes_ready: number;
  nodes_total: number;
  pods_running: number;
  pods_total: number;
  vpn_tunnel_up: boolean;
  last_backup_at: string | null;
}

export interface NodeItem {
  name: string;
  site_id: string;
  role: string;
  ip: string;
  status: string;
  cpu_percent: number;
  memory_percent: number;
  kubelet_version: string;
}

export interface AlertItem {
  id: string;
  name: string;
  severity: string;
  site_id: string;
  state: string;
  summary: string;
  starts_at: string;
}

export interface BackupRecord {
  id: number;
  backup_name: string;
  site_id: string;
  backup_type: string;
  namespaces: string;
  status: string;
  size_mb: number;
  replicated_to_peer: boolean;
  triggered_by: string;
  created_at: string;
}

export interface DrStep {
  step: string;
  status: string;
  duration_sec: number;
}

export interface DrActionResponse {
  event_id: number;
  action: string;
  source_site: string;
  target_site: string;
  status: string;
  rto_seconds: number;
  rpo_seconds: number;
  steps: DrStep[];
}

export interface RtoRpoItem {
  id: number;
  action: string;
  source_site: string;
  target_site: string;
  rto_seconds: number;
  rpo_seconds: number;
  status: string;
  initiated_by: string;
  reason: string;
  created_at: string;
}

export interface AuditLogItem {
  id: number;
  actor: string;
  actor_role: string;
  action: string;
  resource: string;
  site_id: string;
  status: string;
  details: string;
  created_at: string;
}
