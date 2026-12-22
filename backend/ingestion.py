"""Read-only raw CSV ingestion with SHA-256 provenance tracking."""

from __future__ import annotations

import hashlib
from dataclasses import dataclass, field
from pathlib import Path

import pandas as pd

from .config import EXPECTED_FILES, resolve_raw_data_dir


@dataclass
class RawDatasetBundle:
    """Container for untouched raw CSV tables loaded as strings plus metadata."""

    source_dir: Path
    used_fallback_dir: bool
    tables: dict[str, pd.DataFrame] = field(default_factory=dict)
    file_metadata: dict[str, dict[str, object]] = field(default_factory=dict)
    missing_files: list[str] = field(default_factory=list)


def compute_sha256(path: Path) -> str:
    """Compute SHA-256 checksum for a file without modifying it."""
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load_raw_datasets(source_dir: Path | None = None) -> RawDatasetBundle:
    """Load all available expected CSV files strictly as raw strings.

    Reading with ``dtype=str`` and ``keep_default_na=False`` preserves every
    whitespace character, case variant, percentage string, and sentinel missing
    token so the validation and cleaning modules can audit them accurately.
    """
    if source_dir is None:
        resolved_dir, used_fallback = resolve_raw_data_dir()
    else:
        resolved_dir, used_fallback = source_dir, False

    bundle = RawDatasetBundle(source_dir=resolved_dir, used_fallback_dir=used_fallback)

    for filename in EXPECTED_FILES:
        file_path = resolved_dir / filename
        if not file_path.exists():
            bundle.missing_files.append(filename)
            continue

        df = pd.read_csv(file_path, dtype=str, keep_default_na=False)
        stat = file_path.stat()
        bundle.tables[filename] = df
        bundle.file_metadata[filename] = {
            "path": str(file_path),
            "size_bytes": stat.st_size,
            "sha256": compute_sha256(file_path),
            "raw_rows": int(df.shape[0]),
            "raw_columns": int(df.shape[1]),
            "columns": list(df.columns),
        }

    return bundle
