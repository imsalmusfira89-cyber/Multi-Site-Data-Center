import { useEffect, useState } from "react";
import { Archive, RotateCcw } from "lucide-react";
import { api } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type { BackupRecord } from "../types";

export function BackupsPage() {
  const { user } = useAuth();
  const canOperate = user?.role === "admin" || user?.role === "operator";
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<BackupRecord | null>(null);
  const [restoreSite, setRestoreSite] = useState<"site-a" | "site-b">("site-b");

  const loadBackups = async () => {
    setLoading(true);
    try {
      setBackups(await api.getBackups());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBackups();
  }, []);

  const handleBackupNow = async () => {
    const created = await api.createBackup("site-a", "velero", "sna-platform,database");
    setMessage(`Backup '${created.backup_name}' completed and mirrored to Site B.`);
    await loadBackups();
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget) return;
    const res = await api.restoreBackup(restoreTarget.id, restoreSite);
    setMessage(`Restored '${res.backup_name}' onto ${res.target_site}.`);
    setRestoreTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Backups &amp; Snapshots</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Velero namespace/PVC backups, CloudNativePG WAL archives, and RKE2 etcd snapshots.
          </p>
        </div>

        {canOperate && (
          <button
            type="button"
            onClick={() => void handleBackupNow()}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 px-4 py-2 text-sm font-semibold text-white"
          >
            <Archive className="h-4 w-4" />
            Backup Now
          </button>
        )}
      </div>

      {message && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-300">
          {message}
        </div>
      )}

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 dark:bg-slate-950 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Backup Name</th>
                <th className="px-4 py-3">Site</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Namespaces</th>
                <th className="px-4 py-3">Size (MB)</th>
                <th className="px-4 py-3">Peer Synced</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-slate-400">
                    Loading backup records...
                  </td>
                </tr>
              ) : (
                backups.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-mono text-xs">{b.backup_name}</td>
                    <td className="px-4 py-3">{b.site_id}</td>
                    <td className="px-4 py-3 uppercase text-xs font-semibold">{b.backup_type}</td>
                    <td className="px-4 py-3 text-xs">{b.namespaces}</td>
                    <td className="px-4 py-3">{b.size_mb.toFixed(1)}</td>
                    <td className="px-4 py-3">{b.replicated_to_peer ? "Yes" : "Pending"}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3">
                      {canOperate && (
                        <button
                          type="button"
                          onClick={() => setRestoreTarget(b)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restore
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Restore Confirmation Dialog */}
      {restoreTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-700 p-6 space-y-4">
            <h2 className="text-lg font-bold">Confirm Backup Restore</h2>
            <p className="text-sm text-slate-400">
              Restore <code className="text-cyan-400">{restoreTarget.backup_name}</code> (
              {restoreTarget.namespaces})?
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Target Site</label>
              <select
                value={restoreSite}
                onChange={(e) => setRestoreSite(e.target.value as "site-a" | "site-b")}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
              >
                <option value="site-b">Site B (DR Cluster)</option>
                <option value="site-a">Site A (Primary Cluster)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRestoreTarget(null)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmRestore()}
                className="rounded-lg bg-amber-600 hover:bg-amber-500 px-4 py-2 text-sm font-semibold text-white"
              >
                Confirm Restore
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
