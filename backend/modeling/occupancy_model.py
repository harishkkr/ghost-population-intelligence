"""Hierarchical-style Marginal Maximum Likelihood occupancy-detection model.

Estimates:
- Ecological occupancy probability: psi_{i, s, t}
- Survey-level detection probability: p_{i, s, t, j}
- Posterior occupancy given observed detection history: psi_post_{i, s, t}
- Parameter and posterior uncertainty via Hessian Laplace approximation

Strictly label-free: never accesses reference_occupancy.csv.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np
import pandas as pd
from scipy.optimize import minimize
from scipy.special import expit

from backend.occupancy_prep import assert_no_label_leakage

PSI_NUMERIC_COLS: tuple[str, ...] = (
    "elevation_m",
    "initial_canopy",
    "initial_isolation",
    "canopy_fraction",
    "fragmentation",
    "disturbance_index",
    "water_availability",
)

P_NUMERIC_COLS: tuple[str, ...] = (
    "log_active_minutes",
    "effort_fraction",
    "noise_index",
    "obstruction_index",
    "rain_index",
    "modality_suitability",
)


@dataclass
class OccupancyModelResult:
    """Fitted occupancy-detection parameters, unit estimates, and diagnostics."""

    unit_estimates: pd.DataFrame
    survey_detection_estimates: pd.DataFrame
    psi_coefficients: pd.DataFrame
    p_coefficients: pd.DataFrame
    fit_summary: dict[str, Any]


def _standardize_with_missing_indicators(
    df: pd.DataFrame, cols: tuple[str, ...]
) -> tuple[np.ndarray, list[str], dict[str, tuple[float, float]]]:
    """Standardize numeric columns; replace NaN with 0 (mean) + missingness flag."""
    arrays: list[np.ndarray] = []
    names: list[str] = []
    stats: dict[str, tuple[float, float]] = {}

    for col in cols:
        vals = pd.to_numeric(df[col], errors="coerce").to_numpy(dtype=np.float64)
        valid = np.isfinite(vals)
        mean = float(vals[valid].mean()) if valid.any() else 0.0
        std = float(vals[valid].std()) if valid.any() else 1.0
        if std < 1e-8:
            std = 1.0
        z = np.where(valid, (vals - mean) / std, 0.0)
        arrays.append(z)
        names.append(col)
        stats[col] = (mean, std)

        # Preserve missingness signal without fabricating values
        if (~valid).any():
            arrays.append((~valid).astype(np.float64))
            names.append(f"{col}_is_missing")

    return np.column_stack(arrays), names, stats


def _one_hot(series: pd.Series, prefix: str, drop_first: bool = True) -> tuple[np.ndarray, list[str]]:
    dummies = pd.get_dummies(series.astype(str), prefix=prefix, drop_first=drop_first, dtype=np.float64)
    return dummies.to_numpy(dtype=np.float64), list(dummies.columns)


def build_design_matrices(
    site_wave_habitat: pd.DataFrame,
    observation_table: pd.DataFrame,
) -> dict[str, Any]:
    """Construct separated psi (unit-level) and p (observed-survey-level) matrices."""
    assert_no_label_leakage(site_wave_habitat, "site_wave_habitat_table")
    assert_no_label_leakage(observation_table, "observation_table")

    # Build complete (site_id, wave, species_id) unit table from observation_table
    unit_keys = (
        observation_table[["site_id", "wave", "species_id"]]
        .drop_duplicates()
        .sort_values(["site_id", "wave", "species_id"])
        .reset_index(drop=True)
    )
    species_meta = (
        observation_table[["species_id", "guild", "conservation_weight"]]
        .drop_duplicates()
        .sort_values("species_id")
    )
    units = unit_keys.merge(site_wave_habitat, on=["site_id", "wave"], how="left", validate="many_to_one")
    units = units.merge(species_meta, on="species_id", how="left", validate="many_to_one")
    units["unit_idx"] = np.arange(len(units), dtype=np.int64)

    # Psi design matrix: intercept + ecological habitat + region + wave + species
    x_psi_num, psi_num_names, _ = _standardize_with_missing_indicators(units, PSI_NUMERIC_COLS)
    x_reg, reg_names = _one_hot(units["region"], "region", drop_first=True)
    x_wave, wave_names = _one_hot(units["wave"], "wave", drop_first=True)
    x_sp, sp_names = _one_hot(units["species_id"], "species", drop_first=True)
    intercept_psi = np.ones((len(units), 1), dtype=np.float64)

    X_psi = np.hstack([intercept_psi, x_psi_num, x_reg, x_wave, x_sp])
    psi_names = ["intercept", *psi_num_names, *reg_names, *wave_names, *sp_names]

    # Filter strictly to genuine observed 0/1 outcomes for the p likelihood
    obs = observation_table.merge(
        units[["site_id", "wave", "species_id", "unit_idx"]],
        on=["site_id", "wave", "species_id"],
        how="left",
        validate="many_to_one",
    )
    obs_valid = obs.loc[obs["is_observed_outcome"] == True].copy().reset_index(drop=True)  # noqa: E712

    # Compute modality-matched species suitability and log effort
    obs_valid["modality_suitability"] = np.where(
        obs_valid["modality"] == "audio",
        obs_valid["audio_suitability"],
        obs_valid["camera_suitability"],
    )
    active_mins = pd.to_numeric(obs_valid["active_minutes"], errors="coerce")
    obs_valid["log_active_minutes"] = np.where(
        active_mins.notna() & (active_mins > 0), np.log1p(active_mins), np.nan
    )

    x_p_num, p_num_names, _ = _standardize_with_missing_indicators(obs_valid, P_NUMERIC_COLS)
    x_mod, mod_names = _one_hot(obs_valid["modality"], "modality", drop_first=True)
    x_fw, fw_names = _one_hot(obs_valid["firmware"], "firmware", drop_first=True)
    x_tod, tod_names = _one_hot(obs_valid["time_of_day"], "time_of_day", drop_first=True)
    x_guild, guild_names = _one_hot(obs_valid["guild"], "guild", drop_first=True)
    intercept_p = np.ones((len(obs_valid), 1), dtype=np.float64)

    X_p = np.hstack([intercept_p, x_p_num, x_mod, x_fw, x_tod, x_guild])
    p_names = ["intercept", *p_num_names, *mod_names, *fw_names, *tod_names, *guild_names]

    y = obs_valid["reported_detection"].astype(np.float64).to_numpy()
    obs_unit_idx = obs_valid["unit_idx"].to_numpy(dtype=np.int64)

    # Precompute unit-level detection summary
    n_units = len(units)
    n_obs_per_unit = np.bincount(obs_unit_idx, minlength=n_units)
    sum_det_per_unit = np.bincount(obs_unit_idx, weights=y, minlength=n_units)
    any_det_per_unit = sum_det_per_unit > 0

    return {
        "units": units,
        "obs_valid": obs_valid,
        "X_psi": X_psi,
        "psi_names": psi_names,
        "X_p": X_p,
        "p_names": p_names,
        "y": y,
        "obs_unit_idx": obs_unit_idx,
        "n_units": n_units,
        "n_obs_per_unit": n_obs_per_unit,
        "sum_det_per_unit": sum_det_per_unit,
        "any_det_per_unit": any_det_per_unit,
    }


def _neg_loglik_and_grad(
    theta: np.ndarray,
    X_psi: np.ndarray,
    X_p: np.ndarray,
    y: np.ndarray,
    obs_unit_idx: np.ndarray,
    any_det_per_unit: np.ndarray,
    l2_penalty: float,
) -> tuple[float, np.ndarray]:
    """Exact negative marginal log-likelihood and analytical gradient."""
    n_psi = X_psi.shape[1]
    n_units = X_psi.shape[0]
    beta_psi = theta[:n_psi]
    beta_p = theta[n_psi:]

    psi = np.clip(expit(X_psi @ beta_psi), 1e-12, 1.0 - 1e-12)
    p = np.clip(expit(X_p @ beta_p), 1e-12, 1.0 - 1e-12)

    # Log-likelihood of each observation given z=1: y*log(p) + (1-y)*log(1-p)
    log_p_obs = y * np.log(p) + (1.0 - y) * np.log(1.0 - p)
    sum_log_p_unit = np.zeros(n_units, dtype=np.float64)
    np.add.at(sum_log_p_unit, obs_unit_idx, log_p_obs)
    # Clamp exponent for numerical safety
    lik_given_z1 = np.exp(np.clip(sum_log_p_unit, -700.0, 0.0))

    # Marginal likelihood per unit:
    # if any_det: psi * L(y|z=1)
    # else:       psi * L(y|z=1) + (1 - psi)
    term_z1 = psi * lik_given_z1
    term_z0 = np.where(any_det_per_unit, 0.0, 1.0 - psi)
    marg_lik = np.maximum(term_z1 + term_z0, 1e-300)

    loglik = float(np.sum(np.log(marg_lik)))

    # Posterior responsibility gamma_i = P(z_i = 1 | y_i)
    gamma = np.where(any_det_per_unit, 1.0, term_z1 / marg_lik)

    # Exact EM-identity gradients:
    # d(loglik)/d(eta_psi) = gamma - psi
    # d(loglik)/d(eta_p_j) = gamma_{unit(j)} * (y_j - p_j)
    grad_psi = X_psi.T @ (gamma - psi)
    grad_p = X_p.T @ (gamma[obs_unit_idx] * (y - p))

    # L2 ridge penalty on non-intercept slopes
    pen_psi = np.zeros_like(beta_psi)
    pen_psi[1:] = l2_penalty * beta_psi[1:]
    pen_p = np.zeros_like(beta_p)
    pen_p[1:] = l2_penalty * beta_p[1:]

    penalty_val = 0.5 * l2_penalty * (float(np.sum(beta_psi[1:] ** 2)) + float(np.sum(beta_p[1:] ** 2)))

    neg_obj = -loglik + penalty_val
    neg_grad = np.concatenate([-grad_psi + pen_psi, -grad_p + pen_p])
    return neg_obj, neg_grad


def _estimate_hessian_diag_se(
    theta_hat: np.ndarray,
    X_psi: np.ndarray,
    X_p: np.ndarray,
    y: np.ndarray,
    obs_unit_idx: np.ndarray,
    any_det_per_unit: np.ndarray,
    l2_penalty: float,
    eps: float = 1e-4,
) -> np.ndarray:
    """Compute diagonal-block / finite-difference Hessian covariance SEs."""
    d = len(theta_hat)
    hess = np.zeros((d, d), dtype=np.float64)
    for k in range(d):
        step = np.zeros(d, dtype=np.float64)
        step[k] = eps
        _, g_plus = _neg_loglik_and_grad(
            theta_hat + step, X_psi, X_p, y, obs_unit_idx, any_det_per_unit, l2_penalty
        )
        _, g_minus = _neg_loglik_and_grad(
            theta_hat - step, X_psi, X_p, y, obs_unit_idx, any_det_per_unit, l2_penalty
        )
        hess[:, k] = (g_plus - g_minus) / (2.0 * eps)

    hess = 0.5 * (hess + hess.T)
    try:
        cov = np.linalg.inv(hess + 1e-6 * np.eye(d))
        var = np.maximum(np.diag(cov), 1e-12)
    except np.linalg.LinAlgError:
        var = np.full(d, np.nan)
    return np.sqrt(var), cov if "cov" in locals() else np.full((d, d), np.nan)


def fit_occupancy_model(
    site_wave_habitat: pd.DataFrame,
    observation_table: pd.DataFrame,
    l2_penalty: float = 1.0,
) -> OccupancyModelResult:
    """Fit the label-free occupancy-detection model and return estimates + uncertainty."""
    dm = build_design_matrices(site_wave_habitat, observation_table)
    X_psi = dm["X_psi"]
    X_p = dm["X_p"]
    y = dm["y"]
    obs_unit_idx = dm["obs_unit_idx"]
    any_det = dm["any_det_per_unit"]

    n_psi = X_psi.shape[1]
    n_p = X_p.shape[1]
    theta0 = np.zeros(n_psi + n_p, dtype=np.float64)

    opt = minimize(
        fun=_neg_loglik_and_grad,
        x0=theta0,
        args=(X_psi, X_p, y, obs_unit_idx, any_det, l2_penalty),
        jac=True,
        method="L-BFGS-B",
        options={"maxiter": 600, "ftol": 1e-10, "gtol": 1e-6},
    )

    theta_hat = opt.x
    beta_psi = theta_hat[:n_psi]
    beta_p = theta_hat[n_psi:]

    se_all, cov_all = _estimate_hessian_diag_se(
        theta_hat, X_psi, X_p, y, obs_unit_idx, any_det, l2_penalty
    )
    se_psi = se_all[:n_psi]
    se_p = se_all[n_psi:]
    cov_psi = cov_all[:n_psi, :n_psi]

    # Unit-level prior psi, posterior psi, and parameter uncertainty
    eta_psi = X_psi @ beta_psi
    psi_prior = expit(eta_psi)
    if np.all(np.isfinite(cov_psi)):
        eta_var = np.einsum("ij,jk,ik->i", X_psi, cov_psi, X_psi)
        eta_se = np.sqrt(np.maximum(eta_var, 0.0))
    else:
        eta_se = np.full(len(psi_prior), np.nan)

    psi_ci_low = expit(eta_psi - 1.96 * eta_se)
    psi_ci_high = expit(eta_psi + 1.96 * eta_se)

    # Survey-level detection probability p
    p_hat = expit(X_p @ beta_p)
    obs_valid = dm["obs_valid"].copy()
    obs_valid["p_hat"] = p_hat

    # Aggregate detection probability per unit: P(at least 1 detection if occupied) = 1 - prod(1 - p_j)
    log_1mp = np.log(np.clip(1.0 - p_hat, 1e-12, 1.0))
    sum_log_1mp = np.zeros(dm["n_units"], dtype=np.float64)
    np.add.at(sum_log_1mp, obs_unit_idx, log_1mp)
    prob_all_miss_if_occ = np.exp(np.clip(sum_log_1mp, -700.0, 0.0))
    p_effective_wave = np.where(dm["n_obs_per_unit"] > 0, 1.0 - prob_all_miss_if_occ, 0.0)

    mean_p_unit = np.full(dm["n_units"], np.nan, dtype=np.float64)
    sum_p_unit = np.zeros(dm["n_units"], dtype=np.float64)
    np.add.at(sum_p_unit, obs_unit_idx, p_hat)
    has_obs = dm["n_obs_per_unit"] > 0
    mean_p_unit[has_obs] = sum_p_unit[has_obs] / dm["n_obs_per_unit"][has_obs]

    # Posterior occupancy P(z = 1 | y)
    denom = psi_prior * prob_all_miss_if_occ + (1.0 - psi_prior)
    psi_post = np.where(any_det, 1.0, (psi_prior * prob_all_miss_if_occ) / np.maximum(denom, 1e-300))
    # Posterior Bernoulli variance: 0 when detected, psi_post*(1-psi_post) when undetected
    post_bernoulli_std = np.sqrt(np.maximum(psi_post * (1.0 - psi_post), 0.0))

    units = dm["units"].copy()
    units["n_observed_surveys"] = dm["n_obs_per_unit"]
    units["n_detections"] = dm["sum_det_per_unit"].astype(int)
    units["naive_detected"] = any_det.astype(bool)
    units["psi_prior"] = np.round(psi_prior, 6)
    units["psi_prior_ci_low"] = np.round(psi_ci_low, 6)
    units["psi_prior_ci_high"] = np.round(psi_ci_high, 6)
    units["mean_survey_p"] = np.round(mean_p_unit, 6)
    units["effective_wave_p"] = np.round(p_effective_wave, 6)
    units["psi_posterior"] = np.round(psi_post, 6)
    units["posterior_uncertainty_std"] = np.round(post_bernoulli_std, 6)

    psi_coef_df = pd.DataFrame(
        {
            "term": dm["psi_names"],
            "estimate": np.round(beta_psi, 6),
            "std_error": np.round(se_psi, 6),
            "odds_ratio": np.round(np.exp(np.clip(beta_psi, -20, 20)), 4),
        }
    )
    p_coef_df = pd.DataFrame(
        {
            "term": dm["p_names"],
            "estimate": np.round(beta_p, 6),
            "std_error": np.round(se_p, 6),
            "odds_ratio": np.round(np.exp(np.clip(beta_p, -20, 20)), 4),
        }
    )

    fit_summary = {
        "converged": bool(opt.success),
        "optimizer_message": str(opt.message),
        "iterations": int(opt.nit),
        "n_units_site_species_wave": int(dm["n_units"]),
        "n_observed_survey_species_rows": int(len(obs_valid)),
        "negative_penalized_loglik": round(float(opt.fun), 4),
        "l2_penalty": float(l2_penalty),
        "mean_psi_prior": round(float(psi_prior.mean()), 4),
        "mean_psi_posterior": round(float(psi_post.mean()), 4),
        "mean_survey_p_observed": round(float(p_hat.mean()), 4),
        "naive_unit_detection_rate": round(float(any_det.mean()), 4),
    }

    return OccupancyModelResult(
        unit_estimates=units,
        survey_detection_estimates=obs_valid[
            ["survey_id", "site_id", "wave", "species_id", "modality", "firmware", "reported_detection", "p_hat"]
        ],
        psi_coefficients=psi_coef_df,
        p_coefficients=p_coef_df,
        fit_summary=fit_summary,
    )
