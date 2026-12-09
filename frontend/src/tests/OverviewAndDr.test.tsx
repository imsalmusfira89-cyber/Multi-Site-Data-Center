import { render, screen, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import { api } from "../api/client";
import { OverviewPage } from "../pages/OverviewPage";

describe("OverviewPage", () => {
  it("renders Site A and Site B health cards", async () => {
    const sitesSpy = vi.spyOn(api, "getSites").mockResolvedValue([
      {
        id: "site-a",
        name: "Primary Data Center (Site A)",
        cidr: "10.10.0.0/24",
        api_vip: "10.10.0.10",
        vpn_peer_ip: "172.31.0.1",
        role: "primary",
        status: "healthy",
        is_active_traffic: true,
        nodes_ready: 2,
        nodes_total: 2,
        pods_running: 18,
        pods_total: 18,
        vpn_tunnel_up: true,
        last_backup_at: "2026-12-08T08:00:00Z"
      },
      {
        id: "site-b",
        name: "Disaster Recovery Site (Site B)",
        cidr: "10.20.0.0/24",
        api_vip: "10.20.0.10",
        vpn_peer_ip: "172.31.0.2",
        role: "standby",
        status: "healthy",
        is_active_traffic: false,
        nodes_ready: 2,
        nodes_total: 2,
        pods_running: 15,
        pods_total: 15,
        vpn_tunnel_up: true,
        last_backup_at: "2026-12-08T07:30:00Z"
      }
    ]);

    render(<OverviewPage />);

    await waitFor(() => {
      expect(screen.getAllByText(/Primary Data Center \(Site A\)/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/Disaster Recovery Site \(Site B\)/i)).toBeInTheDocument();
      expect(screen.getByText(/172\.31\.0\.1 <-> \.2/i)).toBeInTheDocument();
    });

    sitesSpy.mockRestore();
  });
});
