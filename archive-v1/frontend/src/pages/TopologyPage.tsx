import { useEffect, useState } from "react";
import { api } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import type { SiteSummary } from "../types";

export function TopologyPage() {
  const [sites, setSites] = useState<SiteSummary[]>([]);

  useEffect(() => {
    void api.getSites().then(setSites).catch(() => {});
  }, []);

  const siteA = sites.find((s) => s.id === "site-a");
  const siteB = sites.find((s) => s.id === "site-b");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Multi-Site Network &amp; DR Topology</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Hyper-V isolated switches, WireGuard tunnel, HAProxy/keepalived edge VIP, and CloudNativePG replication.
        </p>
      </div>

      {/* Edge VIP Banner */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col items-center gap-4">
        <div className="rounded-xl bg-cyan-500/15 border border-cyan-500/40 px-6 py-3 text-center">
          <div className="text-xs uppercase tracking-wider text-cyan-400 font-semibold">
            HAProxy + keepalived Edge Load Balancer
          </div>
          <div className="text-lg font-bold mt-1">VIP 192.168.100.10 (sw-mgmt)</div>
          <div className="text-xs text-slate-400 mt-0.5">
            Active Route:{" "}
            <strong className="text-white">
              {siteA?.is_active_traffic ? "Site A (10.10.0.50)" : "Site B (10.20.0.50)"}
            </strong>
          </div>
        </div>

        {/* Connector Grid */}
        <div className="w-full grid grid-cols-1 lg:grid-cols-3 gap-6 items-center mt-2">
          {/* Site A */}
          <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base">Site A &mdash; sw-site-a</h2>
              <StatusBadge status={siteA?.role ?? "primary"} />
            </div>
            <div className="text-xs text-slate-400 space-y-1">
              <div>CIDR: <code>10.10.0.0/24</code></div>
              <div>Router: <code>site-a-router (10.10.0.1)</code></div>
              <div>API VIP (kube-vip): <code>10.10.0.10:6443</code></div>
              <div>MetalLB Pool: <code>10.10.0.50 - 10.10.0.69</code></div>
              <div>Database: <span className="text-emerald-400 font-semibold">CNPG Primary (RW)</span></div>
              <div>Object Storage: <code>MinIO + Velero</code></div>
            </div>
          </div>

          {/* WireGuard Interconnect */}
          <div className="rounded-xl border border-dashed border-cyan-500/50 bg-cyan-950/20 p-5 text-center space-y-2">
            <div className="text-xs uppercase tracking-wider text-cyan-400 font-semibold">
              Encrypted Site-to-Site Tunnel
            </div>
            <div className="text-sm font-bold">WireGuard (wg0 / UDP 51820)</div>
            <div className="text-xs font-mono text-slate-300">172.31.0.1 &lt;======&gt; 172.31.0.2</div>
            <div className="pt-2 text-xs text-slate-400 space-y-1">
              <div>&bull; etcd snapshots synced every 15m</div>
              <div>&bull; MinIO Velero/WAL mirror every 15m</div>
              <div>&bull; CNPG continuous WAL shipping</div>
            </div>
          </div>

          {/* Site B */}
          <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base">Site B &mdash; sw-site-b</h2>
              <StatusBadge status={siteB?.role ?? "standby"} />
            </div>
            <div className="text-xs text-slate-400 space-y-1">
              <div>CIDR: <code>10.20.0.0/24</code></div>
              <div>Router: <code>site-b-router (10.20.0.1)</code></div>
              <div>API VIP (kube-vip): <code>10.20.0.10:6443</code></div>
              <div>MetalLB Pool: <code>10.20.0.50 - 10.20.0.69</code></div>
              <div>Database: <span className="text-amber-400 font-semibold">CNPG Standby Replica</span></div>
              <div>Object Storage: <code>MinIO Mirror + Velero</code></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
