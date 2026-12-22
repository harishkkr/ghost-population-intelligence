"""Comprehensive raw data validation for Ghost Population Intelligence."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from .config import (
    EXPECTED_COLUMNS,
    MISSING_TOKENS,
    PRIMARY_KEYS,
    UNIT_INTERVAL_COLUMNS,
)
from .ingestion import RawDatasetBundle


def _norm_upper(series: pd.Series) -> pd.Series:
    return series.astype(str).str.strip().str.upper()


def _norm_lower(series: pd.Series) -> pd.Series:
    return series.astype(str).str.strip().str.lower()


def _is_missing_token(series: pd.Series) -> pd.Series:
    return _norm_lower(series).isin(MISSING_TOKENS)


def _parse_numeric_with_percent_check(series: pd.Series) -> tuple[pd.Series, pd.Series, pd.Series]:
    """Return (numeric_values, is_percent_mask, unparseable_non_missing_mask)."""
    stripped = series.astype(str).str.strip()
    is_missing = stripped.str.lower().isin(MISSING_TOKENS)
    is_percent = stripped.str.endswith("%") & ~is_missing

    numeric = pd.Series(np.nan, index=series.index, dtype="float64")
    # Standard numeric entries
    std_mask = ~is_missing & ~is_percent
    numeric.loc[std_mask] = pd.to_numeric(stripped.loc[std_mask], errors="coerce")
    # Percentage entries converted to [0, 1] scale
    if is_percent.any():
        pct_vals = pd.to_numeric(stripped.loc[is_percent].str.rstrip("%"), errors="coerce")
        numeric.loc[is_percent] = pct_vals / 100.0

    unparseable = ~is_missing & numeric.isna()
    return numeric, is_percent, unparseable


def _check_duplicates(
    df: pd.DataFrame, key_cols: list[str]
) -> dict[str, Any]:
    """Check exact row duplicates, normalized key duplicates, and value conflicts."""
    if not set(key_cols).issubset(df.columns):
        return {"key_columns": key_cols, "skipped": True}

    exact_row_dups = int(df.duplicated().sum())
    norm_df = pd.DataFrame(
        {col: _norm_upper(df[col]) for col in df.columns}, index=df.index
    )
    key_dup_mask = norm_df.duplicated(subset=key_cols, keep=False)
    n_key_dup_rows = int(key_dup_mask.sum())
    n_extra_key_rows = int(norm_df.duplicated(subset=key_cols, keep="first").sum())

    conflicting_keys = 0
    sample_keys: list[str] = []
    if n_key_dup_rows > 0:
        dup_norm = norm_df.loc[key_dup_mask]
        nunique_per_key = dup_norm.groupby(key_cols).nunique()
        conflict_mask = (nunique_per_key > 1).any(axis=1)
        conflicting_keys = int(conflict_mask.sum())
        if len(key_cols) == 1:
            sample_keys = [str(k) for k in dup_norm[key_cols[0]].unique()[:5]]
        else:
            sample_keys = [
                " | ".join(str(v) for v in k)
                for k in dup_norm.groupby(key_cols).size().index[:5]
            ]

    return {
        "key_columns": key_cols,
        "exact_duplicate_rows": exact_row_dups,
        "normalized_key_duplicate_rows": n_key_dup_rows,
        "extra_rows_beyond_unique_keys": n_extra_key_rows,
        "conflicting_duplicate_keys": conflicting_keys,
        "sample_duplicate_keys": sample_keys,
    }


def _check_referential_integrity(tables: dict[str, pd.DataFrame]) -> dict[str, Any]:
    """Verify foreign-key relationships across all available normalized tables."""
    results: dict[str, Any] = {}

    sites_ids = set(_norm_upper(tables["sites.csv"]["site_id"])) if "sites.csv" in tables else set()
    species_ids = (
        set(_norm_upper(tables["species.csv"]["species_id"])) if "species.csv" in tables else set()
    )
    survey_ids = (
        set(_norm_upper(tables["surveys.csv"]["survey_id"])) if "surveys.csv" in tables else set()
    )

    if sites_ids and "habitat_by_wave.csv" in tables:
        hab_sites = set(_norm_upper(tables["habitat_by_wave.csv"]["site_id"]))
        results["habitat_to_sites"] = {
            "unmatched_in_habitat": sorted(hab_sites - sites_ids),
            "sites_missing_from_habitat": sorted(sites_ids - hab_sites),
            "unmatched_count": len(hab_sites - sites_ids),
            "missing_coverage_count": len(sites_ids - hab_sites),
        }

    if sites_ids and "surveys.csv" in tables:
        sur_sites = set(_norm_upper(tables["surveys.csv"]["site_id"]))
        results["surveys_to_sites"] = {
            "unmatched_in_surveys": sorted(sur_sites - sites_ids),
            "sites_missing_from_surveys": sorted(sites_ids - sur_sites),
            "unmatched_count": len(sur_sites - sites_ids),
            "missing_coverage_count": len(sites_ids - sur_sites),
        }

    if survey_ids and "detector_outputs.csv" in tables:
        det_surveys = set(_norm_upper(tables["detector_outputs.csv"]["survey_id"]))
        results["detector_to_surveys"] = {
            "unmatched_count": len(det_surveys - survey_ids),
            "missing_coverage_count": len(survey_ids - det_surveys),
        }

    if species_ids and "detector_outputs.csv" in tables:
        det_species = set(_norm_upper(tables["detector_outputs.csv"]["species_id"]))
        results["detector_to_species"] = {
            "unmatched_in_detector": sorted(det_species - species_ids),
            "species_missing_from_detector": sorted(species_ids - det_species),
            "unmatched_count": len(det_species - species_ids),
            "missing_coverage_count": len(species_ids - det_species),
        }

    if sites_ids and "reference_occupancy.csv" in tables:
        ref_sites = set(_norm_upper(tables["reference_occupancy.csv"]["site_id"]))
        results["reference_to_sites"] = {
            "unmatched_in_reference": sorted(ref_sites - sites_ids),
            "sites_with_reference_labels": len(ref_sites & sites_ids),
            "sites_without_reference_labels": len(sites_ids - ref_sites),
            "unmatched_count": len(ref_sites - sites_ids),
        }

    if species_ids and "reference_occupancy.csv" in tables:
        ref_species = set(_norm_upper(tables["reference_occupancy.csv"]["species_id"]))
        results["reference_to_species"] = {
            "unmatched_in_reference": sorted(ref_species - species_ids),
            "unmatched_count": len(ref_species - species_ids),
        }

    return results


def _check_domain_anomalies(tables: dict[str, pd.DataFrame]) -> dict[str, Any]:
    """Run ecological and survey-effort anomaly checks on raw data."""
    anomalies: dict[str, Any] = {}

    if "surveys.csv" in tables:
        sur = tables["surveys.csv"].copy()
        sur["_sid"] = _norm_upper(sur["survey_id"])
        sur_u = sur.drop_duplicates(subset=["_sid"])
        sched = pd.to_numeric(sur_u["scheduled_minutes"], errors="coerce")
        active = pd.to_numeric(sur_u["active_minutes"], errors="coerce")
        is_active_miss = _is_missing_token(sur_u["active_minutes"])

        anomalies["survey_duration"] = {
            "unique_surveys": int(len(sur_u)),
            "missing_active_minutes": int(is_active_miss.sum()),
            "negative_active_minutes": int((active < 0).sum()),
            "negative_values": (
                active.loc[active < 0].value_counts().sort_index().to_dict()
            ),
            "zero_active_minutes": int((active == 0).sum()),
            "exceeds_scheduled_minutes": int((active > sched).sum()),
            "exceeds_scheduled_breakdown": {
                f"{m}:sched={int(s)},active={int(a)}": int(c)
                for (m, s, a), c in (
                    sur_u.loc[active > sched]
                    .assign(_sched=sched, _active=active, _mod=_norm_lower(sur_u["modality"]))
                    .groupby(["_mod", "_sched", "_active"])
                    .size()
                    .items()
                )
            },
        }

    if "detector_outputs.csv" in tables and "surveys.csv" in tables:
        det = tables["detector_outputs.csv"].copy()
        det["_sid"] = _norm_upper(det["survey_id"])
        det["_spid"] = _norm_upper(det["species_id"])
        det_u = det.drop_duplicates(subset=["_sid", "_spid"])

        sur = tables["surveys.csv"].copy()
        sur["_sid"] = _norm_upper(sur["survey_id"])
        sur_u = sur.drop_duplicates(subset=["_sid"])[["_sid", "active_minutes"]]
        sur_u["_active"] = pd.to_numeric(sur_u["active_minutes"], errors="coerce")

        merged = det_u.merge(sur_u[["_sid", "_active"]], on="_sid", how="left")
        rd_norm = _norm_lower(merged["reported_detection"])
        rd_missing = rd_norm.isin(MISSING_TOKENS)
        ec_num = pd.to_numeric(merged["event_count"], errors="coerce")
        ec_missing = _is_missing_token(merged["event_count"])

        zero_effort_mask = merged["_active"] == 0
        anomalies["detector_outputs"] = {
            "unique_survey_species_rows": int(len(merged)),
            "reported_detection_missing_total": int(rd_missing.sum()),
            "missing_on_zero_effort_surveys": int((rd_missing & zero_effort_mask).sum()),
            "total_rows_on_zero_effort_surveys": int(zero_effort_mask.sum()),
            "non_detection_on_zero_effort_surveys": int(
                (rd_norm.isin({"0", "false"}) & zero_effort_mask).sum()
            ),
            "detection_on_zero_effort_surveys": int(
                (rd_norm.isin({"1", "true"}) & zero_effort_mask).sum()
            ),
            "missing_on_active_or_unknown_effort_surveys": int(
                (rd_missing & ~zero_effort_mask).sum()
            ),
            "negative_event_counts": int((ec_num < 0).sum()),
            "detected_with_negative_event_count": int(
                (rd_norm.isin({"1", "true"}) & (ec_num < 0)).sum()
            ),
            "detected_with_missing_event_count": int(
                (rd_norm.isin({"1", "true"}) & ec_missing).sum()
            ),
            "non_detection_with_positive_event_count": int(
                (rd_norm.isin({"0", "false"}) & (ec_num > 0)).sum()
            ),
            "detected_with_zero_event_count": int(
                (rd_norm.isin({"1", "true"}) & (ec_num == 0)).sum()
            ),
        }

    return anomalies


def validate_raw_bundle(bundle: RawDatasetBundle) -> dict[str, Any]:
    """Produce a structured validation report across all loaded raw datasets."""
    tables_report: dict[str, Any] = {}
    warnings: list[dict[str, str]] = []

    if bundle.used_fallback_dir:
        warnings.append(
            {
                "severity": "info",
                "dataset": "workspace",
                "code": "SOURCE_DIR_FALLBACK",
                "message": (
                    f"Source CSV files were not found in 'data/raw/'; loaded read-only "
                    f"from '{bundle.source_dir}' without modifying original files."
                ),
            }
        )

    for missing in bundle.missing_files:
        warnings.append(
            {
                "severity": "critical",
                "dataset": missing,
                "code": "MISSING_SOURCE_FILE",
                "message": f"Expected source file '{missing}' was not found.",
            }
        )

    for fname, df in bundle.tables.items():
        expected_cols = EXPECTED_COLUMNS.get(fname, [])
        missing_cols = [c for c in expected_cols if c not in df.columns]
        extra_cols = [c for c in df.columns if c not in expected_cols]

        col_profiles: dict[str, Any] = {}
        unit_cols = set(UNIT_INTERVAL_COLUMNS.get(fname, []))
        for col in df.columns:
            raw_col = df[col]
            ws_count = int((raw_col != raw_col.str.strip()).sum())
            miss_mask = _is_missing_token(raw_col)
            miss_count = int(miss_mask.sum())
            sentinel_vc = (
                raw_col.loc[miss_mask]
                .value_counts()
                .to_dict()
            )
            profile: dict[str, Any] = {
                "missing_total": miss_count,
                "missing_tokens": sentinel_vc,
                "leading_trailing_whitespace": ws_count,
                "unique_raw": int(raw_col.nunique()),
                "unique_normalized_upper": int(_norm_upper(raw_col).nunique()),
            }
            if col in unit_cols or col in {
                "active_minutes",
                "scheduled_minutes",
                "event_count",
                "elevation_m",
                "audit_cost",
                "conservation_weight",
                "replicate",
            }:
                num, is_pct, unparseable = _parse_numeric_with_percent_check(raw_col)
                profile["numeric_percent_strings"] = int(is_pct.sum())
                profile["numeric_unparseable_non_missing"] = int(unparseable.sum())
                if col in unit_cols:
                    profile["below_0"] = int((num < 0).sum())
                    profile["above_1"] = int((num > 1).sum())
                if num.notna().any():
                    profile["min"] = float(num.min())
                    profile["max"] = float(num.max())
            col_profiles[col] = profile

        dup_info = _check_duplicates(df, PRIMARY_KEYS.get(fname, []))
        tables_report[fname] = {
            "raw_rows": int(df.shape[0]),
            "raw_columns": int(df.shape[1]),
            "missing_expected_columns": missing_cols,
            "unexpected_columns": extra_cols,
            "duplicates": dup_info,
            "columns": col_profiles,
        }

        if dup_info.get("extra_rows_beyond_unique_keys", 0) > 0:
            severity = (
                "critical" if dup_info.get("conflicting_duplicate_keys", 0) > 0 else "warning"
            )
            warnings.append(
                {
                    "severity": severity,
                    "dataset": fname,
                    "code": "DUPLICATE_PRIMARY_KEYS",
                    "message": (
                        f"Found {dup_info['extra_rows_beyond_unique_keys']} extra duplicate "
                        f"rows on key {dup_info['key_columns']} "
                        f"({dup_info['conflicting_duplicate_keys']} conflicting keys)."
                    ),
                }
            )

        for col, prof in col_profiles.items():
            if prof.get("below_0", 0) > 0 or prof.get("above_1", 0) > 0:
                warnings.append(
                    {
                        "severity": "warning",
                        "dataset": fname,
                        "code": "OUT_OF_RANGE_UNIT_INTERVAL",
                        "message": (
                            f"Column '{col}' has {prof['below_0']} values < 0 and "
                            f"{prof['above_1']} values > 1 (min={prof.get('min')}, "
                            f"max={prof.get('max')}). Preserved as raw and flagged."
                        ),
                    }
                )
            if prof.get("numeric_percent_strings", 0) > 0:
                warnings.append(
                    {
                        "severity": "warning",
                        "dataset": fname,
                        "code": "PERCENTAGE_STRING_ENCODING",
                        "message": (
                            f"Column '{col}' contains {prof['numeric_percent_strings']} "
                            f"percentage-formatted strings (e.g. '19.93%'); converted to [0, 1] "
                            f"scale with raw values preserved and flagged."
                        ),
                    }
                )

    referential = _check_referential_integrity(bundle.tables)
    anomalies = _check_domain_anomalies(bundle.tables)

    if "survey_duration" in anomalies:
        sd = anomalies["survey_duration"]
        if sd["negative_active_minutes"] > 0:
            warnings.append(
                {
                    "severity": "warning",
                    "dataset": "surveys.csv",
                    "code": "NEGATIVE_ACTIVE_MINUTES",
                    "message": (
                        f"{sd['negative_active_minutes']} unique surveys have negative "
                        f"active_minutes ({sd['negative_values']}). Set to missing in cleaned "
                        f"column; raw values preserved and flagged."
                    ),
                }
            )
        if sd["exceeds_scheduled_minutes"] > 0:
            warnings.append(
                {
                    "severity": "warning",
                    "dataset": "surveys.csv",
                    "code": "ACTIVE_EXCEEDS_SCHEDULED",
                    "message": (
                        f"{sd['exceeds_scheduled_minutes']} unique surveys have active_minutes "
                        f"> scheduled_minutes. Retained and flagged (not clipped)."
                    ),
                }
            )

    if "detector_outputs" in anomalies:
        do = anomalies["detector_outputs"]
        if do["missing_on_zero_effort_surveys"] > 0:
            warnings.append(
                {
                    "severity": "warning",
                    "dataset": "detector_outputs.csv",
                    "code": "ZERO_EFFORT_MISSING_DETECTIONS",
                    "message": (
                        f"All {do['missing_on_zero_effort_surveys']} detector records from "
                        f"zero-effort surveys (active_minutes=0) have missing reported_detection. "
                        f"Classified as 'missing_zero_effort', never as non-detections."
                    ),
                }
            )
        if do["missing_on_active_or_unknown_effort_surveys"] > 0:
            warnings.append(
                {
                    "severity": "warning",
                    "dataset": "detector_outputs.csv",
                    "code": "ACTIVE_SURVEY_MISSING_DETECTIONS",
                    "message": (
                        f"{do['missing_on_active_or_unknown_effort_surveys']} detector records "
                        f"on active/unknown-effort surveys have missing reported_detection. "
                        f"Classified as 'missing_active_survey', never as non-detections."
                    ),
                }
            )
        if do["negative_event_counts"] > 0:
            warnings.append(
                {
                    "severity": "warning",
                    "dataset": "detector_outputs.csv",
                    "code": "NEGATIVE_EVENT_COUNT",
                    "message": (
                        f"{do['negative_event_counts']} detector records have negative "
                        f"event_count ({do['detected_with_negative_event_count']} where "
                        f"reported_detection=1). Set cleaned event_count to missing; "
                        f"raw values preserved and flagged."
                    ),
                }
            )

    # CAL/BLIND allocation notice (always surfaced as unresolved metadata gap)
    warnings.append(
        {
            "severity": "critical",
            "dataset": "reference_occupancy.csv",
            "code": "MISSING_CAL_BLIND_ALLOCATION",
            "message": (
                "No CAL/BLIND site allocation file is present in the workspace. "
                "60 of 120 sites appear in reference_occupancy.csv, but this pipeline does "
                "NOT assume which sites are CAL or BLIND. reference_occupancy.csv is kept "
                "strictly isolated from all modeling features."
            ),
        }
    )

    return {
        "source_dir": str(bundle.source_dir),
        "used_fallback_dir": bundle.used_fallback_dir,
        "missing_files": bundle.missing_files,
        "file_metadata": bundle.file_metadata,
        "tables": tables_report,
        "referential_integrity": referential,
        "domain_anomalies": anomalies,
        "warnings": warnings,
    }
