"""End-to-end Phase 2 pipeline: occupancy-detection modeling, decomposition & ranking.

Run from the project root with:
    python -m backend.modeling.run_phase2
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from backend.config import MODEL_READY_DIR, PROJECT_ROOT, REPORTS_DIR
from backend.modeling.decomposition import (
    build_trajectory_decomposition,
    summarize_by_wave,
)
from backend.modeling.occupancy_model import fit_occupancy_model
from backend.occupancy_prep import assert_no_label_leakage
from backend.ranking.audit_ranker import (
    score_sites_for_verification,
    select_sites_knapsack,
    summarize_regions_for_verification,
)
from backend.reporting import _to_markdown_table

MODELING_OUTPUT_DIR = PROJECT_ROOT / "data" / "modeling"


def run_phase2(
    model_ready_dir: Path = MODEL_READY_DIR,
    output_dir: Path = MODELING_OUTPUT_DIR,
    reports_dir: Path = REPORTS_DIR,
    default_budget: int = 40,
) -> dict[str, Path]:
    """Fit label-free occupancy-detection model, decompose bias/change, and rank sites."""
    print("[1/5] Loading label-free model-ready tables...")
    swh = pd.read_csv(model_ready_dir / "site_wave_habitat_table.csv")
    obs = pd.read_csv(model_ready_dir / "observation_table.csv")
    assert_no_label_leakage(swh, "site_wave_habitat_table")
    assert_no_label_leakage(obs, "observation_table")

    print("[2/5] Fitting Marginal Maximum Likelihood (psi, p) model...")
    fit = fit_occupancy_model(swh, obs, l2_penalty=1.0)
    print(
        f"      Converged={fit.fit_summary['converged']} in {fit.fit_summary['iterations']} iters | "
        f"mean_psi_prior={fit.fit_summary['mean_psi_prior']} | "
        f"mean_psi_post={fit.fit_summary['mean_psi_posterior']} | "
        f"mean_p={fit.fit_summary['mean_survey_p_observed']}"
    )

    print("[3/5] Decomposing occupancy change, detection bias, and uncertainty...")
    wave_summary = summarize_by_wave(fit.unit_estimates)
    trajectories = build_trajectory_decomposition(fit.unit_estimates)

    print("[4/5] Ranking sites and regions under verification budget...")
    site_scores = score_sites_for_verification(trajectories)
    site_ranked = select_sites_knapsack(site_scores, budget=default_budget)
    region_summary = summarize_regions_for_verification(site_ranked)

    output_dir.mkdir(parents=True, exist_ok=True)
    reports_dir.mkdir(parents=True, exist_ok=True)

    outputs: dict[str, Path] = {
        "unit_occupancy_estimates.csv": output_dir / "unit_occupancy_estimates.csv",
        "psi_coefficients.csv": output_dir / "psi_coefficients.csv",
        "p_coefficients.csv": output_dir / "p_coefficients.csv",
        "wave_decomposition_summary.csv": output_dir / "wave_decomposition_summary.csv",
        "site_species_trajectories_w0_w3.csv": output_dir / "site_species_trajectories_w0_w3.csv",
        "site_verification_ranking.csv": output_dir / "site_verification_ranking.csv",
        "region_verification_summary.csv": output_dir / "region_verification_summary.csv",
    }

    fit.unit_estimates.to_csv(outputs["unit_occupancy_estimates.csv"], index=False)
    fit.psi_coefficients.to_csv(outputs["psi_coefficients.csv"], index=False)
    fit.p_coefficients.to_csv(outputs["p_coefficients.csv"], index=False)
    wave_summary.to_csv(outputs["wave_decomposition_summary.csv"], index=False)
    trajectories.to_csv(outputs["site_species_trajectories_w0_w3.csv"], index=False)
    site_ranked.to_csv(outputs["site_verification_ranking.csv"], index=False)
    region_summary.to_csv(outputs["region_verification_summary.csv"], index=False)

    print("[5/5] Writing Phase 2 modeling report...")
    status_counts = {
        str(k): int(v) for k, v in trajectories["ecological_status"].value_counts().items()
    }
    selected_df = site_ranked.loc[site_ranked["selected_in_budget"]]
    report_payload = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "label_leakage_status": "STRICTLY_LABEL_FREE (reference_occupancy_isolated.csv not accessed)",
        "fit_summary": fit.fit_summary,
        "wave_summary": wave_summary.to_dict(orient="records"),
        "w0_to_w3_ecological_status_counts": status_counts,
        "illustrative_budget_selection": {
            "budget": default_budget,
            "selected_sites_count": int(len(selected_df)),
            "selected_total_cost": int(selected_df["audit_cost"].sum()),
            "selected_total_value": round(float(selected_df["total_verification_value"].sum()), 4),
        },
        "region_summary": region_summary.to_dict(orient="records"),
    }
    json_path = reports_dir / "phase2_modeling_report.json"
    json_path.write_text(json.dumps(report_payload, indent=2), encoding="utf-8")
    outputs["phase2_modeling_report.json"] = json_path

    def _df_md(df_in: pd.DataFrame) -> str:
        return _to_markdown_table(list(df_in.columns), df_in.values.tolist())

    md_lines = [
        "# Ghost Population Intelligence — Phase 2 Occupancy & Detection Report",
        "",
        f"- **Generated (UTC):** `{report_payload['generated_at_utc']}`",
        f"- **Label Isolation:** `{report_payload['label_leakage_status']}`",
        f"- **Optimizer Converged:** `{fit.fit_summary['converged']}` ({fit.fit_summary['iterations']} iterations)",
        "",
        "## 1. Wave-Level Decomposition (Occupancy $\\psi$ vs. Detection $p$)",
        "",
        _df_md(wave_summary),
        "",
        "## 2. W0 → W3 Ecological Status Breakdown (1,200 Site × Species Pairs)",
        "",
        *(f"- **`{k}`:** {v}" for k, v in status_counts.items()),
        "",
        "## 3. Regional Verification Priority",
        "",
        _df_md(region_summary),
        "",
        f"## 4. Top 10 Sites Selected Under Illustrative Budget = {default_budget}",
        "",
        _df_md(
            selected_df[
                [
                    "efficiency_rank",
                    "site_id",
                    "region",
                    "audit_cost",
                    "total_verification_value",
                    "value_per_cost",
                    "ghost_candidate_species_count",
                    "possible_loss_species_count",
                ]
            ].head(10)
        ),
        "",
    ]
    md_path = reports_dir / "phase2_modeling_report.md"
    md_path.write_text("\n".join(md_lines), encoding="utf-8")
    outputs["phase2_modeling_report.md"] = md_path

    print("Phase 2 pipeline completed successfully.")
    return outputs


if __name__ == "__main__":
    run_phase2()
