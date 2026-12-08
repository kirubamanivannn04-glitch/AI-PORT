import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi.testclient import TestClient
from app.main import app


def test_health_and_auth_flow():
    with TestClient(app) as client:
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"

        # Operator login
        login_res = client.post(
            "/api/auth/login",
            json={"email": "operator@portpulse.io", "password": "PortPulse#2026", "admin_portal": False},
        )
        assert login_res.status_code == 200
        op_token = login_res.json()["access_token"]
        assert login_res.json()["user"]["role"] == "operator"

        # Operator blocked from admin portal login
        admin_block = client.post(
            "/api/auth/login",
            json={"email": "operator@portpulse.io", "password": "PortPulse#2026", "admin_portal": True},
        )
        assert admin_block.status_code == 403

        # Operator blocked from admin endpoint
        op_admin = client.get(
            "/api/admin/users",
            headers={"Authorization": f"Bearer {op_token}"},
        )
        assert op_admin.status_code == 403

        # Admin login & access
        admin_res = client.post(
            "/api/auth/login",
            json={"email": "admin@portpulse.io", "password": "AdminPulse#2026", "admin_portal": True},
        )
        assert admin_res.status_code == 200
        admin_token = admin_res.json()["access_token"]

        users_res = client.get(
            "/api/admin/users",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert users_res.status_code == 200
        assert len(users_res.json()) >= 3

        # Dashboard summary
        dash_res = client.get(
            "/api/dashboard/summary",
            headers={"Authorization": f"Bearer {op_token}"},
        )
        assert dash_res.status_code == 200
        data = dash_res.json()
        assert data["kpis"]["total_ships_in_operation"] >= 5
        assert "ROUTE_A" in data["routes"]
        assert "ROUTE_B" in data["routes"]
