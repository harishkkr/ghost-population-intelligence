# Raw Data Directory

The expected location for untouched source CSV files is `data/raw/`.

In this workspace, the six original CSV files currently reside in `datasets/` and
were **not moved or modified**. The ingestion module (`backend/ingestion.py`)
checks `data/raw/` first and automatically falls back to reading `datasets/`
read-only.
