"""Exploratory analysis computed strictly from real cleaned datasets.

No fabricated statistics, synthetic charts, or extinction claims.
Non-detections are always reported as observed non-detections (never as absence).
"""

from __future__ import annotations

from typing import Any

import pandas as pd

from .cleaning import CleanDatasetBundle


def compute_exploratory_summary(
    cleaned: CleanDatasetBundle, observation_table: pd.DataFrame
) -> dict[str, Any]:
    """Generate descriptive statistics across sites, waves, effort, and detections."""
    summary: dict[str, Any] = {
        "note": (
            "Naive detection rates are NOT occupancy estimates (psi). "
            "Observed non-detections do not imply species absence or extinction."
        )
    }

    if cleaned.sites is not None:
        summary["sites"] = {
            "total_sites": int(len(cleaned.sites)),
            "by_region": {
                str(k): int(v) for k, v in cleaned.sites["region"].value_counts().items()
            },
            "audit_cost_summary": {
                "min": float(cleaned.sites["audit_cost"].min()),
                "max": float(cleaned.sites["audit_cost"].max()),
                "total_if_all_audited": float(cleaned.sites["audit_cost"].sum()),
            },
        }

    if cleaned.species is not None:
        summary["species"] = {
            "total_species": int(len(cleaned.species)),
            "by_guild": {
                str(k): int(v) for k, v in cleaned.species["guild"].value_counts().items()
            },
        }

    if cleaned.surveys is not None:
        s = cleaned.surveys
        summary["surveys"] = {
            "total_unique_surveys": int(len(s)),
            "by_wave": {str(k): int(v) for k, v in s["wave"].value_counts().sort_index().items()},
            "by_modality": {str(k): int(v) for k, v in s["modality"].value_counts().items()},
            "by_firmware_and_wave": {
                f"{w}|{f}": int(c)
                for (w, f), c in s.groupby(["wave", "firmware"]).size().items()
            },
            "valid_positive_effort_surveys": int(s["has_valid_positive_effort"].sum()),
            "zero_effort_surveys": int(s["flag_zero_effort_survey"].sum()),
            "negative_duration_flagged": int(s["flag_active_minutes_negative"].sum()),
            "missing_duration_flagged": int(s["flag_active_minutes_missing"].sum()),
            "over_scheduled_flagged": int(s["flag_active_minutes_exceeds_scheduled"].sum()),
        }

    # Detector status breakdown (missing vs genuine non-detections vs detections)
    status_counts = {
        str(k): int(v)
        for k, v in observation_table["detection_status"].value_counts().items()
    }
    summary["detection_outcomes"] = {
        "total_survey_species_records": int(len(observation_table)),
        "by_detection_status": status_counts,
        "observed_detection_rate_among_non_missing_only": (
            round(
                float(
                    observation_table.loc[
                        observation_table["is_observed_outcome"], "reported_detection"
                    ].mean()
                ),
                4,
            )
            if observation_table["is_observed_outcome"].any()
            else None
        ),
    }

    # Naive observed detection rate by wave (explicitly labeled as confounded by effort/p)
    obs_valid = observation_table.loc[observation_table["is_observed_outcome"]].copy()
    by_wave_rates: dict[str, dict[str, Any]] = {}
    for wave, grp in observation_table.groupby("wave"):
        grp_obs = grp.loc[grp["is_observed_outcome"]]
        by_wave_rates[str(wave)] = {
            "total_records": int(len(grp)),
            "observed_records": int(len(grp_obs)),
            "missing_zero_effort": int((grp["detection_status"] == "missing_zero_effort").sum()),
            "missing_active_survey": int((grp["detection_status"] == "missing_active_survey").sum()),
            "detected_count": int((grp["detection_status"] == "detected").sum()),
            "non_detection_count": int((grp["detection_status"] == "non_detection").sum()),
            "naive_detection_rate_observed_only": (
                round(float(grp_obs["reported_detection"].mean()), 4)
                if len(grp_obs) > 0
                else None
            ),
            "mean_effort_fraction": (
                round(float(grp["effort_fraction"].mean()), 4)
                if grp["effort_fraction"].notna().any()
                else None
            ),
            "firmware_f2_share": round(float((grp["firmware"] == "F2").mean()), 4),
        }
    summary["by_wave_naive_summary"] = by_wave_rates

    # Reference occupancy presence (structural metadata only — no leakage to models)
    if cleaned.reference_occupancy_isolated is not None:
        ref = cleaned.reference_occupancy_isolated
        summary["reference_occupancy_metadata"] = {
            "total_rows": int(len(ref)),
            "sites_with_labels": int(ref["site_id"].nunique()),
            "allocation_split": "UNKNOWN (missing CAL/BLIND source)",
            "warning": (
                "Reference occupancy labels are strictly isolated and excluded from "
                "all feature matrices and observation tables."
            ),
        }

    return summary
