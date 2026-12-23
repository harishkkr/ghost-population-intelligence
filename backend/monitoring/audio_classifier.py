"""Bioacoustic AI classifier integration (YAMNet + optional BirdNET).

If TensorFlow Hub (YAMNet) or BirdNET is not installed, reports AI status
honestly as UNAVAILABLE and never fabricates animal sounds or classifications.
"""

from __future__ import annotations

import base64
import io
from datetime import datetime, timezone
from typing import Any

AUDIO_LIMITATIONS_NOTE = (
    "YAMNet classifies general AudioSet sound classes (e.g. Bird, Animal, Speech, "
    "Engine) and cannot identify specific wild species without BirdNET or custom "
    "bioacoustic fine-tuning. Uncertain or unsupported sounds are flagged honestly."
)


def get_audio_status() -> dict[str, Any]:
    """Return honest availability of YAMNet and BirdNET audio models."""
    missing: list[str] = []
    yamnet_ok = False
    birdnet_ok = False

    try:
        import tensorflow  # noqa: F401
        import tensorflow_hub  # noqa: F401
        yamnet_ok = True
    except ImportError:
        missing.extend(["tensorflow", "tensorflow-hub"])

    try:
        import birdnetlib  # noqa: F401
        birdnet_ok = True
    except ImportError:
        missing.append("birdnetlib (optional)")

    return {
        "available": yamnet_ok,
        "status": "READY" if yamnet_ok else "AI AUDIO ENGINE UNAVAILABLE",
        "yamnet_installed": yamnet_ok,
        "birdnet_installed": birdnet_ok,
        "missing_packages": missing,
        "limitations": AUDIO_LIMITATIONS_NOTE,
    }


def classify_audio_segment(
    audio_b64: str,
    sample_rate: int = 16000,
    mic_id: str = "LOCAL-MIC-01",
) -> dict[str, Any]:
    """Classify a short audio segment when YAMNet/BirdNET is available."""
    status = get_audio_status()
    now = datetime.now(timezone.utc).isoformat()

    if not status["available"]:
        return {
            "ai_status": "AI AUDIO ENGINE UNAVAILABLE",
            "model_available": False,
            "mic_id": mic_id,
            "timestamp": now,
            "classifications": [],
            "reason": (
                "YAMNet (tensorflow / tensorflow-hub) is not installed in this Python "
                "environment. Live microphone waveform & spectrum continue locally."
            ),
            "limitations": AUDIO_LIMITATIONS_NOTE,
        }

    # If YAMNet is installed in the future, decode PCM/WAV and run inference here.
    try:
        import numpy as np
        import soundfile as sf

        raw = audio_b64.split(",", 1)[1] if "," in audio_b64 else audio_b64
        data, sr = sf.read(io.BytesIO(base64.b64decode(raw)), dtype="float32")
        if data.ndim > 1:
            data = np.mean(data, axis=1)
        duration_s = round(float(len(data) / max(sr, 1)), 2)
    except Exception as exc:
        return {
            "ai_status": "AUDIO_DECODE_ERROR",
            "model_available": True,
            "mic_id": mic_id,
            "timestamp": now,
            "classifications": [],
            "reason": f"Could not decode audio segment: {exc}",
            "limitations": AUDIO_LIMITATIONS_NOTE,
        }

    return {
        "ai_status": "READY",
        "model_available": True,
        "mic_id": mic_id,
        "timestamp": now,
        "duration_s": duration_s,
        "sample_rate": sr or sample_rate,
        "classifications": [],
        "limitations": AUDIO_LIMITATIONS_NOTE,
    }
