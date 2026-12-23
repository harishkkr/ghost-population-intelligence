"""API tests for the Ghost Population Intelligence FastAPI backend (public demo mode)."""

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
    assert len(ov["warnings"]) == 18


def test_dynamic_ranking_budgets() -> None:
    for b in (0, 20, 40, 80):
        res = client.get(f"/api/ranking?budget={b}")
        assert res.status_code == 200
        data = res.json()
        assert data["selected_total_cost"] <= b
        assert len(data["sites"]) == 120


def test_site_detail_coefficients_and_trajectories() -> None:
    r_sites = client.get("/api/sites")
    assert r_sites.status_code == 200
    assert r_sites.json()["count"] == 120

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

    r_traj = client.get("/api/trajectories?limit=50")
    assert r_traj.status_code == 200
    assert r_traj.json()["total_matching"] == 1200
    assert len(r_traj.json()["items"]) == 50


def test_monitoring_endpoints_and_ws() -> None:
    r_stat = client.get("/api/monitoring/status")
    assert r_stat.status_code == 200
    st = r_stat.json()
    assert "vision" in st and "audio" in st and "mqtt" in st
    assert st["mqtt"]["connected"] is False

    r_cam = client.post(
        "/api/monitoring/camera/frame",
        json={"image_b64": "data:image/jpeg;base64,AAAA1234567890AAAA", "camera_id": "TEST-CAM"},
    )
    assert r_cam.status_code == 200
    cam_body = r_cam.json()
    assert cam_body["camera_id"] == "TEST-CAM"
    assert isinstance(cam_body["detections"], list)

    r_aud = client.post(
        "/api/monitoring/audio/classify",
        json={"audio_b64": "data:audio/wav;base64,AAAA1234567890AAAA", "mic_id": "TEST-MIC"},
    )
    assert r_aud.status_code == 200
    aud_body = r_aud.json()
    assert aud_body["mic_id"] == "TEST-MIC"
    assert isinstance(aud_body["classifications"], list)

    with client.websocket_connect("/ws/monitoring") as ws:
        hello = ws.receive_json()
        assert hello["type"] == "status"
        ws.send_json({"type": "ping"})
        pong = ws.receive_json()
        assert pong["type"] == "pong"

    with client.websocket_connect("/ws/authority") as ws_auth:
        auth_hello = ws_auth.receive_json()
        assert auth_hello["type"] == "authority_status"
        assert auth_hello["status"] == "CONNECTED"
        ws_auth.send_json({"type": "ping"})
        auth_pong = ws_auth.receive_json()
        assert auth_pong["type"] == "pong"

    # Phone pairing + frame relay test
    r_pair = client.post("/api/monitoring/pair/create")
    assert r_pair.status_code == 200
    pair_data = r_pair.json()
    code = pair_data["code"]
    assert len(code) == 6

    r_check = client.get(f"/api/monitoring/pair/{code}")
    assert r_check.status_code == 200
    assert r_check.json()["valid"] is True

    with client.websocket_connect(f"/ws/monitoring?code={code}") as viewer_ws:
        _ = viewer_ws.receive_json()  # status
        _ = viewer_ws.receive_json()  # phone_status WAITING
        with client.websocket_connect(f"/ws/mobile/{code}") as phone_ws:
            st_msg = viewer_ws.receive_json()
            assert st_msg["type"] == "phone_status"
            assert st_msg["status"] == "CONNECTED"
            phone_ws.send_json({
                "type": "frame",
                "image_b64": "data:image/jpeg;base64,AAAA1234567890AAAA",
                "camera_id": f"PHONE-{code}",
            })
            ack = phone_ws.receive_json()
            assert ack["type"] == "frame_ack"
            relayed = viewer_ws.receive_json()
            assert relayed["type"] == "phone_frame"
            assert relayed["camera_id"] == f"PHONE-{code}"


if __name__ == "__main__":
    test_health_and_overview()
    test_dynamic_ranking_budgets()
    test_site_detail_coefficients_and_trajectories()
    test_monitoring_endpoints_and_ws()
    print("All FastAPI endpoint tests passed.")
