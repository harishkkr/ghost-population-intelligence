# Ghost Population Intelligence — Data Quality Report

- **Generated (UTC):** `2026-12-21T16:29:31.921284+00:00`
- **Source Directory (read-only):** `D:\ghost interlligence\datasets`
- **Fallback from `data/raw/` used:** `True`
- **Missing expected files:** `None`

> **Scientific Integrity Notice:** Observed non-detections are never interpreted as species absence or extinction. Missing detector outputs during zero-effort or failed surveys are kept strictly separate from genuine non-detections. Reference occupancy labels remain isolated from all modeling features.

## 1. Source File Inventory & Integrity

| File | Raw Rows | Cols | Size (Bytes) | Extra Dup Rows | Conflicting Keys | SHA-256 (prefix) |
| --- | --- | --- | --- | --- | --- | --- |
| sites.csv | 120 | 6 | 4,296 | 0 | 0 | `c497d83131fd…` |
| species.csv | 10 | 5 | 410 | 0 | 0 | `20cc16b07183…` |
| habitat_by_wave.csv | 492 | 6 | 17,832 | 12 | 0 | `99fccdd016e7…` |
| surveys.csv | 5864 | 12 | 411,060 | 104 | 0 | `bf04dc22fd0f…` |
| detector_outputs.csv | 58637 | 5 | 1,885,176 | 1037 | 0 | `7cded8799249…` |
| reference_occupancy.csv | 2400 | 4 | 48,034 | 0 | 0 | `93fcb9fc67d1…` |

## 2. Referential Integrity

| Relationship | Unmatched Keys | Missing / Unlabeled |
| --- | --- | --- |
| habitat_to_sites | 0 | 0 |
| surveys_to_sites | 0 | 0 |
| detector_to_surveys | 0 | 0 |
| detector_to_species | 0 | 0 |
| reference_to_sites | 0 | 60 |
| reference_to_species | 0 | 0 |

## 3. Detector Outcomes (Missing vs Non-Detection)

| detection_status | Row Count |
| --- | --- |
| non_detection | 44,628 |
| detected | 8,270 |
| missing_zero_effort | 4,430 |
| missing_active_survey | 272 |

## 4. Survey Effort & Duration Anomalies

| Check | Count |
| --- | --- |
| Unique surveys | 5760 |
| Missing `active_minutes` | 57 |
| Negative `active_minutes` (set to NaN, raw preserved) | 19 |
| Zero effort (`active_minutes == 0`) | 443 |
| `active_minutes > scheduled_minutes` (flagged, retained) | 15 |

## 5. Naive Detection Summary by Wave (NOT Occupancy ψ)

| Wave | Detected | Non-Det | Miss (0-Effort) | Miss (Active) | Naive Rate (Obs Only) | Mean Effort Frac | Firmware F2 Share |
| --- | --- | --- | --- | --- | --- | --- | --- |
| W0 | 2350 | 11418 | 550 | 82 | 0.1707 | 0.72 | 0.0 |
| W1 | 2080 | 11644 | 600 | 76 | 0.1516 | 0.7175 | 0.0 |
| W2 | 2074 | 10702 | 1560 | 64 | 0.1623 | 0.5088 | 0.5556 |
| W3 | 1766 | 10864 | 1720 | 50 | 0.1398 | 0.5049 | 0.5556 |

## 6. Actionable Warnings & Unresolved Issues

- **[INFO] `workspace` / `SOURCE_DIR_FALLBACK`:** Source CSV files were not found in 'data/raw/'; loaded read-only from 'D:\ghost interlligence\datasets' without modifying original files.
- **[WARNING] `habitat_by_wave.csv` / `DUPLICATE_PRIMARY_KEYS`:** Found 12 extra duplicate rows on key ['site_id', 'wave'] (0 conflicting keys).
- **[WARNING] `habitat_by_wave.csv` / `OUT_OF_RANGE_UNIT_INTERVAL`:** Column 'canopy_fraction' has 4 values < 0 and 1 values > 1 (min=-0.25, max=1.27). Preserved as raw and flagged.
- **[WARNING] `habitat_by_wave.csv` / `OUT_OF_RANGE_UNIT_INTERVAL`:** Column 'disturbance_index' has 3 values < 0 and 2 values > 1 (min=-0.25, max=1.27). Preserved as raw and flagged.
- **[WARNING] `habitat_by_wave.csv` / `OUT_OF_RANGE_UNIT_INTERVAL`:** Column 'water_availability' has 3 values < 0 and 3 values > 1 (min=-0.25, max=1.27). Preserved as raw and flagged.
- **[WARNING] `surveys.csv` / `DUPLICATE_PRIMARY_KEYS`:** Found 104 extra duplicate rows on key ['survey_id'] (0 conflicting keys).
- **[WARNING] `surveys.csv` / `OUT_OF_RANGE_UNIT_INTERVAL`:** Column 'noise_index' has 15 values < 0 and 22 values > 1 (min=-0.25, max=1.27). Preserved as raw and flagged.
- **[WARNING] `surveys.csv` / `OUT_OF_RANGE_UNIT_INTERVAL`:** Column 'obstruction_index' has 17 values < 0 and 22 values > 1 (min=-0.25, max=1.27). Preserved as raw and flagged.
- **[WARNING] `surveys.csv` / `OUT_OF_RANGE_UNIT_INTERVAL`:** Column 'rain_index' has 17 values < 0 and 18 values > 1 (min=-0.25, max=1.27). Preserved as raw and flagged.
- **[WARNING] `detector_outputs.csv` / `DUPLICATE_PRIMARY_KEYS`:** Found 1037 extra duplicate rows on key ['survey_id', 'species_id'] (0 conflicting keys).
- **[WARNING] `detector_outputs.csv` / `OUT_OF_RANGE_UNIT_INTERVAL`:** Column 'model_score' has 112 values < 0 and 88 values > 1 (min=-0.12, max=1.14). Preserved as raw and flagged.
- **[WARNING] `detector_outputs.csv` / `PERCENTAGE_STRING_ENCODING`:** Column 'model_score' contains 263 percentage-formatted strings (e.g. '19.93%'); converted to [0, 1] scale with raw values preserved and flagged.
- **[WARNING] `surveys.csv` / `NEGATIVE_ACTIVE_MINUTES`:** 19 unique surveys have negative active_minutes ({-5.0: 19}). Set to missing in cleaned column; raw values preserved and flagged.
- **[WARNING] `surveys.csv` / `ACTIVE_EXCEEDS_SCHEDULED`:** 15 unique surveys have active_minutes > scheduled_minutes. Retained and flagged (not clipped).
- **[WARNING] `detector_outputs.csv` / `ZERO_EFFORT_MISSING_DETECTIONS`:** All 4430 detector records from zero-effort surveys (active_minutes=0) have missing reported_detection. Classified as 'missing_zero_effort', never as non-detections.
- **[WARNING] `detector_outputs.csv` / `ACTIVE_SURVEY_MISSING_DETECTIONS`:** 272 detector records on active/unknown-effort surveys have missing reported_detection. Classified as 'missing_active_survey', never as non-detections.
- **[WARNING] `detector_outputs.csv` / `NEGATIVE_EVENT_COUNT`:** 135 detector records have negative event_count (26 where reported_detection=1). Set cleaned event_count to missing; raw values preserved and flagged.
- **[CRITICAL] `reference_occupancy.csv` / `MISSING_CAL_BLIND_ALLOCATION`:** No CAL/BLIND site allocation file is present in the workspace. 60 of 120 sites appear in reference_occupancy.csv, but this pipeline does NOT assume which sites are CAL or BLIND. reference_occupancy.csv is kept strictly isolated from all modeling features.

## 7. Missing Information Required Before Modeling

- **CAL / BLIND site allocation table:** Not present in the workspace. 60 of 120 sites exist in `reference_occupancy.csv`, but no split designation is assumed.
- **Survey timestamps / calendar dates:** Waves are labeled `W0`–`W3` without exact start/end dates or seasonality metadata.
- **Geographic coordinates:** `sites.csv` provides `region` and `elevation_m`, but no latitude/longitude for spatial mapping or spatial autocorrelation modeling.
- **Detector metadata & score definition:** No threshold specification, detector version mapping to `firmware` (`F1`/`F2`), or confirmation of why `model_score` contains `-0.12`, `1.14`, and percentage strings.
- **Source directory alignment:** Original CSVs currently live in `datasets/` rather than `data/raw/`. Originals were left untouched.
- **Audit budget constraint:** No target field-verification budget limit has been supplied yet.
