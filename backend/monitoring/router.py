"""FastAPI router and WebSocket endpoints for /live-monitoring & /mobile-camera."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from .audio_classifier import classify_audio_segment, get_audio_status
from .pairing import create_pairing_session, get_pairing_session
from .vision_detector import get_vision_status, process_camera_frame

router = APIRouter(tags=["live-monitoring"])


class CameraFrameRequest(BaseModel):
    image_b64: str = Field(..., min_length=16, description="Base64 JPEG/PNG frame")
    camera_id: str = Field(default="LOCAL-WEBCAM-01")
    conf_threshold: float = Field(default=0.25, ge=0.05, le=0.95)


class AudioSegmentRequest(BaseModel):
    audio_b64: str = Field(..., min_length=16, description="Base64 WAV/PCM audio clip")
    sample_rate: int = Field(default=16000, ge=8000, le=48000)
    mic_id: str = Field(default="LOCAL-MIC-01")


@router.get("/api/monitoring/status")
def monitoring_status() -> dict[str, Any]:
    """Return honest status of vision AI, bioacoustic AI, and MQTT readiness."""
    try:
        vision = get_vision_status()
    except Exception as exc:
        vision = {
            "available": False,
            "status": "AI ENGINE OFFLINE",
            "model": None,
            "device": "cpu",
            "missing_packages": [],
            "load_error": str(exc),
        }
    try:
        audio = get_audio_status()
    except Exception as exc:
        audio = {
            "available": False,
            "status": "AI AUDIO ENGINE UNAVAILABLE",
            "missing_packages": [],
            "error": str(exc),
        }
    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "vision": vision,
        "audio": audio,
        "mqtt": {
            "connected": False,
            "status": "NOT CONNECTED",
            "note": "Environmental sensors are currently in SIMULATION / NOT CONNECTED mode.",
        },
        "hardware_profile": "Optimized for 1-2 FPS low-res frames & short audio segments",
    }


@router.post("/api/monitoring/pair/create")
def create_phone_pair() -> dict[str, Any]:
    """Generate a temporary 15-minute pairing code for Android phone camera streaming."""
    return create_pairing_session()


@router.get("/api/monitoring/pair/{code}")
def check_phone_pair(code: str) -> dict[str, Any]:
    """Validate an active pairing code before opening the phone WebSocket."""
    sess = get_pairing_session(code)
    if not sess:
        raise HTTPException(status_code=404, detail="Pairing code invalid or expired.")
    return {
        "valid": True,
        "code": sess.code,
        "phone_connected": sess.phone_ws is not None,
    }


@router.get("/api/monitoring/ca-cert")
def download_local_ca_cert() -> FileResponse:
    """Serve the local development Root CA certificate for Android/Windows trust installation."""
    ca_path = Path(__file__).resolve().parents[2] / "frontend" / ".certs" / "gpi-local-ca.crt"
    if not ca_path.exists():
        raise HTTPException(status_code=404, detail="Local CA certificate not generated.")
    return FileResponse(
        path=str(ca_path),
        media_type="application/x-x509-ca-cert",
        filename="gpi-local-ca.crt",
    )


@router.post("/api/monitoring/camera/frame")
def analyze_camera_frame(payload: CameraFrameRequest) -> dict[str, Any]:
    """Process a single low-resolution camera frame."""
    return process_camera_frame(
        image_b64=payload.image_b64,
        camera_id=payload.camera_id,
        conf_threshold=payload.conf_threshold,
    )


@router.post("/api/monitoring/audio/classify")
def analyze_audio_segment(payload: AudioSegmentRequest) -> dict[str, Any]:
    """Classify a short audio segment via YAMNet/BirdNET when installed."""
    return classify_audio_segment(
        audio_b64=payload.audio_b64,
        sample_rate=payload.sample_rate,
        mic_id=payload.mic_id,
    )


async def _broadcast_to_viewers(code: str, message: dict[str, Any]) -> None:
    sess = get_pairing_session(code)
    if not sess:
        return
    dead: list[WebSocket] = []
    for viewer in list(sess.viewer_sockets):
        try:
            await viewer.send_json(message)
        except Exception:
            dead.append(viewer)
    for d in dead:
        sess.viewer_sockets.discard(d)


@router.websocket("/ws/mobile/{code}")
async def mobile_camera_websocket(websocket: WebSocket, code: str) -> None:
    """Android phone streams lightweight JPEG frames here; runs YOLO & relays to dashboard."""
    sess = get_pairing_session(code)
    if not sess:
        await websocket.close(code=4004, reason="Pairing code invalid or expired")
        return

    await websocket.accept()
    sess.phone_ws = websocket
    await _broadcast_to_viewers(
        sess.code,
        {"type": "phone_status", "status": "CONNECTED", "code": sess.code},
    )

    try:
        while True:
            msg = await websocket.receive_json()
            if msg.get("type") == "frame" and msg.get("image_b64"):
                cam_id = str(msg.get("camera_id") or f"ANDROID-{sess.code}")
                ai_res = process_camera_frame(
                    image_b64=msg["image_b64"],
                    camera_id=cam_id,
                    conf_threshold=float(msg.get("conf_threshold", 0.25)),
                )
                relay_payload = {
                    "type": "phone_frame",
                    "image_b64": msg["image_b64"],
                    "camera_id": cam_id,
                    "detections": ai_res.get("detections", []),
                    "ai_status": ai_res.get("ai_status"),
                    "inference_status": ai_res.get("inference_status"),
                    "model_available": ai_res.get("model_available", False),
                    "model": ai_res.get("model"),
                    "model_classes": ai_res.get("model_classes", []),
                    "conf_threshold": ai_res.get("conf_threshold", 0.25),
                    "device": ai_res.get("device"),
                    "inference_ms": ai_res.get("inference_ms"),
                    "detected_count": ai_res.get("detected_count", 0),
                    "person_count": ai_res.get("person_count", 0),
                    "tracked_count": ai_res.get("tracked_count", 0),
                    "raw_predictions_count": ai_res.get("raw_predictions_count", 0),
                    "reason": ai_res.get("reason"),
                    "frame_size": ai_res.get("frame_size"),
                    "timestamp": ai_res.get("timestamp"),
                }
                await _broadcast_to_viewers(sess.code, relay_payload)
                # Send lightweight detection ack back to phone
                await websocket.send_json(
                    {
                        "type": "frame_ack",
                        "ai_status": ai_res.get("ai_status"),
                        "inference_ms": ai_res.get("inference_ms"),
                        "detections": ai_res.get("detections", []),
                    }
                )
            elif msg.get("type") == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        pass
    finally:
        if sess.phone_ws is websocket:
            sess.phone_ws = None
        await _broadcast_to_viewers(
            sess.code,
            {"type": "phone_status", "status": "DISCONNECTED", "code": sess.code},
        )


@router.websocket("/ws/monitoring")
async def monitoring_websocket(websocket: WebSocket, code: str | None = None) -> None:
    """Dashboard WebSocket for status & paired phone stream relay."""
    await websocket.accept()
    sess = get_pairing_session(code) if code else None
    if sess:
        sess.viewer_sockets.add(websocket)
        await websocket.send_json(
            {
                "type": "phone_status",
                "status": "CONNECTED" if sess.phone_ws else "WAITING",
                "code": sess.code,
            }
        )

    await websocket.send_json({"type": "status", "payload": monitoring_status()})

    try:
        while True:
            msg = await websocket.receive_json()
            mtype = msg.get("type")
            if mtype == "ping":
                await websocket.send_json(
                    {"type": "pong", "timestamp": datetime.now(timezone.utc).isoformat()}
                )
            elif mtype == "camera_frame" and msg.get("image_b64"):
                res = process_camera_frame(
                    image_b64=msg["image_b64"],
                    camera_id=msg.get("camera_id", "LOCAL-WEBCAM-01"),
                    conf_threshold=float(msg.get("conf_threshold", 0.35)),
                )
                await websocket.send_json({"type": "camera_result", "payload": res})
            elif mtype == "audio_segment" and msg.get("audio_b64"):
                res = classify_audio_segment(
                    audio_b64=msg["audio_b64"],
                    sample_rate=int(msg.get("sample_rate", 16000)),
                    mic_id=msg.get("mic_id", "LOCAL-MIC-01"),
                )
                await websocket.send_json({"type": "audio_result", "payload": res})
    except WebSocketDisconnect:
        pass
    finally:
        if sess:
            sess.viewer_sockets.discard(websocket)


@router.websocket("/ws/authority")
async def authority_websocket(websocket: WebSocket) -> None:
    """Command Center telemetry/status WebSocket stream."""
    await websocket.accept()
    await websocket.send_json(
        {
            "type": "authority_status",
            "mode": "public_demo",
            "status": "CONNECTED",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "monitoring": monitoring_status(),
        }
    )
    try:
        while True:
            msg = await websocket.receive_json()
            if msg.get("type") == "ping":
                await websocket.send_json(
                    {"type": "pong", "timestamp": datetime.now(timezone.utc).isoformat()}
                )
    except WebSocketDisconnect:
        pass
