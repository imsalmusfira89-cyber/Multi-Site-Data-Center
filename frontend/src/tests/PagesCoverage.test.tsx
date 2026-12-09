import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { api } from "../api/client";
import * as AuthContextModule from "../context/AuthContext";
import { AuditLogPage } from "../pages/AuditLogPage";
import { BackupsPage } from "../pages/BackupsPage";
import { DisasterRecoveryPage } from "../pages/DisasterRecoveryPage";
import { NodesPage } from "../pages/NodesPage";
import { TopologyPage } from "../pages/TopologyPage";

describe("Operational Dashboard Pages", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders NodesPage and filters by site", async () => {
    const getNodesSpy = vi.spyOn(api, "getNodes").mockResolvedValue([
      {
        name: "site-a-cp-01",
        site_id: "site-a",
        role: "control-plane",
        ip: "10.10.0.11",
        status: "Ready",
        cpu_percent: 24.5,
        memory_percent: 48.2,
        kubelet_version: "v1.30.5+rke2r1"
      }
    ]);

    render(<NodesPage />);
    await waitFor(() => {
      expect(screen.getByText("site-a-cp-01")).toBeInTheDocument();
    });

    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText(/filter by site/i), "site-b");
    expect(getNodesSpy).toHaveBeenCalledWith("site-b");
  });

  it("renders BackupsPage and opens restore confirmation dialog", async () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { id: 1, username: "admin", full_name: "Admin", role: "admin" },
      loading: false,
      login: vi.fn(),
      logout: vi.fn()
    });
    vi.spyOn(api, "getBackups").mockResolvedValue([
      {
        id: 1,
        backup_name: "velero-sna-hourly-1",
        site_id: "site-a",
        backup_type: "velero",
        namespaces: "sna-platform,database",
        status: "Completed",
        size_mb: 214.5,
        replicated_to_peer: true,
        triggered_by: "system-cron",
        created_at: "2026-12-08T08:00:00Z"
      }
    ]);

    render(<BackupsPage />);
    await waitFor(() => {
      expect(screen.getByText("velero-sna-hourly-1")).toBeInTheDocument();
    });

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /restore/i }));
    expect(screen.getByText(/confirm backup restore/i)).toBeInTheDocument();
  });

  it("allows admin failover execution on DisasterRecoveryPage", async () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: { id: 1, username: "admin", full_name: "Admin", role: "admin" },
      loading: false,
      login: vi.fn(),
      logout: vi.fn()
    });
    vi.spyOn(api, "getRtoRpo").mockResolvedValue([
      {
        id: 1,
        action: "drill",
        source_site: "site-a",
        target_site: "site-b",
        rto_seconds: 38.4,
        rpo_seconds: 14.2,
        status: "completed",
        initiated_by: "admin",
        reason: "Baseline drill",
        created_at: "2026-12-08T08:00:00Z"
      }
    ]);
    const failoverSpy = vi.spyOn(api, "failover").mockResolvedValue({
      event_id: 2,
      action: "failover",
      source_site: "site-a",
      target_site: "site-b",
      status: "completed",
      rto_seconds: 2.8,
      rpo_seconds: 15.0,
      steps: [{ step: "Switch HAProxy edge VIP", status: "completed", duration_sec: 0.5 }]
    });

    render(<DisasterRecoveryPage />);
    await waitFor(() => {
      expect(screen.getByLabelText(/confirmation token/i)).toBeInTheDocument();
    });

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/confirmation token/i), "SNA-DR-CONFIRM-2026");
    await user.click(screen.getByRole("button", { name: /failover to site b/i }));

    await waitFor(() => {
      expect(failoverSpy).toHaveBeenCalledWith("SNA-DR-CONFIRM-2026", "Site A disaster recovery failover drill");
      expect(screen.getByText(/FAILOVER Completed/i)).toBeInTheDocument();
    });
  });

  it("filters AuditLogPage and renders TopologyPage", async () => {
    vi.spyOn(api, "getAuditLogs").mockResolvedValue([
      {
        id: 1,
        actor: "admin",
        actor_role: "admin",
        action: "dr.failover",
        resource: "site-a->site-b",
        site_id: "site-b",
        status: "success",
        details: "RTO=2.8s",
        created_at: "2026-12-08T08:00:00Z"
      },
      {
        id: 2,
        actor: "viewer",
        actor_role: "viewer",
        action: "auth.login",
        resource: "user:viewer",
        site_id: "site-a",
        status: "success",
        details: "Login",
        created_at: "2026-12-08T08:05:00Z"
      }
    ]);
    vi.spyOn(api, "getSites").mockResolvedValue([]);

    render(
      <>
        <AuditLogPage />
        <TopologyPage />
      </>
    );

    await waitFor(() => {
      expect(screen.getByText("dr.failover")).toBeInTheDocument();
      expect(screen.getByText(/WireGuard \(wg0 \/ UDP 51820\)/i)).toBeInTheDocument();
    });

    const user = userEvent.setup();
    await user.type(screen.getByPlaceholderText(/search actor, action, resource/i), "dr.failover");
    expect(screen.queryByText("auth.login")).not.toBeInTheDocument();
  });
});
