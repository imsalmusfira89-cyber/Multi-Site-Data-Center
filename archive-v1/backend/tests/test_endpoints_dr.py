from fastapi.testclient import TestClient

from tests.conftest import auth_headers


def test_sites_nodes_and_alerts(client: TestClient) -> None:
    headers = auth_headers(client, "viewer", "Viewer@SNA2026!")

    sites_resp = client.get("/sites", headers=headers)
    assert sites_resp.status_code == 200
    sites = sites_resp.json()
    assert len(sites) == 2
    assert sites[0]["id"] == "site-a"
    assert sites[0]["is_active_traffic"] is True

    site_health = client.get("/sites/site-b/health", headers=headers)
    assert site_health.status_code == 200
    assert site_health.json()["cnpg_role"] == "standby-replica"

    nodes_resp = client.get("/nodes?site_id=site-a", headers=headers)
    assert nodes_resp.status_code == 200
    assert all(n["site_id"] == "site-a" for n in nodes_resp.json())

    alerts_resp = client.get("/alerts", headers=headers)
    assert alerts_resp.status_code == 200
    assert isinstance(alerts_resp.json(), list)


def test_backup_restore_and_dr_failover_failback(client: TestClient) -> None:
    admin_headers = auth_headers(client, "admin", "Admin@SNA2026!")

    # Trigger backup
    created = client.post(
        "/backups",
        headers=admin_headers,
        json={"site_id": "site-a", "backup_type": "velero", "namespaces": "sna-platform,database"},
    )
    assert created.status_code == 201
    backup_id = created.json()["id"]

    # Restore backup onto Site B
    restored = client.post(
        f"/backups/{backup_id}/restore",
        headers=admin_headers,
        json={"target_site": "site-b", "confirmation": True},
    )
    assert restored.status_code == 200
    assert restored.json()["status"] == "RestoreCompleted"

    # Reject wrong DR confirmation token
    bad_dr = client.post(
        "/dr/failover",
        headers=admin_headers,
        json={"confirmation_token": "WRONG-TOKEN", "reason": "Bad token check"},
    )
    assert bad_dr.status_code == 403

    # Execute valid failover Site A -> Site B
    failover = client.post(
        "/dr/failover",
        headers=admin_headers,
        json={"confirmation_token": "SNA-DR-CONFIRM-2026", "reason": "Full site-a outage drill"},
    )
    assert failover.status_code == 200
    body = failover.json()
    assert body["action"] == "failover"
    assert body["target_site"] == "site-b"
    assert len(body["steps"]) == 4

    # Verify site-b is now active traffic primary
    sites = client.get("/sites", headers=admin_headers).json()
    site_b = next(s for s in sites if s["id"] == "site-b")
    assert site_b["is_active_traffic"] is True
    assert site_b["role"] == "primary"

    # Execute failback Site B -> Site A
    failback = client.post(
        "/dr/failback",
        headers=admin_headers,
        json={"confirmation_token": "SNA-DR-CONFIRM-2026", "reason": "Restore primary operations"},
    )
    assert failback.status_code == 200
    assert failback.json()["target_site"] == "site-a"

    # Check RTO/RPO history & audit log entries
    rto_rpo = client.get("/metrics/rto-rpo", headers=admin_headers).json()
    assert len(rto_rpo) >= 4

    audit = client.get("/audit-log?action=dr.", headers=admin_headers).json()
    assert any(item["action"] == "dr.failover" and item["status"] == "success" for item in audit)
    assert any(item["action"] == "dr.failback" and item["status"] == "success" for item in audit)


def test_error_paths_and_openapi_schema(client: TestClient) -> None:
    admin_headers = auth_headers(client, "admin", "Admin@SNA2026!")

    missing_site = client.get("/sites/site-c/health", headers=admin_headers)
    assert missing_site.status_code == 404

    bad_restore = client.post(
        "/backups/1/restore",
        headers=admin_headers,
        json={"target_site": "site-b", "confirmation": False},
    )
    assert bad_restore.status_code == 400

    missing_backup = client.post(
        "/backups/99999/restore",
        headers=admin_headers,
        json={"target_site": "site-b", "confirmation": True},
    )
    assert missing_backup.status_code == 404

    openapi = client.get("/openapi.json")
    assert openapi.status_code == 200
    paths = openapi.json()["paths"]
    for expected_path in [
        "/auth/login",
        "/auth/me",
        "/sites",
        "/sites/{site_id}/health",
        "/nodes",
        "/alerts",
        "/backups",
        "/backups/{backup_id}/restore",
        "/dr/failover",
        "/dr/failback",
        "/metrics/rto-rpo",
        "/audit-log",
        "/healthz",
        "/readyz",
    ]:
        assert expected_path in paths

