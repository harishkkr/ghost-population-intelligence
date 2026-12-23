"""Lightweight YOLO + OpenCV wildlife & human-presence frame detector.

Designed for constrained hardware (e.g. RTX 3050 / 8GB RAM, 1-2 FPS low-res frames).
If OpenCV or Ultralytics YOLO is not installed, reports AI ENGINE OFFLINE honestly
and never fabricates detections.
"""

from __future__ import annotations

import base64
import logging
import os
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

logger = logging.getLogger("gpi.vision")

# Configurable custom wildlife model path (falls back to lightweight COCO yolo11n.pt)
WILDLIFE_MODEL_PATH = os.environ.get("WILDLIFE_MODEL_PATH", "").strip()
DEFAULT_COCO_MODEL = "yolo11n.pt"

# COCO animal classes + person (class index 0) supported by standard YOLO11n/YOLOv8n weights.
# Many wild forest species (e.g. tiger, leopard, sloth bear, gaur, wild boar,
# spotted deer, amphibians) are NOT native COCO classes and cannot be reliably
# distinguished by standard COCO weights without custom fine-tuning.
COCO_ANIMAL_CLASSES: frozenset[str] = frozenset(
    {
        "bird",
        "cat",
        "dog",
        "horse",
        "sheep",
        "cow",
        "elephant",
        "bear",
        "zebra",
        "giraffe",
    }
)
COCO_MONITORING_CLASSES: frozenset[str] = frozenset({"person"}) | COCO_ANIMAL_CLASSES

UNSUPPORTED_WILDLIFE_NOTE = (
    "Standard YOLO COCO weights detect 'person' (class 0) and 10 general animal classes "
    "(bird, cat, dog, horse, sheep, cow, elephant, bear, zebra, giraffe). Forest species "
    "such as Bengal tiger, Indian leopard, sloth bear, gaur, wild boar, spotted deer, "
    "and amphibians require custom ecological fine-tuning via WILDLIFE_MODEL_PATH."
)

_yolo_model = None
_yolo_load_error: str | None = None


def _get_model():
    global _yolo_model, _yolo_load_error
    if _yolo_model is not None:
        return _yolo_model
    if _yolo_load_error is not None:
        return None
    try:
        from ultralytics import YOLO

        weights = (
            WILDLIFE_MODEL_PATH
            if WILDLIFE_MODEL_PATH and Path(WILDLIFE_MODEL_PATH).exists()
            else DEFAULT_COCO_MODEL
        )
        _yolo_model = YOLO(weights)
        return _yolo_model
    except Exception as exc:  # pragma: no cover - depends on local weights
        _yolo_load_error = str(exc)
        logger.error("Failed to load YOLO model: %s", exc)
        return None


def get_vision_status() -> dict[str, Any]:
    """Return honest availability status of OpenCV, YOLO, model classes, and GPU."""
    missing: list[str] = []
    cv2_ok = False
    yolo_ok = False
    cuda_ok = False

    try:
        import cv2  # noqa: F401
        cv2_ok = True
    except ImportError:
        missing.append("opencv-python-headless")

    try:
        import ultralytics  # noqa: F401
        yolo_ok = True
    except ImportError:
        missing.append("ultralytics")

    try:
        import torch
        cuda_ok = bool(torch.cuda.is_available())
    except ImportError:
        pass

    available = cv2_ok and yolo_ok
    using_custom = bool(WILDLIFE_MODEL_PATH and Path(WILDLIFE_MODEL_PATH).exists())
    model_label = (
        Path(WILDLIFE_MODEL_PATH).name
        if using_custom
        else (DEFAULT_COCO_MODEL if available else None)
    )

    model_classes: list[str] = sorted(COCO_MONITORING_CLASSES)
    if available and _yolo_model is not None and getattr(_yolo_model, "names", None):
        model_classes = [str(v) for v in _yolo_model.names.values()]

    return {
        "available": available,
        "status": "READY" if available else "AI ENGINE OFFLINE",
        "model": model_label,
        "wildlife_model_path": WILDLIFE_MODEL_PATH or None,
        "using_custom_wildlife_model": using_custom,
        "supported_classes": sorted(COCO_MONITORING_CLASSES) if not using_custom else model_classes,
        "model_classes": model_classes,
        "device": "cuda" if cuda_ok else "cpu",
        "missing_packages": missing,
        "load_error": _yolo_load_error,
        "limitations": UNSUPPORTED_WILDLIFE_NOTE,
    }


def process_camera_frame(
    image_b64: str,
    camera_id: str = "LOCAL-WEBCAM-01",
    conf_threshold: float = 0.25,
    enable_tracking: bool = True,
) -> dict[str, Any]:
    """Decode a base64 JPEG/PNG frame and run lightweight YOLO detection + ByteTrack."""
    status = get_vision_status()
    now = datetime.now(timezone.utc).isoformat()

    if not status["available"]:
        return {
            "ai_status": "AI ENGINE OFFLINE",
            "inference_status": "AI ENGINE OFFLINE",
            "model_available": False,
            "model": None,
            "model_classes": [],
            "conf_threshold": conf_threshold,
            "camera_id": camera_id,
            "timestamp": now,
            "inference_ms": None,
            "detected_count": 0,
            "person_count": 0,
            "tracked_count": 0,
            "raw_predictions_count": 0,
            "detections": [],
            "reason": f"Missing required packages: {', '.join(status['missing_packages'])}.",
            "limitations": UNSUPPORTED_WILDLIFE_NOTE,
        }

    import cv2
    import numpy as np

    raw = image_b64.split(",", 1)[1] if "," in image_b64 else image_b64
    try:
        buf = np.frombuffer(base64.b64decode(raw), dtype=np.uint8)
        frame = cv2.imdecode(buf, cv2.IMREAD_COLOR)
    except Exception as exc:
        return {
            "ai_status": "FRAME_DECODE_ERROR",
            "inference_status": "AI INFERENCE ERROR",
            "model_available": True,
            "model": status.get("model"),
            "model_classes": status.get("model_classes", []),
            "conf_threshold": conf_threshold,
            "camera_id": camera_id,
            "timestamp": now,
            "inference_ms": None,
            "detected_count": 0,
            "person_count": 0,
            "tracked_count": 0,
            "raw_predictions_count": 0,
            "detections": [],
            "reason": f"Invalid image frame: {exc}",
            "limitations": UNSUPPORTED_WILDLIFE_NOTE,
        }

    if frame is None:
        return {
            "ai_status": "FRAME_DECODE_ERROR",
            "inference_status": "AI INFERENCE ERROR",
            "model_available": True,
            "model": status.get("model"),
            "model_classes": status.get("model_classes", []),
            "conf_threshold": conf_threshold,
            "camera_id": camera_id,
            "timestamp": now,
            "inference_ms": None,
            "detected_count": 0,
            "person_count": 0,
            "tracked_count": 0,
            "raw_predictions_count": 0,
            "detections": [],
            "reason": "Decoded frame was empty.",
            "limitations": UNSUPPORTED_WILDLIFE_NOTE,
        }

    model = _get_model()
    if model is None:
        return {
            "ai_status": "AI ENGINE OFFLINE",
            "inference_status": "AI INFERENCE ERROR",
            "model_available": False,
            "model": None,
            "model_classes": [],
            "conf_threshold": conf_threshold,
            "camera_id": camera_id,
            "timestamp": now,
            "inference_ms": None,
            "detected_count": 0,
            "person_count": 0,
            "tracked_count": 0,
            "raw_predictions_count": 0,
            "detections": [],
            "reason": _yolo_load_error or "YOLO model weights could not be loaded.",
            "limitations": UNSUPPORTED_WILDLIFE_NOTE,
        }

    h, w = frame.shape[:2]
    using_custom = bool(status.get("using_custom_wildlife_model"))
    model_classes = [str(v) for v in (model.names or {}).values()]
    t0 = time.perf_counter()

    try:
        if enable_tracking:
            try:
                results = model.track(
                    source=frame,
                    imgsz=640,
                    conf=conf_threshold,
                    persist=True,
                    tracker="bytetrack.yaml",
                    verbose=False,
                    device=status["device"],
                )
            except Exception as track_exc:
                logger.warning("Tracker fallback to predict(): %s", track_exc)
                results = model.predict(
                    source=frame,
                    imgsz=640,
                    conf=conf_threshold,
                    verbose=False,
                    device=status["device"],
                )
        else:
            results = model.predict(
                source=frame,
                imgsz=640,
                conf=conf_threshold,
                verbose=False,
                device=status["device"],
            )
    except Exception as inf_exc:
        logger.error("YOLO inference error: %s", inf_exc)
        return {
            "ai_status": "AI INFERENCE ERROR",
            "inference_status": "AI INFERENCE ERROR",
            "model_available": True,
            "model": status.get("model"),
            "model_classes": model_classes,
            "conf_threshold": conf_threshold,
            "camera_id": camera_id,
            "timestamp": now,
            "frame_size": [w, h],
            "inference_ms": round((time.perf_counter() - t0) * 1000.0, 1),
            "detected_count": 0,
            "person_count": 0,
            "tracked_count": 0,
            "raw_predictions_count": 0,
            "detections": [],
            "reason": f"AI inference error: {inf_exc}",
            "limitations": UNSUPPORTED_WILDLIFE_NOTE,
        }

    inference_ms = round((time.perf_counter() - t0) * 1000.0, 1)

    detections: list[dict[str, Any]] = []
    tracked_ids: set[int] = set()
    raw_predictions_count = 0
    person_count = 0

    if results:
        r0 = results[0]
        names = r0.names or {}
        if r0.boxes is not None:
            raw_predictions_count = len(r0.boxes)
            for box in r0.boxes:
                cls_idx = int(box.cls[0])
                label = str(names.get(cls_idx, f"unknown_{cls_idx}")).lower()
                if not using_custom and label not in COCO_MONITORING_CLASSES:
                    continue
                conf_val = round(float(box.conf[0]), 4)
                x1, y1, x2, y2 = [float(v) for v in box.xyxy[0].tolist()]
                track_id = int(box.id[0]) if box.id is not None else None
                if track_id is not None:
                    tracked_ids.add(track_id)
                if label == "person":
                    person_count += 1
                detections.append(
                    {
                        "class_id": cls_idx,
                        "species": label,
                        "confidence": conf_val,
                        "track_id": track_id,
                        "bbox_xyxy": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
                        "bbox_norm": [
                            round(x1 / max(w, 1), 4),
                            round(y1 / max(h, 1), 4),
                            round((x2 - x1) / max(w, 1), 4),
                            round((y2 - y1) / max(h, 1), 4),
                        ],
                        "camera_id": camera_id,
                        "timestamp": now,
                        "model_note": "Custom wildlife model" if using_custom else "COCO class",
                    }
                )

    if person_count > 0:
        inference_status = "PERSON DETECTED"
    elif len(detections) > 0:
        inference_status = "OBJECT DETECTED"
    else:
        inference_status = "NO OBJECT DETECTED"

    logger.info(
        "[%s] %s | raw=%d kept=%d person=%d conf>=%.2f %.1fms",
        camera_id,
        inference_status,
        raw_predictions_count,
        len(detections),
        person_count,
        conf_threshold,
        inference_ms,
    )

    return {
        "ai_status": "READY",
        "inference_status": inference_status,
        "model_available": True,
        "model": status.get("model"),
        "model_classes": model_classes,
        "conf_threshold": conf_threshold,
        "device": status.get("device"),
        "camera_id": camera_id,
        "timestamp": now,
        "frame_size": [w, h],
        "inference_ms": inference_ms,
        "detected_count": len(detections),
        "person_count": person_count,
        "tracked_count": len(tracked_ids),
        "raw_predictions_count": raw_predictions_count,
        "detections": detections,
        "reason": inference_status,
        "limitations": UNSUPPORTED_WILDLIFE_NOTE,
    }
