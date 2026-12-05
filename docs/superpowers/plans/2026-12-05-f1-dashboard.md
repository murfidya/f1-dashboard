# F1 Fan Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An animated, reactive F1 fan dashboard served by Python, reading Parquet converted from the CSVs.

**Architecture:** An ETL script (Polars) writes cleaned and pre-aggregated Parquet. A FastAPI app (run by Granian) loads it at start-up and serves `/api/*` JSON plus a no-build vanilla-JS single-page app in `web/`.

**Tech Stack:** Python 3.15 (`uv`), polars, fastapi, granian, orjson, pytest, httpx; front end: GSAP + ScrollTrigger, ECharts, Leaflet (vendored in `web/vendor/`).

**Spec:** `docs/superpowers/specs/2026-12-05-f1-dashboard-design.md`

## Global Constraints
- Python 3.15 via `uv`; no Node, no Rust toolchain, no Streamlit.
- CSV nulls are `\N`; lap_times start 1996, pit_stops 2011, qualifying 1994; 2026 is a partial season.
- Dark theme, team colours, offline (vendored libs), honour `prefers-reduced-motion`.
- Not a git repo: skip commit steps unless the user runs `git init`.
- CSVs live in the project root `E:\Projects\F1_dashboard\F1_dataset`; Parquet goes to `data/parquet/`.

## Review Focus
- Race with no lap/pit/quali data (pre-1996): API returns empty lists and the UI shows "no data", not an error.
- Driver with null `code`/`number`: UI falls back to the surname.
- 2026 races without results: excluded from standings/"latest race".
- Unknown or defunct constructor: neutral colour fallback.
- Invalid ids/years: API returns 404 JSON, not a 500.

## File Structure
- `etl/build_parquet.py`: CSV to Parquet plus aggregates.
- `server/data.py`: loads Parquet into a `Store` of Polars frames.
- `server/app.py`: FastAPI routes and static mount.
- `server/colors.py`: constructor to hex colour map.
- `web/index.html`, `web/css/app.css`, `web/js/{main,router,store,api,motion}.js`, `web/js/views/{home,seasons,driver,team,circuits,race,records}.js`
- `tests/test_etl.py`, `tests/test_api.py`

### Task 1: Environment and ETL
**Files:** Create `pyproject.toml`, `etl/build_parquet.py`, `tests/test_etl.py`
**Interfaces:** Produces `build(src: Path, out: Path) -> None` writing `races, results, drivers, constructors, circuits, status, driver_standings, constructor_standings, qualifying, lap_times, pit_stops, sprint_results` plus `driver_career`.
- [ ] Run `uv venv --python 3.15; uv add polars fastapi granian orjson pytest httpx`. Expected: all install. If any has no 3.15 wheel, STOP and report to the user.
- [ ] Write `test_build_creates_parquet_with_nulls`: after `build`, `drivers.parquet` has 835 rows and `drivers['code']` has 727 nulls (no `\N` strings); `lap_times` has 639293 rows; `results.milliseconds` is numeric.
- [ ] Run the test: FAIL. Implement `build` with `pl.read_csv(null_values=['\\N'])`; run the test: PASS.
- [ ] Add `driver_career` (wins, podiums, poles, points, seasons per driver) with a test: Hamilton's wins ≥ 100.

### Task 2: Data store and API core
**Files:** Create `server/data.py`, `server/app.py`, `server/colors.py`, `tests/test_api.py`
**Interfaces:** Produces `load(path: Path) -> Store`; `create_app(store: Store) -> FastAPI`; routes `GET /api/seasons`, `/api/seasons/{year}/standings`, `/api/seasons/{year}/progression`, `/api/seasons/{year}/races`, `/api/latest`.
- [ ] Tests (FastAPI `TestClient`): `/api/seasons` has 77 entries; `/api/seasons/2021/standings` driver P1 is Verstappen; `/api/seasons/1800/standings` returns 404; `/api/latest` returns the last race that has results.
- [ ] Run (FAIL); implement with `orjson` responses; run (PASS).

### Task 3: Profiles, circuits, race detail, records endpoints
**Files:** Modify `server/app.py`; extend `tests/test_api.py`
**Interfaces:** Produces `/api/drivers`, `/api/drivers/{id}`, `/api/drivers/compare?a=&b=`, `/api/teams/{id}`, `/api/circuits`, `/api/races/{id}` (results, qualifying, laps, pits), `/api/records`.
- [ ] Tests: driver 1 profile has `wins`; `compare` returns both drivers; a 1950 race has `laps == []` and `pits == []`; a 2021 race has laps; `/api/records` has `most_wins[0]` equal to Hamilton; an unknown id returns 404.
- [ ] Run (FAIL); implement; run (PASS).

### Task 4: Front-end shell, Home, Seasons
**Files:** Create `web/index.html`, `web/css/app.css`, `web/js/{main,router,store,api,motion}.js`, `web/js/views/{home,seasons}.js`, `web/vendor/*`
**Interfaces:** Produces the `store` (`get/set/subscribe`), `router` (hash routes `#/`, `#/season/:year`, ...), and `motion.reveal(el)` / `motion.countUp(el, n)` (GSAP) for later views.
- [ ] Vendor GSAP, ScrollTrigger, ECharts and Leaflet into `web/vendor/`.
- [ ] Build the shell (nav, dark theme), Home (hero, top-10 count-up, progression chart, latest race) and Seasons (year selector re-renders standings/calendar with animated transitions).
- [ ] Verify: `uv run granian server.app:app`, load `http://127.0.0.1:8000`, check with `agent-browser` for no console errors and screenshots of Home and Seasons.

### Task 5: Driver, Team, Circuits, Race, Records views
**Files:** Create `web/js/views/{driver,team,circuits,race,records}.js`
- [ ] Driver view with career timeline and a head-to-head compare; team view; Leaflet circuit map; race view (lap-position chart, pit timeline, quali vs finish, empty state for pre-1996); records leaderboards.
- [ ] Verify with `agent-browser`: each route renders without console errors, and a pre-1996 race shows "no data".

### Task 6: Polish and run script
**Files:** Create `run.ps1`, `README.md`
- [ ] Add `prefers-reduced-motion` handling, responsive layout, and a `run.ps1` that builds Parquet if missing and starts Granian.
- [ ] Run all tests (`uv run pytest`): PASS. Walk through all views in the browser.

## Self-Review
Spec coverage: ETL (T1), the API for all six views (T2-3), the animated reactive UI (T4-5), and reduced-motion/offline (T4, T6). The type names match across tasks.
