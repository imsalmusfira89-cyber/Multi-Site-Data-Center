import { useEffect, useState } from "react";
import { api } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import type { NodeItem } from "../types";

export function NodesPage() {
  const [nodes, setNodes] = useState<NodeItem[]>([]);
  const [siteFilter, setSiteFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .getNodes(siteFilter === "all" ? undefined : siteFilter)
      .then((data) => {
        setNodes(data);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load nodes"))
      .finally(() => setLoading(false));
  }, [siteFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Nodes &amp; Workloads</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            RKE2 Kubernetes control-plane and worker resource utilization across sites.
          </p>
        </div>

        <select
          aria-label="Filter by site"
          value={siteFilter}
          onChange={(e) => setSiteFilter(e.target.value)}
          className="rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm"
        >
          <option value="all">All Sites</option>
          <option value="site-a">Site A (10.10.0.0/24)</option>
          <option value="site-b">Site B (10.20.0.0/24)</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 dark:bg-slate-950 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Node</th>
                <th className="px-4 py-3">Site</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">IP</th>
                <th className="px-4 py-3">CPU</th>
                <th className="px-4 py-3">Memory</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Version</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-slate-400">
                    Loading nodes...
                  </td>
                </tr>
              ) : (
                nodes.map((node) => (
                  <tr key={node.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold">{node.name}</td>
                    <td className="px-4 py-3">{node.site_id}</td>
                    <td className="px-4 py-3">{node.role}</td>
                    <td className="px-4 py-3 font-mono text-xs">{node.ip}</td>
                    <td className="px-4 py-3 w-36">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-cyan-500"
                            style={{ width: `${Math.min(100, node.cpu_percent)}%` }}
                          />
                        </div>
                        <span className="text-xs w-10 text-right">{node.cpu_percent}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 w-36">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-500"
                            style={{ width: `${Math.min(100, node.memory_percent)}%` }}
                          />
                        </div>
                        <span className="text-xs w-10 text-right">{node.memory_percent}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={node.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">{node.kubelet_version}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
