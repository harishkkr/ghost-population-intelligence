"""FastAPI backend exposing real Phase 1 & Phase 2 outputs.

Strictly label-free: reference_occupancy_isolated.csv is never loaded or served.
Run with:
    uvicorn backend.api.app:app --reload --port 8000
"""

from __future__ import annotations

import json
import os
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

import pandas as pd
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from backend.auth import (
    is_supabase_backend_configured,
    optional_or_enforced_user,
    require_authenticated_user,
)
from backend.config import CLEANED_DATA_DIR, MODEL_READY_DIR, PROJECT_ROOT, REPORTS_DIR
from backend.monitoring.router import router as monitoring_router
from backend.ranking.audit_ranker import (
    select_sites_knapsack,
    summarize_regions_for_verification,
)

MODELING_DIR = PROJECT_ROOT / "data" / "modeling"

app = FastAPI(
    title="Ghost Population Intelligence API",
    version="0.2.0",
    description=(
        "Biodiversity intelligence API separating ecological occupancy (psi), "
        "detection probability (p), detection bias, and epistemic uncertainty."
    ),
)

_extra_origins = [
    o.strip() for o in os.environ.get("GPI_CORS_ORIGINS", "").split(",") if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://localhost:5173",
        "http://127.0.0.1:5173",
        "https://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        *_extra_origins,
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(monitoring_router)


@lru_cache(maxsize=1)
def _load_artifacts() -> dict[str, Any]:
    """Load real Phase 1 & Phase 2 CSV/JSON artifacts once into memory."""
    required = {
        "sites": CLEANED_DATA_DIR / "sites_clean.csv",
        "species": CLEANED_DATA_DIR / "species_clean.csv",
        "units": MODELING_DIR / "unit_occupancy_estimates.csv",
        "psi_coef": MODELING_DIR / "psi_coefficients.csv",
        "p_coef": MODELING_DIR / "p_coefficients.csv",
        "wave_summary": MODELING_DIR / "wave_decomposition_summary.csv",
        "trajectories": MODELING_DIR / "site_species_trajectories_w0_w3.csv",
        "site_ranking": MODELING_DIR / "site_verification_ranking.csv",
        "observations": MODEL_READY_DIR / "observation_table.csv",
        "dq_report": REPORTS_DIR / "data_quality_report.json",
        "p2_report": REPORTS_DIR / "phase2_modeling_report.json",
    }
    missing = [str(p) for p in required.values() if not p.exists()]
    if missing:
        raise RuntimeError(
            f"Missing required Phase 1/2 artifacts. Run pipelines first: {missing}"
        )

    sites_df = pd.read_csv(required["sites"])[
        ["site_id", "region", "elevation_m", "initial_canopy", "initial_isolation", "audit_cost"]
    ]
    species_df = pd.read_csv(required["species"])[
        ["species_id", "guild", "audio_suitability", "camera_suitability", "conservation_weight"]
    ]

    # Real W3 camera vs audio detection counts per (site_id, species_id)
    obs_w3 = pd.read_csv(
        required["observations"],
        usecols=["site_id", "species_id", "wave", "modality", "reported_detection"],
    )
    obs_w3 = obs_w3.loc[(obs_w3["wave"] == "W3") & (obs_w3["reported_detection"] == 1)].copy()
    mod_pivot = (
        obs_w3.groupby(["site_id", "species_id", "modality"])
        .size()
        .unstack(fill_value=0)
        .reset_index()
    )
    if "camera" not in mod_pivot.columns:
        mod_pivot["camera"] = 0
    if "audio" not in mod_pivot.columns:
        mod_pivot["audio"] = 0
    mod_pivot = mod_pivot.rename(
        columns={"camera": "seen_count_w3", "audio": "heard_count_w3"}
    )[["site_id", "species_id", "seen_count_w3", "heard_count_w3"]]

    trajectories_df = pd.read_csv(required["trajectories"]).merge(
        mod_pivot, on=["site_id", "species_id"], how="left"
    )
    trajectories_df["seen_count_w3"] = trajectories_df["seen_count_w3"].fillna(0).astype(int)
    trajectories_df["heard_count_w3"] = trajectories_df["heard_count_w3"].fillna(0).astype(int)
    trajectories_df["seen_w3"] = trajectories_df["seen_count_w3"] > 0
    trajectories_df["heard_w3"] = trajectories_df["heard_count_w3"] > 0

    # Per-site W3 seen/heard/ghost species lists for the 3D forest scene
    site_mod_lists = (
        trajectories_df.groupby("site_id")
        .apply(
            lambda g: pd.Series(
                {
                    "seen_species_w3": g.loc[g["seen_w3"], "species_id"].tolist(),
                    "heard_species_w3": g.loc[g["heard_w3"], "species_id"].tolist(),
                    "ghost_species_w3": g.loc[
                        g["ecological_status"] == "ghost_candidate_low_detectability",
                        "species_id",
                    ].tolist(),
                }
            ),
            include_groups=False,
        )
        .reset_index()
    )

    site_ranking = (
        pd.read_csv(required["site_ranking"])
        .merge(
            sites_df[["site_id", "elevation_m", "initial_canopy", "initial_isolation"]],
            on="site_id",
            how="left",
        )
        .merge(site_mod_lists, on="site_id", how="left")
    )

    return {
        "sites": sites_df,
        "species": species_df,
        "units": pd.read_csv(required["units"]),
        "psi_coef": pd.read_csv(required["psi_coef"]),
        "p_coef": pd.read_csv(required["p_coef"]),
        "wave_summary": pd.read_csv(required["wave_summary"]),
        "trajectories": trajectories_df,
        "site_ranking": site_ranking,
        "dq_report": json.loads(required["dq_report"].read_text(encoding="utf-8")),
        "p2_report": json.loads(required["p2_report"].read_text(encoding="utf-8")),
    }


@app.get("/api/health")
def health() -> dict[str, Any]:
    data = _load_artifacts()
    return {
        "status": "ok",
        "label_isolation": "STRICTLY_LABEL_FREE",
        "sites_count": int(len(data["sites"])),
        "species_count": int(len(data["species"])),
        "unit_estimates_count": int(len(data["units"])),
        "auth_configured": is_supabase_backend_configured(),
    }


@app.get("/api/auth/status")
def auth_status() -> dict[str, Any]:
    return {
        "supabase_configured": is_supabase_backend_configured(),
        "auth_required": is_supabase_backend_configured(),
    }


@app.get("/api/auth/me")
def auth_me(user: dict[str, Any] = Depends(require_authenticated_user)) -> dict[str, Any]:
    return {"authenticated": True, "user": user}


def _enrich_warning(w: dict[str, Any]) -> dict[str, Any]:
    """Attach structured source_file, affected_column, record_count, category, and explanation."""
    code = str(w.get("code", ""))
    dataset = str(w.get("dataset", ""))
    msg = str(w.get("message", ""))

    col_match = re.search(r"Column '([^']+)'", msg)
    key_match = re.search(r"on key (\[[^\]]+\])", msg)
    affected_column = (
        col_match.group(1)
        if col_match
        else (
            key_match.group(1)
            if key_match
            else (
                "active_minutes"
                if "active_minutes" in msg
                else (
                    "reported_detection"
                    if "reported_detection" in msg
                    else ("event_count" if "event_count" in msg else "—")
                )
            )
        )
    )

    count_match = re.search(r"(\d+)\s+(?:extra duplicate|unique surveys|detector records|percentage-formatted)", msg)
    if count_match:
        record_count: int | None = int(count_match.group(1))
    else:
        lt_gt = re.findall(r"(\d+)\s+values\s+[<>]", msg)
        record_count = sum(int(x) for x in lt_gt) if lt_gt else None

    is_config = code in {"SOURCE_DIR_FALLBACK", "MISSING_CAL_BLIND_ALLOCATION"}
    category = "configuration_notice" if is_config else "scientific_anomaly"

    explanations = {
        "SOURCE_DIR_FALLBACK": "Source CSVs are read-only from the workspace datasets/ fallback directory; set GPI_RAW_DATA_DIR or populate data/raw/ to override.",
        "DUPLICATE_PRIMARY_KEYS": "Exact duplicate rows (0 conflicting keys). Preserved in raw CSVs and deduplicated in cleaned tables.",
        "OUT_OF_RANGE_UNIT_INTERVAL": "Values outside [0, 1] are preserved in raw CSVs and flagged in cleaned tables so modeling accounts for sensor/entry anomalies.",
        "PERCENTAGE_STRING_ENCODING": "Percentage strings (e.g. '19.93%') were normalized to [0, 1] in cleaned outputs while preserving raw strings.",
        "NEGATIVE_ACTIVE_MINUTES": "Impossible negative survey durations were set to NaN in cleaned outputs; raw values remain untouched.",
        "ACTIVE_EXCEEDS_SCHEDULED": "Surveys where active_minutes > scheduled_minutes are retained and flagged for field audit.",
        "ZERO_EFFORT_MISSING_DETECTIONS": "Missing detector outputs during zero-effort surveys (active_minutes=0) are classified as missing_zero_effort, never as species absence.",
        "ACTIVE_SURVEY_MISSING_DETECTIONS": "Missing detector outputs during active surveys are classified as missing_active_survey, never as non-detections.",
        "NEGATIVE_EVENT_COUNT": "Negative event counts were set to NaN in cleaned outputs; raw values are preserved and flagged.",
        "MISSING_CAL_BLIND_ALLOCATION": "No CAL/BLIND split file exists; reference_occupancy_isolated.csv remains strictly isolated from modeling features.",
    }

    return {
        **w,
        "source_file": dataset if dataset.endswith(".csv") else "workspace",
        "affected_column": affected_column,
        "record_count": record_count,
        "category": category,
        "explanation": explanations.get(code, msg),
    }


@app.get("/api/overview")
def overview() -> dict[str, Any]:
    data = _load_artifacts()
    p2 = data["p2_report"]
    dq = data["dq_report"]
    raw_warnings = dq["validation"]["warnings"]
    enriched_warnings = [_enrich_warning(w) for w in raw_warnings]
    return {
        "scientific_notice": (
            "Non-detections are never interpreted as confirmed species absence or "
            "extinction. Missing zero-effort records are separated from non-detections."
        ),
        "fit_summary": p2["fit_summary"],
        "wave_summary": data["wave_summary"].to_dict(orient="records"),
        "status_breakdown": p2["w0_to_w3_ecological_status_counts"],
        "species": data["species"].to_dict(orient="records"),
        "warnings": enriched_warnings,
        "warning_summary": {
            "total": len(enriched_warnings),
            "scientific_anomalies": sum(1 for w in enriched_warnings if w["category"] == "scientific_anomaly"),
            "configuration_notices": sum(1 for w in enriched_warnings if w["category"] == "configuration_notice"),
            "critical": sum(1 for w in enriched_warnings if w.get("severity") == "critical"),
            "warning": sum(1 for w in enriched_warnings if w.get("severity") == "warning"),
            "info": sum(1 for w in enriched_warnings if w.get("severity") == "info"),
        },
    }


@app.get("/api/coefficients")
def coefficients(
    _user: dict[str, Any] | None = Depends(optional_or_enforced_user),
) -> dict[str, Any]:
    data = _load_artifacts()
    return {
        "psi_coefficients": data["psi_coef"].to_dict(orient="records"),
        "p_coefficients": data["p_coef"].to_dict(orient="records"),
    }


@app.get("/api/sites")
def list_sites(
    region: str | None = Query(default=None),
    _user: dict[str, Any] | None = Depends(optional_or_enforced_user),
) -> dict[str, Any]:
    data = _load_artifacts()
    df = data["site_ranking"].copy()
    if region and region.upper() != "ALL":
        df = df.loc[df["region"] == region.upper()]
    return {
        "count": int(len(df)),
        "sites": df.to_dict(orient="records"),
    }


@app.get("/api/sites/{site_id}")
def site_detail(
    site_id: str,
    _user: dict[str, Any] | None = Depends(optional_or_enforced_user),
) -> dict[str, Any]:
    data = _load_artifacts()
    sid = site_id.strip().upper()
    site_row = data["site_ranking"].loc[data["site_ranking"]["site_id"] == sid]
    if site_row.empty:
        raise HTTPException(status_code=404, detail=f"Site '{sid}' not found.")

    site_units = data["units"].loc[data["units"]["site_id"] == sid].sort_values(["species_id", "wave"])
    site_traj = data["trajectories"].loc[data["trajectories"]["site_id"] == sid].sort_values("species_id")

    return {
        "site": site_row.iloc[0].to_dict(),
        "trajectories_w0_w3": site_traj.to_dict(orient="records"),
        "wave_units": site_units.to_dict(orient="records"),
    }


@app.get("/api/ranking")
def dynamic_ranking(
    budget: int = Query(default=40, ge=0, le=500),
    region: str = Query(default="ALL"),
    _user: dict[str, Any] | None = Depends(optional_or_enforced_user),
) -> dict[str, Any]:
    """Dynamically solve exact 0-1 knapsack site selection for any budget."""
    data = _load_artifacts()
    df = data["site_ranking"].copy()
    reg_upper = region.strip().upper()
    if reg_upper != "ALL":
        df = df.loc[df["region"] == reg_upper].reset_index(drop=True)
        if df.empty:
            raise HTTPException(status_code=404, detail=f"No sites found in region '{reg_upper}'.")

    ranked = select_sites_knapsack(df, budget=budget)
    selected = ranked.loc[ranked["selected_in_budget"]]
    reg_summary = summarize_regions_for_verification(ranked)

    return {
        "budget": budget,
        "region_filter": reg_upper,
        "max_possible_cost": int(ranked["audit_cost"].sum()),
        "selected_sites_count": int(len(selected)),
        "selected_total_cost": int(selected["audit_cost"].sum()),
        "selected_total_value": round(float(selected["total_verification_value"].sum()), 4),
        "selected_ghost_candidates": int(selected["ghost_candidate_species_count"].sum()),
        "selected_possible_losses": int(selected["possible_loss_species_count"].sum()),
        "region_summary": reg_summary.to_dict(orient="records"),
        "sites": ranked.to_dict(orient="records"),
    }


@app.get("/api/trajectories")
def trajectories(
    region: str = Query(default="ALL"),
    status: str = Query(default="ALL"),
    species_id: str = Query(default="ALL"),
    limit: int = Query(default=150, ge=1, le=1200),
    _user: dict[str, Any] | None = Depends(optional_or_enforced_user),
) -> dict[str, Any]:
    data = _load_artifacts()
    df = data["trajectories"].copy()
    if region.upper() != "ALL":
        df = df.loc[df["region"] == region.upper()]
    if status != "ALL":
        df = df.loc[df["ecological_status"] == status]
    if species_id.upper() != "ALL":
        df = df.loc[df["species_id"] == species_id.upper()]

    df = df.sort_values(
        ["ghost_population_score", "posterior_uncertainty_w3"], ascending=[False, False]
    )
    return {
        "total_matching": int(len(df)),
        "items": df.head(limit).to_dict(orient="records"),
    }
