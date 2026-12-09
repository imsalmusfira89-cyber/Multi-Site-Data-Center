import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle } from "lucide-react";
import { api } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import type { AlertItem } from "../types";

export function AlertsPage() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getAlerts()
      .then(setAlerts)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Live Alertmanager Feed</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Active PrometheusRule alerts across Kubernetes nodes, CloudNativePG, WireGuard, and Velero.
        </p>
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Querying Alertmanager...</div>
      ) : alerts.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-2">
          <CheckCircle className="h-8 w-8 text-emerald-400 mx-auto" />
          <div className="font-semibold">All Clear &mdash; Zero Active Alerts</div>
          <p className="text-xs text-slate-400">
            No firing Prometheus alerts reported by Alertmanager.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-start gap-4"
            >
              <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm">{alert.name}</span>
                  <StatusBadge status={alert.severity} />
                  <span className="text-xs text-slate-400">({alert.site_id})</span>
                </div>
                <p className="text-sm text-slate-300 mt-1">{alert.summary}</p>
                <div className="text-xs text-slate-500 mt-1">
                  Started: {new Date(alert.starts_at).toLocaleString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
