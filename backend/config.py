"""Configuration, paths, canonical schemas, and validation rules for Ghost Population Intelligence."""

from __future__ import annotations

import os
from pathlib import Path

# Project root is the parent of the backend package directory.
PROJECT_ROOT = Path(__file__).resolve().parent.parent

# Source data paths. Configurable via GPI_RAW_DATA_DIR environment variable;
# otherwise prefers data/raw/ and falls back to datasets/ in the workspace.
_ENV_RAW_DIR = os.environ.get("GPI_RAW_DATA_DIR", "").strip()
RAW_DATA_PRIMARY = Path(_ENV_RAW_DIR) if _ENV_RAW_DIR else (PROJECT_ROOT / "data" / "raw")
RAW_DATA_FALLBACK = PROJECT_ROOT / "datasets"

CLEANED_DATA_DIR = PROJECT_ROOT / "data" / "cleaned"
MODEL_READY_DIR = CLEANED_DATA_DIR / "model_ready"
REPORTS_DIR = PROJECT_ROOT / "data" / "reports"

EXPECTED_FILES: tuple[str, ...] = (
    "sites.csv",
    "species.csv",
    "habitat_by_wave.csv",
    "surveys.csv",
    "detector_outputs.csv",
    "reference_occupancy.csv",
)

# Tokens treated as explicit missing values during parsing.
MISSING_TOKENS: frozenset[str] = frozenset(
    {"", "na", "n/a", "null", "none", "nan", "missing", "-"}
)

# Expected columns per source file (used for schema verification).
EXPECTED_COLUMNS: dict[str, list[str]] = {
    "sites.csv": [
        "site_id",
        "region",
        "elevation_m",
        "initial_canopy",
        "initial_isolation",
        "audit_cost",
    ],
    "species.csv": [
        "species_id",
        "guild",
        "audio_suitability",
        "camera_suitability",
        "conservation_weight",
    ],
    "habitat_by_wave.csv": [
        "site_id",
        "wave",
        "canopy_fraction",
        "fragmentation",
        "disturbance_index",
        "water_availability",
    ],
    "surveys.csv": [
        "survey_id",
        "site_id",
        "wave",
        "replicate",
        "modality",
        "scheduled_minutes",
        "active_minutes",
        "noise_index",
        "obstruction_index",
        "rain_index",
        "firmware",
        "time_of_day",
    ],
    "detector_outputs.csv": [
        "survey_id",
        "species_id",
        "reported_detection",
        "model_score",
        "event_count",
    ],
    "reference_occupancy.csv": [
        "site_id",
        "species_id",
        "wave",
        "occupied",
    ],
}

# Primary keys after identifier normalization.
PRIMARY_KEYS: dict[str, list[str]] = {
    "sites.csv": ["site_id"],
    "species.csv": ["species_id"],
    "habitat_by_wave.csv": ["site_id", "wave"],
    "surveys.csv": ["survey_id"],
    "detector_outputs.csv": ["survey_id", "species_id"],
    "reference_occupancy.csv": ["site_id", "species_id", "wave"],
}

# Expected valid numeric ranges [min, max] for bounded indices/probabilities.
UNIT_INTERVAL_COLUMNS: dict[str, list[str]] = {
    "sites.csv": ["initial_canopy", "initial_isolation"],
    "species.csv": ["audio_suitability", "camera_suitability"],
    "habitat_by_wave.csv": [
        "canopy_fraction",
        "fragmentation",
        "disturbance_index",
        "water_availability",
    ],
    "surveys.csv": ["noise_index", "obstruction_index", "rain_index"],
    "detector_outputs.csv": ["model_score"],
}

# Canonical categorical domains (uppercase/lowercase applied during normalization).
VALID_WAVES: tuple[str, ...] = ("W0", "W1", "W2", "W3")
VALID_REGIONS: tuple[str, ...] = ("NORTH", "CENTRAL", "SOUTH")
VALID_MODALITIES: tuple[str, ...] = ("audio", "camera")
VALID_FIRMWARE: tuple[str, ...] = ("F1", "F2")
VALID_TIMES_OF_DAY: tuple[str, ...] = ("dawn", "day", "night")


def resolve_raw_data_dir() -> tuple[Path, bool]:
    """Return (directory_path, used_fallback_flag).

    Prefers ``GPI_RAW_DATA_DIR`` (if set) or ``data/raw/`` when it contains
    at least one expected CSV file; otherwise falls back to ``datasets/``
    without moving or altering originals.
    """
    if _ENV_RAW_DIR:
        if RAW_DATA_PRIMARY.exists() and any((RAW_DATA_PRIMARY / f).exists() for f in EXPECTED_FILES):
            return RAW_DATA_PRIMARY, False
        raise FileNotFoundError(
            f"GPI_RAW_DATA_DIR='{RAW_DATA_PRIMARY}' does not contain expected source CSV files."
        )

    if RAW_DATA_PRIMARY.exists():
        found_primary = any((RAW_DATA_PRIMARY / f).exists() for f in EXPECTED_FILES)
        if found_primary:
            return RAW_DATA_PRIMARY, False

    if RAW_DATA_FALLBACK.exists():
        found_fallback = any((RAW_DATA_FALLBACK / f).exists() for f in EXPECTED_FILES)
        if found_fallback:
            return RAW_DATA_FALLBACK, True

    raise FileNotFoundError(
        f"No expected source CSV files found in either '{RAW_DATA_PRIMARY}' "
        f"or '{RAW_DATA_FALLBACK}'."
    )
