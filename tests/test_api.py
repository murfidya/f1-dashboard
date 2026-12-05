from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from server.app import create_app
from server.data import load

PQ = Path(__file__).resolve().parent.parent / "data" / "parquet"


@pytest.fixture(scope="session")
def client():
    return TestClient(create_app(load(PQ)))


def test_seasons(client):
    s = client.get("/api/seasons").json()
    assert len(s) == 77
    assert s[0]["year"] == 2026  # newest first


def test_standings_2021(client):
    r = client.get("/api/seasons/2021/standings").json()
    assert r["drivers"][0]["surname"] == "Verstappen"
    assert r["drivers"][0]["position"] == 1
    assert r["constructors"][0]["name"] == "Mercedes"
    assert r["drivers"][0]["color"].startswith("#")


def test_unknown_year_404(client):
    assert client.get("/api/seasons/1800/standings").status_code == 404
    assert client.get("/api/seasons/1800/races").status_code == 404


def test_progression(client):
    p = client.get("/api/seasons/2021/progression").json()
    assert len(p["races"]) == 22
    assert len(p["series"][0]["points"]) == 22


def test_latest_has_results(client):
    r = client.get("/api/latest").json()
    assert r["race"]["year"] == 2026
    assert len(r["results"]) > 0


def test_driver_profile_and_compare(client):
    d = client.get("/api/drivers/1").json()
    assert d["driver"]["driverId"] == 1 and "wins" in d["career"]
    c = client.get("/api/drivers/compare?a=1&b=830").json()
    assert c["a"]["driver"]["driverId"] == 1 and c["b"]["driver"]["driverId"] == 830
    assert "head_to_head" in c
    assert client.get("/api/drivers/9999999").status_code == 404


def test_drivers_search_list(client):
    r = client.get("/api/drivers?q=hamilton").json()
    assert any(x["forename"] == "Lewis" for x in r)


def test_team_profile(client):
    t = client.get("/api/teams/6").json()  # Ferrari
    assert t["team"]["name"] == "Ferrari" and t["wins"] > 200
    assert client.get("/api/teams/999999").status_code == 404


def test_circuits(client):
    c = client.get("/api/circuits").json()
    assert len(c) == 78 and "lat" in c[0] and "races" in c[0]


def test_old_race_has_no_lap_data(client):
    r = client.get("/api/races/1").json()  # 1950 British GP
    assert r["laps"] == {"laps": 0, "series": []} and r["pits"] == []
    assert len(r["results"]) > 0


def test_modern_race_has_laps_pits_quali(client):
    rid = client.get("/api/seasons/2021/races").json()[0]["raceId"]
    r = client.get(f"/api/races/{rid}").json()
    assert r["laps"]["laps"] > 50 and len(r["laps"]["series"]) >= 15
    assert len(r["pits"]) > 0 and len(r["qualifying"]) > 0
    assert client.get("/api/races/99999999").status_code == 404


def test_season_races_sorted(client):
    r = client.get("/api/seasons/2023/races").json()
    rounds = [x["round"] for x in r]
    assert rounds == sorted(rounds)


def test_driver_midseason_team_order(client):
    # Max Verstappen (831) started 2016 at Toro Rosso and finished at Red Bull
    d = client.get("/api/drivers/831").json()
    s2016 = next(s for s in d["seasons"] if s["year"] == 2016)
    assert s2016["team"] == "Red Bull"


def test_race_sprint_and_practice(client):
    r = client.get("/api/races/1127").json()
    assert len(r["sprint"]) > 0 and len(r["practice"]) > 0
    r_old = client.get("/api/races/1").json()
    assert r_old["sprint"] == [] and r_old["practice"] == []


def test_driver_and_team_lists_have_qol_fields(client):
    ds = client.get("/api/drivers").json()
    assert len(ds) == 835
    assert {"titles", "entries", "active_2026"} <= set(ds[0].keys())
    ts = client.get("/api/teams").json()
    assert len(ts) > 100
    assert {"titles", "active_2026"} <= set(ts[0].keys())


def test_records(client):
    r = client.get("/api/records").json()
    assert r["driver_wins"][0]["surname"] == "Hamilton"
    assert r["driver_titles"][0]["titles"] >= 7
    assert len(r["team_wins"]) > 0
