import type {
  AlertItem,
  AuditLogItem,
  BackupRecord,
  DrActionResponse,
  LoginResponse,
  NodeItem,
  RtoRpoItem,
  SiteSummary,
  User
} from "../types";

const API_BASE = import.meta.env.VITE_API_BASE ?? "/api";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem("sna_token");
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) {
        detail = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore non-json body
    }
    throw new ApiError(res.status, detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  login: (username: string, password: string) =>
    request<LoginResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password })
    }),
  me: () => request<User>("/auth/me"),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ status: string; message: string }>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword })
    }),
  resetPassword: (username: string, recoveryKey: string, newPassword: string) =>
    request<{ status: string; message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ username, recovery_key: recoveryKey, new_password: newPassword })
    }),
  listUsers: () => request<User[]>("/auth/users"),
  adminResetPassword: (username: string, newPassword: string) =>
    request<{ status: string; message: string }>("/auth/admin/reset-password", {
      method: "POST",
      body: JSON.stringify({ username, new_password: newPassword })
    }),
  getSites: () => request<SiteSummary[]>("/sites"),
  getNodes: (siteId?: string) =>
    request<NodeItem[]>(siteId ? `/nodes?site_id=${encodeURIComponent(siteId)}` : "/nodes"),
  getAlerts: () => request<AlertItem[]>("/alerts"),
  getBackups: () => request<BackupRecord[]>("/backups"),
  createBackup: (siteId: string, backupType: string, namespaces: string) =>
    request<BackupRecord>("/backups", {
      method: "POST",
      body: JSON.stringify({ site_id: siteId, backup_type: backupType, namespaces })
    }),
  restoreBackup: (backupId: number, targetSite: string) =>
    request<{ status: string; backup_name: string; target_site: string }>(`/backups/${backupId}/restore`, {
      method: "POST",
      body: JSON.stringify({ target_site: targetSite, confirmation: true })
    }),
  failover: (confirmationToken: string, reason: string) =>
    request<DrActionResponse>("/dr/failover", {
      method: "POST",
      body: JSON.stringify({ confirmation_token: confirmationToken, reason })
    }),
  failback: (confirmationToken: string, reason: string) =>
    request<DrActionResponse>("/dr/failback", {
      method: "POST",
      body: JSON.stringify({ confirmation_token: confirmationToken, reason })
    }),
  getRtoRpo: () => request<RtoRpoItem[]>("/metrics/rto-rpo"),
  getAuditLogs: (actor?: string, action?: string) => {
    const params = new URLSearchParams();
    if (actor) params.set("actor", actor);
    if (action) params.set("action", action);
    const qs = params.toString();
    return request<AuditLogItem[]>(qs ? `/audit-log?${qs}` : "/audit-log");
  }
};
