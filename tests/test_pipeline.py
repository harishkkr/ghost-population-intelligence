"""Automated checks verifying Phase 1 scientific and data-quality invariants."""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

from backend.config import CLEANED_DATA_DIR, MODEL_READY_DIR, REPORTS_DIR
from backend.occupancy_prep import FORBIDDEN_FEATURE_COLUMNS


def test_cleaned_outputs_exist() -> None:
    expected = [
        CLEANED_DATA_DIR / "sites_clean.csv",
        CLEANED_DATA_DIR / "species_clean.csv",
        CLEANED_DATA_DIR / "habitat_by_wave_clean.csv",
        CLEANED_DATA_DIR / "surveys_clean.csv",
        CLEANED_DATA_DIR / "detector_outputs_clean.csv",
        CLEANED_DATA_DIR / "reference_occupancy_isolated.csv",
        MODEL_READY_DIR / "site_wave_habitat_table.csv",
        MODEL_READY_DIR / "observation_table.csv",
        REPORTS_DIR / "data_quality_report.json",
        REPORTS_DIR / "data_quality_report.md",
        REPORTS_DIR / "exploratory_summary.json",
    ]
    for path in expected:
        assert path.exists(), f"Missing expected output: {path}"


def test_no_reference_label_leakage_in_model_tables() -> None:
    for path in (
        MODEL_READY_DIR / "site_wave_habitat_table.csv",
        MODEL_READY_DIR / "observation_table.csv",
    ):
        cols = set(pd.read_csv(path, nrows=1).columns)
        assert not (cols & FORBIDDEN_FEATURE_COLUMNS), (
            f"Forbidden label columns found in {path}: {cols & FORBIDDEN_FEATURE_COLUMNS}"
        )


def test_zero_effort_records_are_never_non_detections() -> None:
    obs = pd.read_csv(MODEL_READY_DIR / "observation_table.csv")
    zero_effort = obs.loc[obs["flag_zero_effort_survey"] == True]  # noqa: E712
    assert len(zero_effort) > 0
    assert (zero_effort["detection_status"] == "missing_zero_effort").all()
    assert zero_effort["reported_detection"].isna().all()
    assert (~zero_effort["is_observed_outcome"]).all()


def test_primary_key_uniqueness_after_cleaning() -> None:
    sites = pd.read_csv(CLEANED_DATA_DIR / "sites_clean.csv")
    species = pd.read_csv(CLEANED_DATA_DIR / "species_clean.csv")
    hab = pd.read_csv(CLEANED_DATA_DIR / "habitat_by_wave_clean.csv")
    surveys = pd.read_csv(CLEANED_DATA_DIR / "surveys_clean.csv")
    det = pd.read_csv(CLEANED_DATA_DIR / "detector_outputs_clean.csv")

    assert sites["site_id"].is_unique and len(sites) == 120
    assert species["species_id"].is_unique and len(species) == 10
    assert not hab.duplicated(subset=["site_id", "wave"]).any() and len(hab) == 480
    assert surveys["survey_id"].is_unique and len(surveys) == 5760
    assert not det.duplicated(subset=["survey_id", "species_id"]).any() and len(det) == 57600


def test_reference_allocation_stays_unknown() -> None:
    ref = pd.read_csv(CLEANED_DATA_DIR / "reference_occupancy_isolated.csv")
    assert (ref["allocation_split"] == "UNKNOWN").all()
    assert ref["site_id"].nunique() == 60


def test_report_records_all_critical_warnings() -> None:
    report = json.loads((REPORTS_DIR / "data_quality_report.json").read_text(encoding="utf-8"))
    codes = {w["code"] for w in report["validation"]["warnings"]}
    assert "MISSING_CAL_BLIND_ALLOCATION" in codes
    assert "ZERO_EFFORT_MISSING_DETECTIONS" in codes
    assert "PERCENTAGE_STRING_ENCODING" in codes
    assert "NEGATIVE_ACTIVE_MINUTES" in codes


if __name__ == "__main__":
    test_cleaned_outputs_exist()
    test_no_reference_label_leakage_in_model_tables()
    test_zero_effort_records_are_never_non_detections()
    test_primary_key_uniqueness_after_cleaning()
    test_reference_allocation_stays_unknown()
    test_report_records_all_critical_warnings()
    print("All 6 Phase 1 verification checks passed.")
