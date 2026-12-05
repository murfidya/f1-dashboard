# F1 Fan Dashboard: Design

## Intent
A polished, animated dashboard for F1 fans, built on the 15-CSV Ergast-style dataset (1950-2026). Streamlit was rejected because its UI/UX felt generic. The data is converted to Parquet for fast loading.

## Goals
- Views: Home (2026 hero: top-10 standings, latest race, points progression), Seasons (1950+), Driver/Team profiles with head-to-head, Circuit map (78 tracks), Race detail (1996+: lap positions, pit stops, quali vs finish), All-time Records.
- Dark, team-coloured, large type, in the style of the official F1 site.
- Reactive: filters and selections update charts live. GSAP drives page transitions, number count-ups, staggered reveals, scroll effects and chart enter animations.
- Python 3.15 stack with Rust-backed libraries (Polars, Granian, orjson).

## Non-goals / anti-goals
- No Streamlit, no Node/React build step.
- No driver photos (not in the data).
- No live timing or external API calls.
- Must not look like a generic template.

## Constraints
- Rust toolchain is not installed and will not be needed: Rust comes via Python libraries (Polars, Granian, orjson). Python 3.15 (installed, via `py`) with `uv`. Wheel availability for 3.15 must be verified first.
- Python 3.9 + pyarrow also present but unused. Project is not a git repo.
- Data quirks: `\N` nulls; lap_times from 1996, pit_stops from 2011, qualifying from 1994; 2026 is a partial season; fastest-lap fields are sparse pre-2000s.

## Approaches
- **A. Python 3.15 + Rust-backed libs (Polars, FastAPI+Granian, orjson) + vanilla HTML/CSS/JS front end (CHOSEN).** No Node and no Rust toolchain; Rust power via libraries.
- B. Rust server + React/Vite. More app-like but needs Node and a second build. Rejected for setup weight.
- C. All-Rust WASM (Leptos/Dioxus). Thin chart/map ecosystem and slow builds. Rejected.

## Architecture
1. `etl/build_parquet.py` (Python, pyarrow/pandas): reads the CSVs, turns `\N` into null, parses times into milliseconds, and writes typed Parquet to `data/parquet/`. It also writes pre-aggregated tables (career stats, season progression, records).
2. `server/` (Python, FastAPI on Granian, Polars): reads the Parquet files at start-up and serves `/api/*` JSON (seasons, standings, progression, drivers, constructors, circuits, race detail, records) plus static files from `web/`.
3. `web/` (vanilla ES modules, no build step): a hash-routed single-page app. GSAP + ScrollTrigger for motion, ECharts for charts, Leaflet for the map. A small reactive store re-renders views on state change.

## Decisions (my calls, to review)
- Team colours are hand-defined per constructor; unknown teams get a neutral colour.
- Libraries are vendored locally so the app works offline.
- Respect `prefers-reduced-motion`.
- Build order: ETL, then server, then Home and Seasons, then Drivers/Teams, Circuits, Race detail and Records.

## Left to the builder
Exact visual design, API shapes, chart choices and the folder layout details.


