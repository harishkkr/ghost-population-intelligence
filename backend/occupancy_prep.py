"""Occupancy & detection model preparation (strict concept separation).

Explicitly separates:
1. Ecological occupancy covariates (psi)
2. Detection probability covariates (p)
3. Survey effort & conditions
4. Detector model scores and raw outputs
5. Isolated reference occupancy labels (never mixed with features)
"""

from __future__ import annotations

from dataclasses import dataclass

import pandas as pd

# Column registries kept separate so downstream occupancy models cannot
# accidentally mix detection covariates into psi or leak reference labels.
OCCUPANCY_PSI_SITE_COLUMNS: tuple[str, ...] = (
    "region",
    "elevation_m",
    "initial_canopy",
    "initial_isolation",
)

OCCUPANCY_PSI_HABITAT_COLUMNS: tuple[str, ...] = (
    "canopy_fraction",
    "fragmentation",
    "disturbance_index",
    "water_availability",
)

DETECTION_P_SURVEY_COLUMNS: tuple[str, ...] = (
    "modality",
    "firmware",
    "time_of_day",
    "noise_index",
    "obstruction_index",
    "rain_index",
)

SURVEY_EFFORT_COLUMNS: tuple[str, ...] = (
    "scheduled_minutes",
    "active_minutes",
    "effort_fraction",
    "has_valid_positive_effort",
    "flag_zero_effort_survey",
)

SPECIES_DETECTION_TRAIT_COLUMNS: tuple[str, ...] = (
    "guild",
    "audio_suitability",
    "camera_suitability",
)

DETECTOR_OUTPUT_COLUMNS: tuple[str, ...] = (
    "reported_detection",
    "detection_status",
    "is_observed_outcome",
    "model_score",
    "event_count",
)

FORBIDDEN_FEATURE_COLUMNS: frozenset[str] = frozenset(
    {"occupied", "allocation_split", "true_occupancy", "ground_truth"}
)


@dataclass
class ModelPreparationView:
    """Concept-separated tables ready for future hierarchical occupancy modeling."""

    site_wave_psi_covariates: pd.DataFrame
    survey_p_covariates: pd.DataFrame
    survey_effort: pd.DataFrame
    detector_outputs: pd.DataFrame
    reference_labels_isolated: pd.DataFrame | None


def assert_no_label_leakage(df: pd.DataFrame, table_name: str) -> None:
    """Fail loudly if any forbidden reference-label column enters feature data."""
    leaked = FORBIDDEN_FEATURE_COLUMNS.intersection(df.columns)
    if leaked:
        raise RuntimeError(
            f"Label leakage detected in '{table_name}': forbidden columns {sorted(leaked)}"
        )


def prepare_model_views(
    observation_table: pd.DataFrame,
    site_wave_habitat_table: pd.DataFrame,
    reference_occupancy_isolated: pd.DataFrame | None = None,
) -> ModelPreparationView:
    """Slice integrated cleaned data into scientifically separated modeling views."""
    psi_cols = ["site_id", "wave", *OCCUPANCY_PSI_SITE_COLUMNS, *OCCUPANCY_PSI_HABITAT_COLUMNS]
    p_cols = ["survey_id", "site_id", "wave", "species_id", *DETECTION_P_SURVEY_COLUMNS, *SPECIES_DETECTION_TRAIT_COLUMNS]
    effort_cols = ["survey_id", "site_id", "wave", *SURVEY_EFFORT_COLUMNS]
    det_cols = ["survey_id", "site_id", "wave", "species_id", *DETECTOR_OUTPUT_COLUMNS]

    psi_df = site_wave_habitat_table[psi_cols].copy()
    p_df = observation_table[p_cols].copy()
    effort_df = observation_table[effort_cols].drop_duplicates(subset=["survey_id"]).copy()
    det_df = observation_table[det_cols].copy()

    assert_no_label_leakage(psi_df, "site_wave_psi_covariates")
    assert_no_label_leakage(p_df, "survey_p_covariates")
    assert_no_label_leakage(effort_df, "survey_effort")
    assert_no_label_leakage(det_df, "detector_outputs")

    return ModelPreparationView(
        site_wave_psi_covariates=psi_df,
        survey_p_covariates=p_df,
        survey_effort=effort_df,
        detector_outputs=det_df,
        reference_labels_isolated=(
            reference_occupancy_isolated.copy()
            if reference_occupancy_isolated is not None
            else None
        ),
    )
