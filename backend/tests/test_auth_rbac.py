from fastapi.testclient import TestClient

from tests.conftest import auth_headers


def test_health_and_metrics_endpoints(client: TestClient) -> None:
    health = client.get("/healthz")
    assert health.status_code == 200
    assert health.json() == {"status": "ok"}

    ready = client.get("/readyz")
    assert ready.status_code == 200
    assert ready.json() == {"status": "ready"}

    metrics = client.get("/metrics")
    assert metrics.status_code == 200
    assert "python_info" in metrics.text or "process_" in metrics.text


def test_login_and_auth_me(client: TestClient) -> None:
    bad = client.post("/auth/login", json={"username": "admin", "password": "wrong"})
    assert bad.status_code == 401

    headers = auth_headers(client, "admin", "Admin@SNA2026!")
    me = client.get("/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["username"] == "admin"
    assert me.json()["role"] == "admin"


def test_rbac_enforcement(client: TestClient) -> None:
    viewer_headers = auth_headers(client, "viewer", "Viewer@SNA2026!")
    operator_headers = auth_headers(client, "operator", "Operator@SNA2026!")

    # Viewer cannot create backup
    resp_backup_viewer = client.post(
        "/backups",
        headers=viewer_headers,
        json={"site_id": "site-a", "backup_type": "velero", "namespaces": "sna-platform"},
    )
    assert resp_backup_viewer.status_code == 403

    # Operator can create backup
    resp_backup_op = client.post(
        "/backups",
        headers=operator_headers,
        json={"site_id": "site-a", "backup_type": "velero", "namespaces": "sna-platform"},
    )
    assert resp_backup_op.status_code == 201

    # Operator cannot execute DR failover (admin only)
    resp_dr_op = client.post(
        "/dr/failover",
        headers=operator_headers,
        json={"confirmation_token": "SNA-DR-CONFIRM-2026", "reason": "Unauthorized test"},
    )
    assert resp_dr_op.status_code == 403


def test_change_and_forgot_password_flows(client: TestClient) -> None:
    viewer_headers = auth_headers(client, "viewer", "Viewer@SNA2026!")

    # Wrong current password rejected
    bad_change = client.post(
        "/auth/change-password",
        headers=viewer_headers,
        json={"current_password": "WrongPassword1!", "new_password": "NewViewer@2026!"},
    )
    assert bad_change.status_code == 401

    # Valid self-service password change
    ok_change = client.post(
        "/auth/change-password",
        headers=viewer_headers,
        json={"current_password": "Viewer@SNA2026!", "new_password": "NewViewer@2026!"},
    )
    assert ok_change.status_code == 200

    # Login succeeds with new password
    new_headers = auth_headers(client, "viewer", "NewViewer@2026!")
    assert client.get("/auth/me", headers=new_headers).status_code == 200

    # Forgot password rejects invalid recovery key
    bad_reset = client.post(
        "/auth/reset-password",
        json={"username": "viewer", "recovery_key": "BAD-KEY", "new_password": "ResetViewer@2026!"},
    )
    assert bad_reset.status_code == 403

    # Forgot password succeeds with recovery key
    ok_reset = client.post(
        "/auth/reset-password",
        json={
            "username": "viewer",
            "recovery_key": "SNA-DR-CONFIRM-2026",
            "new_password": "ResetViewer@2026!",
        },
    )
    assert ok_reset.status_code == 200
    assert auth_headers(client, "viewer", "ResetViewer@2026!")

    # Non-admin cannot call admin reset; admin can
    non_admin = client.post(
        "/auth/admin/reset-password",
        headers=new_headers,
        json={"username": "operator", "new_password": "OpReset@2026!"},
    )
    assert non_admin.status_code == 403

    admin_headers = auth_headers(client, "admin", "Admin@SNA2026!")
    admin_reset = client.post(
        "/auth/admin/reset-password",
        headers=admin_headers,
        json={"username": "operator", "new_password": "OpReset@2026!"},
    )
    assert admin_reset.status_code == 200
    assert auth_headers(client, "operator", "OpReset@2026!")
