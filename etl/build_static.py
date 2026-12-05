"""Export static SPA + JSON API to `dist/` for GitHub Pages.
Usage: uv run python -m etl.build_static
"""
import shutil
from pathlib import Path

import orjson

from server.data import Store, load

ROOT = Path(__file__).resolve().parent.parent


def _dump(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(orjson.dumps(data, option=orjson.OPT_SERIALIZE_NUMPY))


def build_static(pq: Path = ROOT / "data" / "parquet", out: Path = ROOT / "dist") -> None:
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(ROOT / "web", out)
    (out / ".nojekyll").write_text("", encoding="utf-8")

    s: Store = load(pq)
    api = out / "api"

    _dump(api / "seasons.json", s.seasons())
    _dump(api / "latest.json", s.latest())
    _dump(api / "drivers.json", s.driver_list())
    _dump(api / "teams.json", s.team_list())
    _dump(api / "circuits.json", s.circuit_list())
    _dump(api / "records.json", s.records())

    for y in s.years:
        yd = api / "seasons" / str(y)
        _dump(yd / "standings.json", s.standings(y))
        _dump(yd / "progression.json", s.progression(y))
        _dump(yd / "races.json", s.season_races(y))

    for did in s.drivers["driverId"].to_list():
        _dump(api / "drivers" / f"{did}.json", s.driver(did))

    for cid in s.constructors["constructorId"].to_list():
        _dump(api / "teams" / f"{cid}.json", s.team(cid))

    for rid in s.races["raceId"].to_list():
        _dump(api / "races" / f"{rid}.json", s.race(rid))


if __name__ == "__main__":
    build_static()
    print("static site written to", ROOT / "dist")
