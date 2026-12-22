"""End-to-end Phase 1 pipeline for Ghost Population Intelligence.

Run from the project root with:
    python -m backend.pipeline
"""

from __future__ import annotations

from pathlib import Path

from .cleaning import clean_all_datasets
from .config import CLEANED_DATA_DIR, MODEL_READY_DIR, REPORTS_DIR
from .eda import compute_exploratory_summary
from .ingestion import load_raw_datasets
from .integration import build_observation_table, build_site_wave_habitat_table
from .occupancy_prep import prepare_model_views
from .reporting import write_quality_reports
from .validation import validate_raw_bundle


def run_pipeline(
    raw_dir: Path | None = None,
    cleaned_dir: Path = CLEANED_DATA_DIR,
    model_ready_dir: Path = MODEL_READY_DIR,
    reports_dir: Path = REPORTS_DIR,
) -> dict[str, Path]:
    """Execute ingestion, validation, cleaning, integration, EDA, and reporting."""
    print("[1/6] Loading raw datasets (read-only)...")
    raw_bundle = load_raw_datasets(source_dir=raw_dir)
    print(f"      Source dir: {raw_bundle.source_dir} (fallback={raw_bundle.used_fallback_dir})")
    print(f"      Loaded files: {len(raw_bundle.tables)}, missing: {raw_bundle.missing_files}")

    print("[2/6] Running raw data validation...")
    validation_report = validate_raw_bundle(raw_bundle)
    print(f"      Warnings recorded: {len(validation_report['warnings'])}")

    print("[3/6] Cleaning datasets (non-destructive, preserving raw flags)...")
    cleaned = clean_all_datasets(raw_bundle)

    cleaned_dir.mkdir(parents=True, exist_ok=True)
    model_ready_dir.mkdir(parents=True, exist_ok=True)

    outputs: dict[str, Path] = {}
    table_map = {
        "sites_clean.csv": cleaned.sites,
        "species_clean.csv": cleaned.species,
        "habitat_by_wave_clean.csv": cleaned.habitat_by_wave,
        "surveys_clean.csv": cleaned.surveys,
        "detector_outputs_clean.csv": cleaned.detector_outputs,
        "reference_occupancy_isolated.csv": cleaned.reference_occupancy_isolated,
    }
    for fname, df in table_map.items():
        if df is not None:
            out_path = cleaned_dir / fname
            df.to_csv(out_path, index=False)
            outputs[fname] = out_path

    print("[4/6] Integrating label-free model-ready tables...")
    site_wave_habitat = build_site_wave_habitat_table(cleaned)
    observation_table = build_observation_table(cleaned)

    swh_path = model_ready_dir / "site_wave_habitat_table.csv"
    obs_path = model_ready_dir / "observation_table.csv"
    site_wave_habitat.to_csv(swh_path, index=False)
    observation_table.to_csv(obs_path, index=False)
    outputs["site_wave_habitat_table.csv"] = swh_path
    outputs["observation_table.csv"] = obs_path

    # Validate concept separation and leakage guard
    _ = prepare_model_views(
        observation_table=observation_table,
        site_wave_habitat_table=site_wave_habitat,
        reference_occupancy_isolated=cleaned.reference_occupancy_isolated,
    )

    print("[5/6] Computing exploratory summary (no fabricated results)...")
    eda_summary = compute_exploratory_summary(cleaned, observation_table)

    print("[6/6] Writing JSON and Markdown data-quality reports...")
    json_path, md_path, eda_path = write_quality_reports(
        validation=validation_report,
        cleaning_audit=cleaned.audit_log,
        eda_summary=eda_summary,
        output_dir=reports_dir,
    )
    outputs["data_quality_report.json"] = json_path
    outputs["data_quality_report.md"] = md_path
    outputs["exploratory_summary.json"] = eda_path

    print("Pipeline completed successfully.")
    return outputs


if __name__ == "__main__":
    run_pipeline()
