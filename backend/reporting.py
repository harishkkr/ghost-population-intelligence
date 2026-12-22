"""Data-quality report generation (JSON + Markdown) with actionable warnings."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def _to_markdown_table(headers: list[str], rows: list[list[Any]]) -> str:
    head = "| " + " | ".join(headers) + " |"
    sep = "| " + " | ".join("---" for _ in headers) + " |"
    body = ["| " + " | ".join(str(cell) for cell in row) + " |" for row in rows]
    return "\n".join([head, sep, *body])


def write_quality_reports(
    validation: dict[str, Any],
    cleaning_audit: dict[str, Any],
    eda_summary: dict[str, Any],
    output_dir: Path,
) -> tuple[Path, Path, Path]:
    """Write data_quality_report.json, data_quality_report.md, and exploratory_summary.json."""
    output_dir.mkdir(parents=True, exist_ok=True)
    generated_at = datetime.now(timezone.utc).isoformat()

    full_json = {
        "generated_at_utc": generated_at,
        "validation": validation,
        "cleaning_audit": cleaning_audit,
    }
    json_path = output_dir / "data_quality_report.json"
    json_path.write_text(json.dumps(full_json, indent=2, default=str), encoding="utf-8")

    eda_path = output_dir / "exploratory_summary.json"
    eda_path.write_text(json.dumps(eda_summary, indent=2, default=str), encoding="utf-8")

    md_lines: list[str] = [
        "# Ghost Population Intelligence — Data Quality Report",
        "",
        f"- **Generated (UTC):** `{generated_at}`",
        f"- **Source Directory (read-only):** `{validation['source_dir']}`",
        f"- **Fallback from `data/raw/` used:** `{validation['used_fallback_dir']}`",
        f"- **Missing expected files:** `{validation['missing_files'] or 'None'}`",
        "",
        "> **Scientific Integrity Notice:** Observed non-detections are never interpreted "
        "as species absence or extinction. Missing detector outputs during zero-effort or "
        "failed surveys are kept strictly separate from genuine non-detections. Reference "
        "occupancy labels remain isolated from all modeling features.",
        "",
        "## 1. Source File Inventory & Integrity",
        "",
    ]

    inv_rows = []
    for fname, meta in validation["file_metadata"].items():
        tbl = validation["tables"][fname]
        dup = tbl["duplicates"]
        inv_rows.append(
            [
                fname,
                meta["raw_rows"],
                meta["raw_columns"],
                f"{meta['size_bytes']:,}",
                dup.get("extra_rows_beyond_unique_keys", 0),
                dup.get("conflicting_duplicate_keys", 0),
                f"`{str(meta['sha256'])[:12]}…`",
            ]
        )
    md_lines.append(
        _to_markdown_table(
            [
                "File",
                "Raw Rows",
                "Cols",
                "Size (Bytes)",
                "Extra Dup Rows",
                "Conflicting Keys",
                "SHA-256 (prefix)",
            ],
            inv_rows,
        )
    )

    md_lines.extend(["", "## 2. Referential Integrity", ""])
    ref_rows = []
    for rel, info in validation["referential_integrity"].items():
        ref_rows.append(
            [
                rel,
                info.get("unmatched_count", 0),
                info.get("missing_coverage_count", info.get("sites_without_reference_labels", 0)),
            ]
        )
    md_lines.append(
        _to_markdown_table(["Relationship", "Unmatched Keys", "Missing / Unlabeled"], ref_rows)
    )

    md_lines.extend(["", "## 3. Detector Outcomes (Missing vs Non-Detection)", ""])
    det_counts = eda_summary.get("detection_outcomes", {}).get("by_detection_status", {})
    det_rows = [[k, f"{v:,}"] for k, v in det_counts.items()]
    md_lines.append(_to_markdown_table(["detection_status", "Row Count"], det_rows))

    md_lines.extend(["", "## 4. Survey Effort & Duration Anomalies", ""])
    sd = validation.get("domain_anomalies", {}).get("survey_duration", {})
    if sd:
        md_lines.append(
            _to_markdown_table(
                ["Check", "Count"],
                [
                    ["Unique surveys", sd.get("unique_surveys", 0)],
                    ["Missing `active_minutes`", sd.get("missing_active_minutes", 0)],
                    ["Negative `active_minutes` (set to NaN, raw preserved)", sd.get("negative_active_minutes", 0)],
                    ["Zero effort (`active_minutes == 0`)", sd.get("zero_active_minutes", 0)],
                    ["`active_minutes > scheduled_minutes` (flagged, retained)", sd.get("exceeds_scheduled_minutes", 0)],
                ],
            )
        )

    md_lines.extend(["", "## 5. Naive Detection Summary by Wave (NOT Occupancy ψ)", ""])
    wave_rows = []
    for wave, info in sorted(eda_summary.get("by_wave_naive_summary", {}).items()):
        wave_rows.append(
            [
                wave,
                info["detected_count"],
                info["non_detection_count"],
                info["missing_zero_effort"],
                info["missing_active_survey"],
                info["naive_detection_rate_observed_only"],
                info["mean_effort_fraction"],
                info["firmware_f2_share"],
            ]
        )
    md_lines.append(
        _to_markdown_table(
            [
                "Wave",
                "Detected",
                "Non-Det",
                "Miss (0-Effort)",
                "Miss (Active)",
                "Naive Rate (Obs Only)",
                "Mean Effort Frac",
                "Firmware F2 Share",
            ],
            wave_rows,
        )
    )

    md_lines.extend(["", "## 6. Actionable Warnings & Unresolved Issues", ""])
    for w in validation.get("warnings", []):
        sev = w["severity"].upper()
        md_lines.append(f"- **[{sev}] `{w['dataset']}` / `{w['code']}`:** {w['message']}")

    md_lines.extend(
        [
            "",
            "## 7. Missing Information Required Before Modeling",
            "",
            "- **CAL / BLIND site allocation table:** Not present in the workspace. "
            "60 of 120 sites exist in `reference_occupancy.csv`, but no split designation is assumed.",
            "- **Survey timestamps / calendar dates:** Waves are labeled `W0`–`W3` without exact "
            "start/end dates or seasonality metadata.",
            "- **Geographic coordinates:** `sites.csv` provides `region` and `elevation_m`, "
            "but no latitude/longitude for spatial mapping or spatial autocorrelation modeling.",
            "- **Detector metadata & score definition:** No threshold specification, detector version "
            "mapping to `firmware` (`F1`/`F2`), or confirmation of why `model_score` contains `-0.12`, "
            "`1.14`, and percentage strings.",
            "- **Source directory alignment:** Original CSVs currently live in `datasets/` rather than "
            "`data/raw/`. Originals were left untouched.",
            "- **Audit budget constraint:** No target field-verification budget limit has been supplied yet.",
            "",
        ]
    )

    md_path = output_dir / "data_quality_report.md"
    md_path.write_text("\n".join(md_lines), encoding="utf-8")

    return json_path, md_path, eda_path
