"""Reproducible, non-destructive data cleaning pipeline.

Design rules:
- Original raw files are never modified.
- Questionable records are never silently discarded; raw values are preserved in
  ``*_raw`` columns alongside explicit boolean quality flags.
- Missing values remain missing (never imputed or invented).
- Exact non-conflicting duplicates are deduplicated with full counts logged.
- Missing detector records are explicitly distinguished from genuine
  non-detections using ``detection_status``.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

import numpy as np
import pandas as pd

from .config import MISSING_TOKENS, VALID_FIRMWARE, VALID_MODALITIES, VALID_REGIONS, VALID_TIMES_OF_DAY, VALID_WAVES
from .ingestion import RawDatasetBundle


@dataclass
class CleanDatasetBundle:
    """Cleaned tables plus audit log of all transformations applied."""

    sites: pd.DataFrame | None = None
    species: pd.DataFrame | None = None
    habitat_by_wave: pd.DataFrame | None = None
    surveys: pd.DataFrame | None = None
    detector_outputs: pd.DataFrame | None = None
    reference_occupancy_isolated: pd.DataFrame | None = None
    audit_log: dict[str, Any] = field(default_factory=dict)


def _norm_upper(series: pd.Series) -> pd.Series:
    return series.astype(str).str.strip().str.upper()


def _norm_lower(series: pd.Series) -> pd.Series:
    return series.astype(str).str.strip().str.lower()


def _parse_numeric(series: pd.Series) -> tuple[pd.Series, pd.Series]:
    """Parse numeric strings while treating known sentinel tokens as NaN.

    Returns (numeric_series, is_percent_mask).
    """
    stripped = series.astype(str).str.strip()
    is_missing = stripped.str.lower().isin(MISSING_TOKENS)
    is_percent = stripped.str.endswith("%") & ~is_missing

    out = pd.Series(np.nan, index=series.index, dtype="float64")
    std_mask = ~is_missing & ~is_percent
    out.loc[std_mask] = pd.to_numeric(stripped.loc[std_mask], errors="coerce")
    if is_percent.any():
        pct_vals = pd.to_numeric(stripped.loc[is_percent].str.rstrip("%"), errors="coerce")
        out.loc[is_percent] = pct_vals / 100.0
    return out, is_percent


def _clean_unit_interval_col(
    df: pd.DataFrame, col: str, allow_percent: bool = False
) -> dict[str, int]:
    """Clean a [0, 1] column in-place while preserving raw values and flags."""
    raw_col = f"{col}_raw"
    df[raw_col] = df[col].astype(str)
    parsed, is_pct = _parse_numeric(df[col])

    if allow_percent:
        df[f"{col}_was_percent"] = is_pct.astype(bool)

    out_of_range = parsed.notna() & ((parsed < 0.0) | (parsed > 1.0))
    df[f"{col}_flag_out_of_range"] = out_of_range.astype(bool)
    cleaned = parsed.mask(out_of_range, np.nan)
    df[col] = cleaned

    return {
        "missing_after_parse": int(parsed.isna().sum()),
        "converted_from_percent": int(is_pct.sum()),
        "flagged_out_of_range_set_na": int(out_of_range.sum()),
    }


def _deduplicate_exact_or_raise(
    df: pd.DataFrame, key_cols: list[str], table_name: str
) -> tuple[pd.DataFrame, int]:
    """Drop duplicate keys only if all duplicate rows agree on normalized values."""
    dup_mask = df.duplicated(subset=key_cols, keep=False)
    n_before = len(df)
    if dup_mask.any():
        dup_slice = df.loc[dup_mask].copy()
        for col in dup_slice.columns:
            dup_slice[col] = dup_slice[col].astype(str).str.strip().str.upper()
        nunique_tbl = dup_slice.groupby(key_cols).nunique()
        if (nunique_tbl > 1).any().any():
            n_conflicts = int((nunique_tbl > 1).any(axis=1).sum())
            raise ValueError(
                f"Cannot safely deduplicate {table_name}: {n_conflicts} keys have "
                f"conflicting values across duplicate rows."
            )
    deduped = df.drop_duplicates(subset=key_cols, keep="first").reset_index(drop=True)
    return deduped, n_before - len(deduped)


def clean_sites(df_raw: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    df = df_raw.copy()
    df["site_id"] = _norm_upper(df["site_id"])
    df["region"] = _norm_upper(df["region"])
    df["elevation_m"], _ = _parse_numeric(df["elevation_m"])
    df["audit_cost"], _ = _parse_numeric(df["audit_cost"])

    stats: dict[str, Any] = {
        "invalid_regions": int((~df["region"].isin(VALID_REGIONS)).sum()),
    }
    for col in ("initial_canopy", "initial_isolation"):
        stats[col] = _clean_unit_interval_col(df, col)

    df, dropped = _deduplicate_exact_or_raise(df, ["site_id"], "sites.csv")
    stats["deduplicated_exact_rows"] = dropped
    stats["output_rows"] = int(len(df))
    return df, stats


def clean_species(df_raw: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    df = df_raw.copy()
    df["species_id"] = _norm_upper(df["species_id"])
    df["guild"] = _norm_lower(df["guild"])
    df["conservation_weight"], _ = _parse_numeric(df["conservation_weight"])

    stats: dict[str, Any] = {}
    for col in ("audio_suitability", "camera_suitability"):
        stats[col] = _clean_unit_interval_col(df, col)

    df, dropped = _deduplicate_exact_or_raise(df, ["species_id"], "species.csv")
    stats["deduplicated_exact_rows"] = dropped
    stats["output_rows"] = int(len(df))
    return df, stats


def clean_habitat(df_raw: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    df = df_raw.copy()
    df["site_id"] = _norm_upper(df["site_id"])
    df["wave"] = _norm_upper(df["wave"])

    # Normalize keys before deduplication so whitespace/case duplicates collapse cleanly.
    df, dropped = _deduplicate_exact_or_raise(df, ["site_id", "wave"], "habitat_by_wave.csv")
    stats: dict[str, Any] = {
        "deduplicated_exact_rows": dropped,
        "invalid_waves": int((~df["wave"].isin(VALID_WAVES)).sum()),
    }
    for col in ("canopy_fraction", "fragmentation", "disturbance_index", "water_availability"):
        stats[col] = _clean_unit_interval_col(df, col)

    stats["output_rows"] = int(len(df))
    return df, stats


def clean_surveys(df_raw: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    df = df_raw.copy()
    df["survey_id"] = _norm_upper(df["survey_id"])
    df["site_id"] = _norm_upper(df["site_id"])
    df["wave"] = _norm_upper(df["wave"])
    df["modality"] = _norm_lower(df["modality"])
    df["firmware"] = _norm_upper(df["firmware"])
    df["time_of_day"] = _norm_lower(df["time_of_day"])

    df, dropped = _deduplicate_exact_or_raise(df, ["survey_id"], "surveys.csv")

    df["replicate"], _ = _parse_numeric(df["replicate"])
    df["scheduled_minutes"], _ = _parse_numeric(df["scheduled_minutes"])

    # Preserve raw active_minutes and flag anomalies instead of silently deleting/clipping.
    df["active_minutes_raw"] = df["active_minutes"].astype(str)
    active_parsed, _ = _parse_numeric(df["active_minutes"])
    flag_neg = active_parsed.notna() & (active_parsed < 0)
    flag_zero = active_parsed.notna() & (active_parsed == 0)
    flag_over = active_parsed.notna() & df["scheduled_minutes"].notna() & (
        active_parsed > df["scheduled_minutes"]
    )
    flag_missing = active_parsed.isna()

    df["flag_active_minutes_negative"] = flag_neg.astype(bool)
    df["flag_zero_effort_survey"] = flag_zero.astype(bool)
    df["flag_active_minutes_exceeds_scheduled"] = flag_over.astype(bool)
    df["flag_active_minutes_missing"] = flag_missing.astype(bool)
    # Impossible negative durations become NaN in cleaned numeric column; overrun stays flagged.
    df["active_minutes"] = active_parsed.mask(flag_neg, np.nan)
    df["effort_fraction"] = np.where(
        df["scheduled_minutes"].notna() & (df["scheduled_minutes"] > 0) & df["active_minutes"].notna(),
        df["active_minutes"] / df["scheduled_minutes"],
        np.nan,
    )
    # Explicit flag indicating whether a survey had positive active recording time.
    df["has_valid_positive_effort"] = df["active_minutes"].notna() & (df["active_minutes"] > 0)

    stats: dict[str, Any] = {
        "deduplicated_exact_rows": dropped,
        "invalid_waves": int((~df["wave"].isin(VALID_WAVES)).sum()),
        "invalid_modalities": int((~df["modality"].isin(VALID_MODALITIES)).sum()),
        "invalid_firmware": int((~df["firmware"].isin(VALID_FIRMWARE)).sum()),
        "invalid_time_of_day": int((~df["time_of_day"].isin(VALID_TIMES_OF_DAY)).sum()),
        "active_minutes_missing": int(flag_missing.sum()),
        "active_minutes_negative_set_na": int(flag_neg.sum()),
        "active_minutes_zero_effort": int(flag_zero.sum()),
        "active_minutes_exceeds_scheduled_flagged": int(flag_over.sum()),
    }
    for col in ("noise_index", "obstruction_index", "rain_index"):
        stats[col] = _clean_unit_interval_col(df, col)

    stats["output_rows"] = int(len(df))
    return df, stats


def clean_detector_outputs(
    df_raw: pd.DataFrame, surveys_clean: pd.DataFrame | None = None
) -> tuple[pd.DataFrame, dict[str, Any]]:
    df = df_raw.copy()
    df["survey_id"] = _norm_upper(df["survey_id"])
    df["species_id"] = _norm_upper(df["species_id"])

    df, dropped = _deduplicate_exact_or_raise(
        df, ["survey_id", "species_id"], "detector_outputs.csv"
    )

    # Normalize reported_detection while strictly keeping missing tokens as NaN.
    df["reported_detection_raw"] = df["reported_detection"].astype(str)
    rd_low = _norm_lower(df["reported_detection"])
    rd_num = pd.Series(pd.NA, index=df.index, dtype="Int64")
    rd_num.loc[rd_low.isin({"1", "true"})] = 1
    rd_num.loc[rd_low.isin({"0", "false"})] = 0
    unrecognized_rd = (~rd_low.isin(MISSING_TOKENS)) & (~rd_low.isin({"0", "1", "true", "false"}))
    df["reported_detection"] = rd_num
    df["flag_reported_detection_unrecognized"] = unrecognized_rd.astype(bool)

    # Parse model_score (including percentage strings) and flag out-of-range values.
    ms_stats = _clean_unit_interval_col(df, "model_score", allow_percent=True)

    # Parse event_count; preserve raw and set negative counts to NaN with flag.
    df["event_count_raw"] = df["event_count"].astype(str)
    ec_parsed, _ = _parse_numeric(df["event_count"])
    ec_neg = ec_parsed.notna() & (ec_parsed < 0)
    df["flag_event_count_negative"] = ec_neg.astype(bool)
    df["event_count"] = ec_parsed.mask(ec_neg, np.nan)

    # Flag logical inconsistencies between reported_detection and event_count.
    is_det_1 = (df["reported_detection"] == 1).fillna(False)
    is_det_0 = (df["reported_detection"] == 0).fillna(False)
    df["flag_detection_event_inconsistent"] = (
        (is_det_1 & (df["event_count"].isna() | ec_neg | (df["event_count"] == 0)))
        | (is_det_0 & (df["event_count"].notna() & (df["event_count"] > 0)))
    ).astype(bool)

    # Distinguish missing detector records from genuine non-detections.
    if surveys_clean is not None:
        effort_map = surveys_clean.set_index("survey_id")["flag_zero_effort_survey"]
        is_zero_effort = df["survey_id"].map(effort_map).fillna(False).astype(bool)
    else:
        is_zero_effort = pd.Series(False, index=df.index, dtype=bool)

    det_status = pd.Series("missing_active_survey", index=df.index, dtype="object")
    det_status.loc[df["reported_detection"] == 1] = "detected"
    det_status.loc[df["reported_detection"] == 0] = "non_detection"
    det_status.loc[df["reported_detection"].isna() & is_zero_effort] = "missing_zero_effort"
    df["detection_status"] = det_status

    # Helper boolean: only genuine observed 0/1 outcomes on non-missing detector records.
    df["is_observed_outcome"] = df["reported_detection"].notna().astype(bool)

    stats: dict[str, Any] = {
        "deduplicated_exact_rows": dropped,
        "unrecognized_reported_detection": int(unrecognized_rd.sum()),
        "detection_status_counts": {
            str(k): int(v) for k, v in df["detection_status"].value_counts().items()
        },
        "model_score": ms_stats,
        "event_count_negative_set_na": int(ec_neg.sum()),
        "event_count_missing_after_parse": int(ec_parsed.isna().sum()),
        "detection_event_inconsistent_flagged": int(
            df["flag_detection_event_inconsistent"].sum()
        ),
        "output_rows": int(len(df)),
    }
    return df, stats


def clean_reference_occupancy(df_raw: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    """Clean reference occupancy labels strictly in isolation from features."""
    df = df_raw.copy()
    df["site_id"] = _norm_upper(df["site_id"])
    df["species_id"] = _norm_upper(df["species_id"])
    df["wave"] = _norm_upper(df["wave"])
    occ_num, _ = _parse_numeric(df["occupied"])
    df["occupied"] = occ_num.astype("Int64")

    # Never infer CAL or BLIND status when no allocation source exists.
    df["allocation_split"] = "UNKNOWN"

    df, dropped = _deduplicate_exact_or_raise(
        df, ["site_id", "species_id", "wave"], "reference_occupancy.csv"
    )
    stats: dict[str, Any] = {
        "deduplicated_exact_rows": dropped,
        "unique_sites": int(df["site_id"].nunique()),
        "occupied_value_counts": {
            str(k): int(v) for k, v in df["occupied"].value_counts(dropna=False).items()
        },
        "allocation_status": "UNKNOWN (missing CAL/BLIND allocation source)",
        "output_rows": int(len(df)),
    }
    return df, stats


def clean_all_datasets(raw_bundle: RawDatasetBundle) -> CleanDatasetBundle:
    """Run cleaning across every available raw table in dependency order."""
    out = CleanDatasetBundle()
    audit: dict[str, Any] = {}

    if "sites.csv" in raw_bundle.tables:
        out.sites, audit["sites.csv"] = clean_sites(raw_bundle.tables["sites.csv"])

    if "species.csv" in raw_bundle.tables:
        out.species, audit["species.csv"] = clean_species(raw_bundle.tables["species.csv"])

    if "habitat_by_wave.csv" in raw_bundle.tables:
        out.habitat_by_wave, audit["habitat_by_wave.csv"] = clean_habitat(
            raw_bundle.tables["habitat_by_wave.csv"]
        )

    if "surveys.csv" in raw_bundle.tables:
        out.surveys, audit["surveys.csv"] = clean_surveys(raw_bundle.tables["surveys.csv"])

    if "detector_outputs.csv" in raw_bundle.tables:
        out.detector_outputs, audit["detector_outputs.csv"] = clean_detector_outputs(
            raw_bundle.tables["detector_outputs.csv"], surveys_clean=out.surveys
        )

    if "reference_occupancy.csv" in raw_bundle.tables:
        out.reference_occupancy_isolated, audit["reference_occupancy.csv"] = (
            clean_reference_occupancy(raw_bundle.tables["reference_occupancy.csv"])
        )

    out.audit_log = audit
    return out
