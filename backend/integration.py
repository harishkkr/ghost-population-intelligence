"""Relational data integration with strict leakage prevention.

Reference occupancy labels are NEVER merged into feature tables or
model-ready observation tables.
"""

from __future__ import annotations

import pandas as pd

from .cleaning import CleanDatasetBundle


def build_site_wave_habitat_table(cleaned: CleanDatasetBundle) -> pd.DataFrame:
    """Join site static covariates with wave-level habitat conditions.

    Contains NO reference occupancy labels and NO detector outputs.
    """
    if cleaned.sites is None or cleaned.habitat_by_wave is None:
        raise ValueError("Both sites and habitat_by_wave are required for integration.")

    site_cols = [
        "site_id",
        "region",
        "elevation_m",
        "initial_canopy",
        "initial_isolation",
        "audit_cost",
    ]
    hab_cols = [
        "site_id",
        "wave",
        "canopy_fraction",
        "canopy_fraction_flag_out_of_range",
        "fragmentation",
        "fragmentation_flag_out_of_range",
        "disturbance_index",
        "disturbance_index_flag_out_of_range",
        "water_availability",
        "water_availability_flag_out_of_range",
    ]
    merged = cleaned.habitat_by_wave[hab_cols].merge(
        cleaned.sites[site_cols],
        on="site_id",
        how="left",
        validate="many_to_one",
    )
    if "occupied" in merged.columns:
        raise RuntimeError("Leakage guard triggered: 'occupied' entered habitat table.")
    return merged


def build_observation_table(cleaned: CleanDatasetBundle) -> pd.DataFrame:
    """Build the unified survey × species observation table (label-free).

    Separates:
    - Detection outcomes & detector outputs (reported_detection, detection_status,
      model_score, event_count)
    - Survey effort & detection conditions (scheduled_minutes, active_minutes,
      effort_fraction, modality, noise_index, obstruction_index, rain_index,
      firmware, time_of_day)
    - Ecological habitat & static site covariates (elevation_m, canopy_fraction,
      fragmentation, disturbance_index, water_availability, etc.)
    - Species traits (guild, audio_suitability, camera_suitability, conservation_weight)

    Strictly excludes ``reference_occupancy`` labels (``occupied``).
    """
    if any(
        t is None
        for t in (
            cleaned.detector_outputs,
            cleaned.surveys,
            cleaned.sites,
            cleaned.species,
            cleaned.habitat_by_wave,
        )
    ):
        raise ValueError("All five non-label tables are required to build observation_table.")

    det_cols = [
        "survey_id",
        "species_id",
        "reported_detection",
        "detection_status",
        "is_observed_outcome",
        "model_score",
        "model_score_was_percent",
        "model_score_flag_out_of_range",
        "event_count",
        "flag_event_count_negative",
        "flag_detection_event_inconsistent",
    ]
    sur_cols = [
        "survey_id",
        "site_id",
        "wave",
        "replicate",
        "modality",
        "scheduled_minutes",
        "active_minutes",
        "effort_fraction",
        "has_valid_positive_effort",
        "flag_zero_effort_survey",
        "flag_active_minutes_negative",
        "flag_active_minutes_exceeds_scheduled",
        "flag_active_minutes_missing",
        "noise_index",
        "obstruction_index",
        "rain_index",
        "firmware",
        "time_of_day",
    ]
    sp_cols = [
        "species_id",
        "guild",
        "audio_suitability",
        "camera_suitability",
        "conservation_weight",
    ]
    site_wave = build_site_wave_habitat_table(cleaned)

    obs = cleaned.detector_outputs[det_cols].merge(
        cleaned.surveys[sur_cols],
        on="survey_id",
        how="left",
        validate="many_to_one",
    )
    obs = obs.merge(
        cleaned.species[sp_cols],
        on="species_id",
        how="left",
        validate="many_to_one",
    )
    obs = obs.merge(
        site_wave,
        on=["site_id", "wave"],
        how="left",
        validate="many_to_one",
    )

    if "occupied" in obs.columns:
        raise RuntimeError("Leakage guard triggered: 'occupied' entered observation_table.")

    return obs
