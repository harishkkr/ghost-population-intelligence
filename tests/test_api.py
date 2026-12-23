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


def _auth_headers_if_needed() -> dict[str, str]:
    import time
    import jwt as pyjwt
    from backend import auth as auth_mod

    if not (auth_mod.GPI_REQUIRE_AUTH or auth_mod.is_supabase_backend_configured()):
        return {}
    if not auth_mod.SUPABASE_JWT_SECRET:
        auth_mod.SUPABASE_JWT_SECRET = "test-only-jwt-secret-key-32bytes!"
    claims = {
        "sub": "test-user",
        "email": "test@reserve.org",
        "aud": "authenticated",
        "exp": int(time.time()) + 3600,
    }
    if auth_mod.SUPABASE_URL:
        claims["iss"] = f"{auth_mod.SUPABASE_URL}/auth/v1"
    tok = pyjwt.encode(
        claims,
        auth_mod.SUPABASE_JWT_SECRET,
        algorithm="HS256",
    )
    return {"Authorization": f"Bearer {tok}"}


def test_dynamic_ranking_budgets() -> None:
    headers = _auth_headers_if_needed()
    for b in (0, 20, 40, 80):
        res = client.get(f"/api/ranking?budget={b}", headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert data["selected_total_cost"] <= b
        assert len(data["sites"]) == 120


def test_site_detail_and_coefficients() -> None:
    headers = _auth_headers_if_needed()
    res = client.get("/api/sites/SITE-115", headers=headers)
    assert res.status_code == 200
    detail = res.json()
    assert detail["site"]["site_id"] == "SITE-115"
    assert len(detail["trajectories_w0_w3"]) == 10
    assert len(detail["wave_units"]) == 40

    r_coef = client.get("/api/coefficients", headers=headers)
    assert r_coef.status_code == 200
    assert len(r_coef.json()["psi_coefficients"]) > 0
    assert len(r_coef.json()["p_coefficients"]) > 0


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

    # Phone pairing + frame relay test
    r_pair = client.post("/api/monitoring/pair/create", headers=_auth_headers_if_needed())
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


def test_auth_token_verification() -> None:
    import time
    import jwt as pyjwt
    from backend import auth as auth_mod

    # /api/auth/status is public
    r_st = client.get("/api/auth/status")
    assert r_st.status_code == 200
    assert "supabase_configured" in r_st.json()

    # /api/auth/me requires valid bearer token
    r_unauth = client.get("/api/auth/me")
    assert r_unauth.status_code == 401

    # Verify HS256 token validation & non-admin privilege isolation
    orig_secret = auth_mod.SUPABASE_JWT_SECRET
    try:
        auth_mod.SUPABASE_JWT_SECRET = "test-only-jwt-secret-key-32bytes!"
        valid_claims = {
            "sub": "user-123",
            "email": "ranger@reserve.org",
            "aud": "authenticated",
            "exp": int(time.time()) + 3600,
            "app_metadata": {"role": "user"},
        }
        if auth_mod.SUPABASE_URL:
            valid_claims["iss"] = f"{auth_mod.SUPABASE_URL}/auth/v1"
        valid_tok = pyjwt.encode(
            valid_claims,
            auth_mod.SUPABASE_JWT_SECRET,
            algorithm="HS256",
        )
        r_ok = client.get("/api/auth/me", headers={"Authorization": f"Bearer {valid_tok}"})
        assert r_ok.status_code == 200
        body = r_ok.json()
        assert body["authenticated"] is True
        assert body["user"]["role"] == "observer"  # Never auto-promoted to admin

        expired_tok = pyjwt.encode(
            {
                "sub": "user-123",
                "email": "ranger@reserve.org",
                "aud": "authenticated",
                "exp": int(time.time()) - 60,
            },
            auth_mod.SUPABASE_JWT_SECRET,
            algorithm="HS256",
        )
        r_exp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_tok}"})
        assert r_exp.status_code == 401

        r_bad = client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.token.here"})
        assert r_bad.status_code == 401

        # Protected operational endpoint enforces JWT when Supabase is configured
        r_sites_unauth = client.get("/api/sites")
        assert r_sites_unauth.status_code == 401
        r_sites_ok = client.get("/api/sites", headers={"Authorization": f"Bearer {valid_tok}"})
        assert r_sites_ok.status_code == 200
    finally:
        auth_mod.SUPABASE_JWT_SECRET = orig_secret


if __name__ == "__main__":
    test_health_and_overview()
    test_dynamic_ranking_budgets()
    test_site_detail_and_coefficients()
    test_monitoring_endpoints_and_ws()
    test_auth_token_verification()
    print("All FastAPI endpoint tests passed.")
