import { useEffect, useState } from "react";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { ApiError, api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { DrActionResponse, RtoRpoItem } from "../types";

export function DisasterRecoveryPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [history, setHistory] = useState<RtoRpoItem[]>([]);
  const [token, setToken] = useState("");
  const [reason, setReason] = useState("Site A disaster recovery failover drill");
  const [lastResult, setLastResult] = useState<DrActionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadHistory = async () => {
    const rows = await api.getRtoRpo();
    setHistory(rows);
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const runDrAction = async (mode: "failover" | "failback") => {
    setError(null);
    setBusy(true);
    try {
      const res =
        mode === "failover"
          ? await api.failover(token, reason)
          : await api.failback(token, reason);
      setLastResult(res);
      await loadHistory();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Disaster recovery action failed");
    } finally {
      setBusy(false);
    }
  };

  const chartData = [...history]
    .reverse()
    .map((item) => ({
      label: `${item.action} (#${item.id})`,
      RTO: item.rto_seconds,
      RPO: item.rpo_seconds
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Disaster Recovery Orchestration</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Execute controlled cross-site failover/failback and monitor measured RTO &amp; RPO history.
        </p>
      </div>

      {/* Admin Controls */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
          <ShieldAlert className="h-4 w-4" />
          Cross-Site Traffic &amp; Database Promotion Controls (Admin Only)
        </div>

        {!isAdmin ? (
          <p className="text-sm text-slate-400">
            Your current role (<strong>{user?.role}</strong>) has read-only access to DR drill metrics.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label htmlFor="dr-token" className="block text-xs font-medium text-slate-400 mb-1">
                Confirmation Token
              </label>
              <input
                id="dr-token"
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="SNA-DR-CONFIRM-2026"
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label htmlFor="dr-reason" className="block text-xs font-medium text-slate-400 mb-1">
                Audit Reason
              </label>
              <input
                id="dr-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void runDrAction("failover")}
                className="flex-1 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 px-4 py-2 text-sm font-semibold text-white"
              >
                Failover to Site B
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runDrAction("failback")}
                className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 text-sm font-semibold text-white"
              >
                Failback to Site A
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-lg bg-rose-500/15 border border-rose-500/30 px-4 py-2 text-sm text-rose-300">
            {error}
          </div>
        )}

        {lastResult && (
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-emerald-400">
                {lastResult.action.toUpperCase()} Completed: {lastResult.source_site} &rarr;{" "}
                {lastResult.target_site}
              </span>
              <span className="text-xs text-slate-300">
                Measured RTO: <strong>{lastResult.rto_seconds}s</strong> &middot; RPO:{" "}
                <strong>{lastResult.rpo_seconds}s</strong>
              </span>
            </div>
            <ul className="space-y-1.5 text-xs">
              {lastResult.steps.map((s) => (
                <li key={s.step} className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>{s.step}</span>
                  <span className="ml-auto text-slate-500">{s.duration_sec}s</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* RTO / RPO Chart */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <h2 className="text-lg font-bold mb-4">RTO &amp; RPO History (Seconds)</h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#334155",
                  color: "#f8fafc"
                }}
              />
              <Legend />
              <Bar dataKey="RTO" name="RTO (s)" fill="#06b6d4" radius={[4, 4, 0, 0]} />
              <Bar dataKey="RPO" name="RPO (s)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
