# Pitwall: F1 stats dashboard

Python 3.15 + Polars/Granian/orjson (Rust-backed) serving a GSAP-animated vanilla JS front end.

## Run locally

```powershell
.\run.ps1          # builds data\parquet from the CSVs on first run, then serves http://127.0.0.1:8000
uv run pytest      # tests
```

- `etl/build_parquet.py`: CSV to Parquet (`data/parquet/`) plus `driver_career`
- `etl/build_static.py`: exports static site + JSON API into `dist/` for GitHub Pages
- `server/`: FastAPI app (`/api/*`) and Polars queries
- `web/`: no-build SPA (hash routes). GSAP, ECharts and Leaflet are vendored in `web/vendor/`

## Deploy to GitHub Pages

1. Initialize git (if needed), commit, and push to `main` on GitHub (`data/parquet/` is tracked at ~5.1 MB; raw `*.csv` files are gitignored).
2. In your GitHub repository: **Settings → Pages → Source → GitHub Actions**.
3. The included `.github/workflows/pages.yml` builds `dist/` from `data/parquet/` and deploys automatically.

Notes: the circuit map loads OpenStreetMap tiles online; everything else works offline. Team colours are hand-picked.
