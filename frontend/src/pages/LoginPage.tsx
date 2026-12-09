import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, User as UserIcon } from "lucide-react";
import { ApiError, api } from "../api/client";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await api.resetPassword(username.trim(), recoveryKey.trim(), newPassword);
      setSuccessMsg(`${res.message}. You can now sign in with your new password.`);
      setPassword(newPassword);
      setRecoveryKey("");
      setNewPassword("");
      setMode("login");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Password recovery failed");
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoUser: string, demoPass: string) => {
    setUsername(demoUser);
    setPassword(demoPass);
    setError(null);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30">
            <ShieldCheck className="h-7 w-7 text-cyan-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">SNA Control Plane</h1>
            <p className="text-xs text-slate-400">Multi-Site Kubernetes &amp; Disaster Recovery</p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg bg-rose-500/15 border border-rose-500/40 px-4 py-2.5 text-sm text-rose-300"
          >
            {error}
          </div>
        )}

        {successMsg && (
          <div className="mb-4 rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-4 py-2.5 text-sm text-emerald-300">
            {successMsg}
          </div>
        )}

        {mode === "login" ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="username" className="block text-xs font-medium text-slate-300 mb-1.5">
                Username
              </label>
              <div className="relative">
                <UserIcon className="h-4 w-4 text-slate-500 absolute left-3 top-3" />
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 pl-9 pr-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  placeholder="admin / operator / viewer"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-xs font-medium text-slate-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot");
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  className="text-xs text-cyan-400 hover:text-cyan-300"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-500 absolute left-3 top-3" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 pl-9 pr-10 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  placeholder="Enter password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleForgotReset} className="space-y-4">
            <p className="text-xs text-slate-400">
              Reset a forgotten password using the cluster break-glass recovery key (
              <code className="text-cyan-400">DR_CONFIRMATION_TOKEN</code>).
            </p>
            <div>
              <label htmlFor="reset-username" className="block text-xs font-medium text-slate-300 mb-1.5">
                Username
              </label>
              <input
                id="reset-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="recovery-key" className="block text-xs font-medium text-slate-300 mb-1.5">
                Infrastructure Recovery Key
              </label>
              <div className="relative">
                <KeyRound className="h-4 w-4 text-slate-500 absolute left-3 top-3" />
                <input
                  id="recovery-key"
                  type="password"
                  value={recoveryKey}
                  onChange={(e) => setRecoveryKey(e.target.value)}
                  required
                  placeholder="SNA-DR-CONFIRM-2026"
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 pl-9 pr-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label htmlFor="reset-new-password" className="block text-xs font-medium text-slate-300 mb-1.5">
                New Password (min 8 characters)
              </label>
              <input
                id="reset-new-password"
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className="flex-1 rounded-lg border border-slate-700 py-2.5 text-sm text-slate-300 hover:bg-slate-800"
              >
                Back to Login
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 py-2.5 text-sm font-semibold text-white"
              >
                {submitting ? "Resetting..." : "Reset Password"}
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 pt-4 border-t border-slate-800 text-xs text-slate-400 space-y-2">
          <div className="font-semibold text-slate-300">RBAC Accounts (Click to autofill):</div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fillDemo("admin", "Admin@SNA2026!")}
              className="rounded-md bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-cyan-400"
            >
              Fill Admin
            </button>
            <button
              type="button"
              onClick={() => fillDemo("operator", "Operator@SNA2026!")}
              className="rounded-md bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-amber-400"
            >
              Fill Operator
            </button>
            <button
              type="button"
              onClick={() => fillDemo("viewer", "Viewer@SNA2026!")}
              className="rounded-md bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-slate-300"
            >
              Fill Viewer
            </button>
          </div>
          <div className="pt-1 space-y-0.5">
            <div>Admin: <code className="text-cyan-400">admin</code> / <code className="text-slate-300">Admin@SNA2026!</code></div>
            <div>Operator: <code className="text-cyan-400">operator</code> / <code className="text-slate-300">Operator@SNA2026!</code></div>
            <div>Viewer: <code className="text-cyan-400">viewer</code> / <code className="text-slate-300">Viewer@SNA2026!</code></div>
          </div>
        </div>
      </div>
    </div>
  );
}
