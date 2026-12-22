"""Decompose occupancy change (psi), detection bias (p), and uncertainty."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd


def summarize_by_wave(unit_estimates: pd.DataFrame) -> pd.DataFrame:
    """Summarize occupancy, detection probability, and uncertainty by wave."""
    rows: list[dict[str, Any]] = []
    for wave, grp in unit_estimates.groupby("wave"):
        rows.append(
            {
                "wave": str(wave),
                "units": int(len(grp)),
                "naive_unit_detection_rate": round(float(grp["naive_detected"].mean()), 4),
                "mean_psi_prior": round(float(grp["psi_prior"].mean()), 4),
                "mean_psi_posterior": round(float(grp["psi_posterior"].mean()), 4),
                "mean_effective_wave_p": round(float(grp["effective_wave_p"].mean()), 4),
                "mean_survey_p": round(float(grp["mean_survey_p"].mean()), 4),
                "mean_posterior_uncertainty_std": round(
                    float(grp["posterior_uncertainty_std"].mean()), 4
                ),
                "zero_observed_survey_units": int((grp["n_observed_surveys"] == 0).sum()),
            }
        )
    return pd.DataFrame(rows).sort_values("wave").reset_index(drop=True)


def build_trajectory_decomposition(
    unit_estimates: pd.DataFrame,
) -> pd.DataFrame:
    """Compare W0 baseline vs W3 latest wave for every (site_id, species_id).

    Separates ecological occupancy change (delta_psi), detection bias
    (delta_effective_p), and posterior uncertainty, and flags ghost-population
    candidates where W3 non-detections coincide with low detectability.
    """
    w0 = unit_estimates.loc[unit_estimates["wave"] == "W0"].set_index(["site_id", "species_id"])
    w3 = unit_estimates.loc[unit_estimates["wave"] == "W3"].set_index(["site_id", "species_id"])

    common_idx = w0.index.intersection(w3.index)
    w0 = w0.loc[common_idx]
    w3 = w3.loc[common_idx]

    traj = pd.DataFrame(index=common_idx)
    traj["region"] = w3["region"]
    traj["guild"] = w3["guild"]
    traj["conservation_weight"] = w3["conservation_weight"]
    traj["audit_cost"] = w3["audit_cost"]

    traj["naive_detected_w0"] = w0["naive_detected"].astype(bool)
    traj["naive_detected_w3"] = w3["naive_detected"].astype(bool)
    traj["n_obs_surveys_w0"] = w0["n_observed_surveys"].astype(int)
    traj["n_obs_surveys_w3"] = w3["n_observed_surveys"].astype(int)

    traj["psi_prior_w0"] = w0["psi_prior"]
    traj["psi_prior_w3"] = w3["psi_prior"]
    traj["delta_psi_prior"] = np.round(w3["psi_prior"] - w0["psi_prior"], 6)

    traj["psi_post_w0"] = w0["psi_posterior"]
    traj["psi_post_w3"] = w3["psi_posterior"]
    traj["delta_psi_post"] = np.round(w3["psi_posterior"] - w0["psi_posterior"], 6)

    traj["effective_p_w0"] = w0["effective_wave_p"]
    traj["effective_p_w3"] = w3["effective_wave_p"]
    traj["delta_effective_p"] = np.round(w3["effective_wave_p"] - w0["effective_wave_p"], 6)

    traj["posterior_uncertainty_w3"] = w3["posterior_uncertainty_std"]
    traj["psi_prior_ci_width_w3"] = np.round(
        w3["psi_prior_ci_high"] - w3["psi_prior_ci_low"], 6
    )

    # Ghost population score: probability that an undetected W3 site-species is
    # still occupied (higher when naive_detected_w3 is False and psi_post_w3 is high).
    traj["ghost_population_score"] = np.where(
        ~traj["naive_detected_w3"],
        traj["psi_post_w3"],
        0.0,
    )

    # Possible local loss score: detected (or high psi) in W0, undetected in W3,
    # weighted by how confident we are that W3 non-detection is NOT just low p.
    traj["apparent_loss_but_uncertain_score"] = np.where(
        traj["naive_detected_w0"] & (~traj["naive_detected_w3"]),
        np.round((1.0 - traj["psi_post_w3"]) * traj["effective_p_w3"], 6),
        0.0,
    )

    # Scientific status classification (never claims extinction from non-detection)
    status = pd.Series("uncertain_non_detection", index=traj.index, dtype="object")
    status.loc[traj["naive_detected_w3"]] = "persisting_detected"
    status.loc[
        (~traj["naive_detected_w3"]) & (traj["psi_post_w3"] >= 0.35)
    ] = "ghost_candidate_low_detectability"
    status.loc[
        traj["naive_detected_w0"]
        & (~traj["naive_detected_w3"])
        & (traj["psi_post_w3"] < 0.35)
        & (traj["effective_p_w3"] >= 0.50)
    ] = "possible_local_loss_high_p"
    status.loc[
        (~traj["naive_detected_w0"])
        & (~traj["naive_detected_w3"])
        & (traj["psi_post_w3"] < 0.25)
        & (traj["effective_p_w3"] >= 0.50)
    ] = "likely_unoccupied_high_p"
    traj["ecological_status"] = status

    return traj.reset_index()
