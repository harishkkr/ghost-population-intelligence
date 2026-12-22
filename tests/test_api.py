"""API tests for the Ghost Population Intelligence FastAPI backend."""

from __future__ import annotations

from fastapi.testclient import TestClient

from backend.api.app import app

client = TestClient(app)


def test_health_and_overview() -> None:
    r_health = client.get("/api/health")
    assert r_health.status_code == 200
    body = r_health.json()
    assert body["status"] == "ok"
    assert body["label_isolation"] == "STRICTLY_LABEL_FREE"
    assert body["sites_count"] == 120
    assert body["species_count"] == 10

    r_ov = client.get("/api/overview")
    assert r_ov.status_code == 200
    ov = r_ov.json()
    assert len(ov["wave_summary"]) == 4
    assert "ghost_candidate_low_detectability" in ov["status_breakdown"]


def test_dynamic_ranking_budgets() -> None:
    for b in (0, 20, 40, 80):
        res = client.get(f"/api/ranking?budget={b}")
        assert res.status_code == 200
        data = res.json()
        assert data["selected_total_cost"] <= b
        assert len(data["sites"]) == 120


def test_site_detail_and_coefficients() -> None:
    res = client.get("/api/sites/SITE-115")
    assert res.status_code == 200
    detail = res.json()
    assert detail["site"]["site_id"] == "SITE-115"
    assert len(detail["trajectories_w0_w3"]) == 10
    assert len(detail["wave_units"]) == 40

    r_coef = client.get("/api/coefficients")
    assert r_coef.status_code == 200
    assert len(r_coef.json()["psi_coefficients"]) > 0
    assert len(r_coef.json()["p_coefficients"]) > 0


if __name__ == "__main__":
    test_health_and_overview()
    test_dynamic_ranking_budgets()
    test_site_detail_and_coefficients()
    print("All FastAPI endpoint tests passed.")
