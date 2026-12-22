"""Budget-constrained field verification ranking for sites and regions.

Ranks sites for follow-up ecological audits using:
- Conservation-weighted posterior uncertainty (Bernoulli std * conservation_weight)
- Ghost-population ambiguity (undetected in W3 despite substantial psi_posterior)
- Possible local-loss verification value
- Integer audit_cost per site under an exact 0-1 knapsack budget
"""

from __future__ import annotations

import numpy as np
import pandas as pd


def score_sites_for_verification(trajectories: pd.DataFrame) -> pd.DataFrame:
    """Aggregate species-level uncertainty and ghost risk into site-level priority."""
    df = trajectories.copy()
    cw = pd.to_numeric(df["conservation_weight"], errors="coerce").fillna(1.0)

    # Expected verification value per site-species pair:
    # Combines posterior uncertainty, ghost-candidate ambiguity, and possible-loss signal
    df["pair_verification_value"] = cw * (
        0.50 * df["posterior_uncertainty_w3"]
        + 0.35 * df["ghost_population_score"]
        + 0.15 * df["apparent_loss_but_uncertain_score"]
    )

    site_scores = (
        df.groupby(["site_id", "region"], as_index=False)
        .agg(
            audit_cost=("audit_cost", "first"),
            total_verification_value=("pair_verification_value", "sum"),
            mean_psi_post_w3=("psi_post_w3", "mean"),
            mean_delta_psi_post=("delta_psi_post", "mean"),
            mean_effective_p_w3=("effective_p_w3", "mean"),
            mean_delta_effective_p=("delta_effective_p", "mean"),
            mean_posterior_uncertainty_w3=("posterior_uncertainty_w3", "mean"),
            ghost_candidate_species_count=(
                "ecological_status",
                lambda s: int((s == "ghost_candidate_low_detectability").sum()),
            ),
            possible_loss_species_count=(
                "ecological_status",
                lambda s: int((s == "possible_local_loss_high_p").sum()),
            ),
            persisting_detected_count=(
                "ecological_status",
                lambda s: int((s == "persisting_detected").sum()),
            ),
        )
    )

    site_scores["audit_cost"] = site_scores["audit_cost"].astype(int)
    site_scores["value_per_cost"] = np.round(
        site_scores["total_verification_value"] / np.maximum(site_scores["audit_cost"], 1), 6
    )
    site_scores["total_verification_value"] = np.round(
        site_scores["total_verification_value"], 6
    )
    site_scores = site_scores.sort_values(
        ["value_per_cost", "total_verification_value"], ascending=[False, False]
    ).reset_index(drop=True)
    site_scores["efficiency_rank"] = np.arange(1, len(site_scores) + 1)
    return site_scores


def select_sites_knapsack(site_scores: pd.DataFrame, budget: int) -> pd.DataFrame:
    """Exact 0-1 knapsack selection maximizing verification value within integer budget."""
    if budget <= 0:
        out = site_scores.copy()
        out["selected_in_budget"] = False
        return out

    costs = site_scores["audit_cost"].to_numpy(dtype=int)
    values = site_scores["total_verification_value"].to_numpy(dtype=float)
    n = len(site_scores)

    dp = np.zeros((n + 1, budget + 1), dtype=float)
    for i in range(1, n + 1):
        c = costs[i - 1]
        v = values[i - 1]
        dp[i, :] = dp[i - 1, :]
        if c <= budget:
            cand = dp[i - 1, : budget + 1 - c] + v
            dp[i, c:] = np.maximum(dp[i, c:], cand)

    selected = np.zeros(n, dtype=bool)
    b = budget
    for i in range(n, 0, -1):
        if dp[i, b] > dp[i - 1, b] + 1e-12:
            selected[i - 1] = True
            b -= costs[i - 1]

    out = site_scores.copy()
    out["selected_in_budget"] = selected
    return out


def summarize_regions_for_verification(site_scores: pd.DataFrame) -> pd.DataFrame:
    """Aggregate site verification priority and bias diagnostics by region."""
    reg = (
        site_scores.groupby("region", as_index=False)
        .agg(
            n_sites=("site_id", "count"),
            total_audit_cost=("audit_cost", "sum"),
            total_verification_value=("total_verification_value", "sum"),
            mean_value_per_cost=("value_per_cost", "mean"),
            mean_psi_post_w3=("mean_psi_post_w3", "mean"),
            mean_delta_psi_post=("mean_delta_psi_post", "mean"),
            mean_effective_p_w3=("mean_effective_p_w3", "mean"),
            total_ghost_candidates=("ghost_candidate_species_count", "sum"),
            total_possible_losses=("possible_loss_species_count", "sum"),
        )
        .sort_values("total_verification_value", ascending=False)
        .reset_index(drop=True)
    )
    return reg
