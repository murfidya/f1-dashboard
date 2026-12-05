# Pitwall: F1 stats dashboard

Python 3.15 + Polars/Granian/orjson (Rust-backed) serving a GSAP-animated vanilla JS front end.

## Dataset

Powered by the weekly-updated [Formula 1 World Championship (1950–2026)](https://www.kaggle.com/datasets/samuelpombourcq/formula-1-world-championship-1950-2026) dataset on Kaggle (`samuelpombourcq/formula-1-world-championship-1950-2026`).

## Run locally

```powershell
.\run.ps1                         # builds data\parquet from local CSVs on first run, then serves http://127.0.0.1:8000
uv run python -m etl.update_data  # download latest CSVs from Kaggle and rebuild data\parquet
uv run pytest                     # tests
```

- `etl/update_data.py`: downloads latest Kaggle dataset zip and rebuilds `data/parquet/`
- `etl/build_parquet.py`: CSV to Parquet (`data/parquet/`) plus `driver_career`
- `etl/build_static.py`: exports static site + JSON API into `dist/` for GitHub Pages
- `server/`: FastAPI app (`/api/*`) and Polars queries
- `web/`: no-build SPA (hash routes). GSAP, ECharts and Leaflet are vendored in `web/vendor/`

## Deploy & Auto-Update on GitHub Pages

1. Commit and push to `main` on GitHub (`data/parquet/` is tracked at ~5.1 MB; raw `*.csv` files are gitignored).
2. In your GitHub repository: **Settings → Pages → Source → GitHub Actions**.
3. `.github/workflows/pages.yml` deploys on every push to `main` and **auto-updates weekly every Monday at 06:00 UTC** (or manually via **Actions → Deploy to GitHub Pages → Run workflow**) by running `etl.update_data` from Kaggle before building `dist/`.

Notes: the circuit map loads OpenStreetMap tiles online; everything else works offline. Team colours are hand-picked.
