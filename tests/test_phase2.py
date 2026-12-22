"""Automated verification tests for Phase 2 occupancy modeling & ranking."""

from __future__ import annotations

import numpy as np
import pandas as pd
from scipy.optimize import check_grad

from backend.config import MODEL_READY_DIR, PROJECT_ROOT, REPORTS_DIR
from backend.modeling.occupancy_model import (
    _neg_loglik_and_grad,
    build_design_matrices,
)
from backend.occupancy_prep import FORBIDDEN_FEATURE_COLUMNS
from backend.ranking.audit_ranker import select_sites_knapsack

MODELING_DIR = PROJECT_ROOT / "data" / "modeling"


def test_analytical_gradient_matches_finite_difference() -> None:
    swh = pd.read_csv(MODEL_READY_DIR / "site_wave_habitat_table.csv")
    obs = pd.read_csv(MODEL_READY_DIR / "observation_table.csv")
    # Small deterministic slice for fast finite-difference check
    sites_sub = sorted(swh["site_id"].unique())[:10]
    swh_sub = swh.loc[swh["site_id"].isin(sites_sub)].copy()
    obs_sub = obs.loc[obs["site_id"].isin(sites_sub)].copy()

    dm = build_design_matrices(swh_sub, obs_sub)
    n_params = dm["X_psi"].shape[1] + dm["X_p"].shape[1]
    rng = np.random.default_rng(42)
    theta = rng.normal(0.0, 0.25, size=n_params)

    err = check_grad(
        lambda th: _neg_loglik_and_grad(
            th, dm["X_psi"], dm["X_p"], dm["y"], dm["obs_unit_idx"], dm["any_det_per_unit"], 1.0
        )[0],
        lambda th: _neg_loglik_and_grad(
            th, dm["X_psi"], dm["X_p"], dm["y"], dm["obs_unit_idx"], dm["any_det_per_unit"], 1.0
        )[1],
        theta,
    )
    assert err < 1e-3, f"Gradient check error too large: {err}"


def test_phase2_outputs_exist_and_no_leakage() -> None:
    expected = [
        MODELING_DIR / "unit_occupancy_estimates.csv",
        MODELING_DIR / "psi_coefficients.csv",
        MODELING_DIR / "p_coefficients.csv",
        MODELING_DIR / "wave_decomposition_summary.csv",
        MODELING_DIR / "site_species_trajectories_w0_w3.csv",
        MODELING_DIR / "site_verification_ranking.csv",
        MODELING_DIR / "region_verification_summary.csv",
        REPORTS_DIR / "phase2_modeling_report.md",
        REPORTS_DIR / "phase2_modeling_report.json",
    ]
    for path in expected:
        assert path.exists(), f"Missing Phase 2 output: {path}"

    for csv_path in expected[:7]:
        cols = set(pd.read_csv(csv_path, nrows=1).columns)
        assert not (cols & FORBIDDEN_FEATURE_COLUMNS), (
            f"Leakage detected in {csv_path}: {cols & FORBIDDEN_FEATURE_COLUMNS}"
        )


def test_psi_and_p_covariates_strictly_separated() -> None:
    psi_terms = set(pd.read_csv(MODELING_DIR / "psi_coefficients.csv")["term"])
    p_terms = set(pd.read_csv(MODELING_DIR / "p_coefficients.csv")["term"])

    survey_only = {"log_active_minutes", "effort_fraction", "noise_index", "obstruction_index", "rain_index"}
    habitat_only = {"elevation_m", "initial_canopy", "initial_isolation", "canopy_fraction", "fragmentation", "disturbance_index", "water_availability"}

    assert not (psi_terms & survey_only), f"Survey terms leaked into psi: {psi_terms & survey_only}"
    assert not (p_terms & habitat_only), f"Habitat terms leaked into p: {p_terms & habitat_only}"


def test_non_detection_with_zero_surveys_preserves_prior_psi() -> None:
    units = pd.read_csv(MODELING_DIR / "unit_occupancy_estimates.csv")
    zero_obs = units.loc[units["n_observed_surveys"] == 0]
    if len(zero_obs) > 0:
        diff = np.abs(zero_obs["psi_posterior"] - zero_obs["psi_prior"]).max()
        assert diff < 1e-5, f"Zero-observation unit should equal prior psi, max diff={diff}"
        assert (zero_obs["psi_posterior"] > 0.0).all()


def test_knapsack_budget_constraint_respected() -> None:
    ranking = pd.read_csv(MODELING_DIR / "site_verification_ranking.csv")
    selected = ranking.loc[ranking["selected_in_budget"] == True]  # noqa: E712
    assert int(selected["audit_cost"].sum()) <= 40

    res_small = select_sites_knapsack(ranking, budget=15)
    sel_small = res_small.loc[res_small["selected_in_budget"]]
    assert int(sel_small["audit_cost"].sum()) <= 15


if __name__ == "__main__":
    test_analytical_gradient_matches_finite_difference()
    test_phase2_outputs_exist_and_no_leakage()
    test_psi_and_p_covariates_strictly_separated()
    test_non_detection_with_zero_surveys_preserves_prior_psi()
    test_knapsack_budget_constraint_respected()
    print("All 5 Phase 2 verification checks passed.")
