import { useEffect, useState } from "react";
import { Activity, Clock, Globe, Shield } from "lucide-react";
import { api } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import type { SiteSummary } from "../types";

export function OverviewPage() {
  const [sites, setSites] = useState<SiteSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      setError(null);
      const data = await api.getSites();
      setSites(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load site status");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading) {
    return <div className="text-sm text-slate-400">Loading site telemetry...</div>;
  }

  if (error) {
    return (
      <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 text-sm text-rose-300">
        {error}
      </div>
    );
  }

  const activeSite = sites.find((s) => s.is_active_traffic);
  const allTunnelsUp = sites.length > 0 && sites.every((s) => s.vpn_tunnel_up);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Data Center Overview</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time health of Site A, Site B, WireGuard interconnect, and backup status.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-200 dark:hover:bg-slate-800"
        >
          Refresh Telemetry
        </button>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-cyan-500/15 text-cyan-400">
            <Globe className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Active Production Traffic</div>
            <div className="text-lg font-bold">{activeSite ? activeSite.name : "No Active Site"}</div>
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-emerald-500/15 text-emerald-400">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">WireGuard Site-to-Site VPN</div>
            <div className="text-lg font-bold flex items-center gap-2">
              {allTunnelsUp ? "172.31.0.1 <-> .2" : "Tunnel Degraded"}
              <StatusBadge status={allTunnelsUp ? "Up" : "Down"} />
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-indigo-500/15 text-indigo-400">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Edge Load Balancer VIP</div>
            <div className="text-lg font-bold">192.168.100.10</div>
          </div>
        </div>
      </div>

      {/* Site Health Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {sites.map((site) => (
          <div
            key={site.id}
            className={`rounded-2xl bg-white dark:bg-slate-900 border p-6 space-y-4 ${
              site.is_active_traffic
                ? "border-cyan-500/60 shadow-lg shadow-cyan-500/5"
                : "border-slate-200 dark:border-slate-800"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-cyan-400" />
                  <h2 className="text-lg font-bold">{site.name}</h2>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Subnet: <code>{site.cidr}</code> &middot; API VIP: <code>{site.api_vip}:6443</code>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={site.role} />
                <StatusBadge status={site.status} />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="rounded-lg bg-slate-100 dark:bg-slate-950 p-3">
                <div className="text-xs text-slate-500 dark:text-slate-400">Nodes Ready</div>
                <div className="text-xl font-bold mt-1">
                  {site.nodes_ready} / {site.nodes_total}
                </div>
              </div>
              <div className="rounded-lg bg-slate-100 dark:bg-slate-950 p-3">
                <div className="text-xs text-slate-500 dark:text-slate-400">Pods Running</div>
                <div className="text-xl font-bold mt-1">
                  {site.pods_running} / {site.pods_total}
                </div>
              </div>
              <div className="rounded-lg bg-slate-100 dark:bg-slate-950 p-3">
                <div className="text-xs text-slate-500 dark:text-slate-400">VPN Endpoint</div>
                <div className="text-sm font-semibold mt-2">{site.vpn_peer_ip}</div>
              </div>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-3 flex items-center justify-between">
              <span>
                Last Backup:{" "}
                {site.last_backup_at
                  ? new Date(site.last_backup_at).toLocaleString()
                  : "No backups recorded"}
              </span>
              {site.is_active_traffic && (
                <span className="text-cyan-400 font-semibold">Serving Edge Traffic</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
