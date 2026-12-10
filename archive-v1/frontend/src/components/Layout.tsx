import React, { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Archive,
  FileText,
  KeyRound,
  LogOut,
  Menu,
  Moon,
  Network,
  RefreshCw,
  Server,
  ShieldCheck,
  Sun,
  X
} from "lucide-react";
import { ApiError, api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { User } from "../types";

const navItems = [
  { to: "/", label: "Overview", icon: Activity },
  { to: "/topology", label: "Topology", icon: Network },
  { to: "/nodes", label: "Nodes & Workloads", icon: Server },
  { to: "/backups", label: "Backups", icon: Archive },
  { to: "/dr", label: "Disaster Recovery", icon: RefreshCw },
  { to: "/alerts", label: "Alerts", icon: AlertTriangle },
  { to: "/audit", label: "Audit Log", icon: FileText }
];

export function Layout() {
  const { user, logout } = useAuth();
  const [darkMode, setDarkMode] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [pwdTab, setPwdTab] = useState<"self" | "admin">("self");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [targetUsername, setTargetUsername] = useState("operator");
  const [usersList, setUsersList] = useState<User[]>([]);
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdErr, setPwdErr] = useState<string | null>(null);

  useEffect(() => {
    if (pwdModalOpen && user?.role === "admin" && pwdTab === "admin") {
      api.listUsers().then(setUsersList).catch(() => {});
    }
  }, [pwdModalOpen, pwdTab, user?.role]);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdErr(null);
    setPwdMsg(null);
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      setPwdMsg(res.message);
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      setPwdErr(err instanceof ApiError ? err.message : "Failed to update password");
    }
  };

  const handleAdminResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdErr(null);
    setPwdMsg(null);
    try {
      const res = await api.adminResetPassword(targetUsername, newPassword);
      setPwdMsg(res.message);
      setNewPassword("");
    } catch (err) {
      setPwdErr(err instanceof ApiError ? err.message : "Failed to reset user password");
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 transform bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-cyan-500" />
            <div>
              <div className="font-bold text-sm tracking-wide">SNA DR PLATFORM</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Multi-Site Control</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 text-slate-400 hover:text-slate-200"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Hyper-V Dual-Site Kubernetes &amp; Disaster Recovery
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle color theme"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-700" />}
            </button>

            {user && (
              <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200 dark:border-slate-800">
                <div className="text-right hidden sm:block">
                  <div className="text-sm font-semibold">{user.full_name}</div>
                  <div className="text-xs uppercase tracking-wider text-cyan-500 font-medium">{user.role}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPwdMsg(null);
                    setPwdErr(null);
                    setPwdTab("self");
                    setPwdModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-medium transition-colors"
                >
                  <KeyRound className="h-3.5 w-3.5 text-cyan-400" />
                  Password
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-rose-500/20 hover:text-rose-400 px-3 py-1.5 text-xs font-medium transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {/* Password Management Modal */}
      {pwdModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-6 space-y-4 text-slate-100">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Password &amp; Account Security</h2>
              <button
                type="button"
                onClick={() => setPwdModalOpen(false)}
                className="text-slate-400 hover:text-white"
                aria-label="Close password modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {user?.role === "admin" && (
              <div className="flex gap-2 border-b border-slate-800 pb-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setPwdTab("self");
                    setPwdMsg(null);
                    setPwdErr(null);
                  }}
                  className={`px-3 py-1.5 rounded-md font-medium ${
                    pwdTab === "self" ? "bg-cyan-600 text-white" : "bg-slate-800 text-slate-300"
                  }`}
                >
                  Change My Password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPwdTab("admin");
                    setPwdMsg(null);
                    setPwdErr(null);
                  }}
                  className={`px-3 py-1.5 rounded-md font-medium ${
                    pwdTab === "admin" ? "bg-amber-600 text-white" : "bg-slate-800 text-slate-300"
                  }`}
                >
                  Admin Reset User
                </button>
              </div>
            )}

            {pwdErr && (
              <div className="rounded-lg bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
                {pwdErr}
              </div>
            )}
            {pwdMsg && (
              <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-300">
                {pwdMsg}
              </div>
            )}

            {pwdTab === "self" ? (
              <form onSubmit={handleChangeOwnPassword} className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Current Password</label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">New Password (min 8 chars)</label>
                  <input
                    type="password"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPwdModalOpen(false)}
                    className="rounded-lg border border-slate-700 px-4 py-2 text-sm"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-cyan-600 hover:bg-cyan-500 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Update Password
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleAdminResetPassword} className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Target Account</label>
                  <select
                    value={targetUsername}
                    onChange={(e) => setTargetUsername(e.target.value)}
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  >
                    {usersList.length > 0 ? (
                      usersList.map((u) => (
                        <option key={u.id} value={u.username}>
                          {u.username} ({u.role})
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="admin">admin</option>
                        <option value="operator">operator</option>
                        <option value="viewer">viewer</option>
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">New Password (min 8 chars)</label>
                  <input
                    type="password"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPwdModalOpen(false)}
                    className="rounded-lg border border-slate-700 px-4 py-2 text-sm"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-600 hover:bg-amber-500 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Reset User Password
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
