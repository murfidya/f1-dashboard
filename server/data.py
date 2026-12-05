"""Loads Parquet into Polars frames and answers every query the API needs."""
from pathlib import Path

import polars as pl

from .colors import color_for


class NotFound(Exception):
    pass


def _rows(df: pl.DataFrame) -> list[dict]:
    return df.to_dicts()


class Store:
    def __init__(self, path: Path):
        rd = lambda n: pl.read_parquet(path / f"{n}.parquet")
        self.races = rd("races")
        self.results = rd("results")
        self.drivers = rd("drivers").with_columns(
            (pl.col("forename") + " " + pl.col("surname")).alias("name")
        )
        self.constructors = rd("constructors")
        self.circuits = rd("circuits")
        self.status = rd("status")
        self.dstand = rd("driver_standings")
        self.cstand = rd("constructor_standings")
        self.quali = rd("qualifying")
        self.laps = rd("lap_times")
        self.pits = rd("pit_stops")
        self.sprint = rd("sprint_results")
        self.practice = rd("practice_sessions")
        self.career = rd("driver_career")
        self._prepare()

    def _prepare(self):
        self.constructors = self.constructors.with_columns(
            pl.col("constructorRef").map_elements(color_for, return_dtype=pl.String).alias("color")
        )
        self.races = self.races.sort("date")
        # races that actually have results
        self.raced = set(self.results["raceId"].unique().to_list())
        rr = self.races.filter(pl.col("raceId").is_in(list(self.raced)))
        # final round (with standings) per year
        has_st = set(self.dstand["raceId"].unique().to_list())
        self.final_race = {
            y: rid
            for y, rid in rr.filter(pl.col("raceId").is_in(list(has_st)))
            .group_by("year").agg(pl.col("raceId").sort_by("round").last())
            .iter_rows()
        }
        self.years = sorted(self.races["year"].unique().to_list(), reverse=True)
        # race results enriched
        self.res = (
            self.results.join(self.races.select("raceId", "year", "round", "date"), on="raceId")
            .join(self.drivers.select("driverId", "name", "surname", "code", "forename"), on="driverId")
            .join(self.constructors.select("constructorId", pl.col("name").alias("team"), "constructorRef", "color"), on="constructorId")
            .join(self.status, on="statusId", how="left")
        )
        # champion per year
        champ = (
            self.dstand.filter(pl.col("raceId").is_in(list(self.final_race.values())) & (pl.col("position") == 1))
            .join(self.races.select("raceId", "year"), on="raceId")
            .select("year", "driverId")
        )
        self.champions = champ
        cchamp = (
            self.cstand.filter(pl.col("raceId").is_in(list(self.final_race.values())) & (pl.col("position") == 1))
            .join(self.races.select("raceId", "year"), on="raceId")
            .select("year", "constructorId")
        )
        self.cchampions = cchamp

    # ---------- helpers ----------
    def _team_of(self, year: int) -> pl.DataFrame:
        """Last constructor each driver raced for in `year`."""
        return (
            self.res.filter(pl.col("year") == year)
            .sort("date")
            .group_by("driverId", maintain_order=True)
            .agg(pl.col("constructorId").last(), pl.col("team").last(), pl.col("color").last())
        )

    def _need_year(self, year: int):
        if year not in self.years:
            raise NotFound(f"year {year}")

    # ---------- seasons ----------
    def seasons(self) -> list[dict]:
        out = []
        for y in self.years:
            n = self.races.filter(pl.col("year") == y).height
            champ = self.champions.filter(pl.col("year") == y)
            name = None
            if champ.height:
                name = self.drivers.filter(pl.col("driverId") == champ["driverId"][0])["name"][0]
            out.append({"year": y, "races": n, "champion": name,
                        "complete": y in self.final_race and self.final_race[y] == self.last_race_id(y)})
        return out

    def last_race_id(self, year: int) -> int:
        return self.races.filter(pl.col("year") == year).sort("round")["raceId"][-1]

    def standings(self, year: int) -> dict:
        self._need_year(year)
        rid = self.final_race.get(year)
        if rid is None:
            return {"year": year, "drivers": [], "constructors": []}
        teams = self._team_of(year)
        d = (
            self.dstand.filter(pl.col("raceId") == rid)
            .join(self.drivers.select("driverId", "forename", "surname", "code", "name", "nationality"), on="driverId")
            .join(teams, on="driverId", how="left")
            .with_columns(pl.col("color").fill_null("#8a8f98"))
            .sort(pl.col("position").fill_null(999), "points", descending=[False, True])
            .select("position", "driverId", "forename", "surname", "name", "code", "nationality",
                    "points", "wins", "constructorId", "team", "color")
        )
        c = (
            self.cstand.filter(pl.col("raceId") == rid)
            .join(self.constructors.select("constructorId", "name", "nationality", "color"), on="constructorId")
            .sort(pl.col("position").fill_null(999), "points", descending=[False, True])
            .select("position", "constructorId", "name", "nationality", "points", "wins", "color")
        )
        return {"year": year, "drivers": _rows(d), "constructors": _rows(c)}

    def progression(self, year: int, top: int = 10) -> dict:
        self._need_year(year)
        races = self.races.filter((pl.col("year") == year) & pl.col("raceId").is_in(list(self.raced))).sort("round")
        rids = races["raceId"].to_list()
        if not rids:
            return {"year": year, "races": [], "series": []}
        st = self.dstand.filter(pl.col("raceId").is_in(rids))
        final = self.final_race.get(year)
        order = (
            st.filter(pl.col("raceId") == final).sort("points", descending=True).head(top)["driverId"].to_list()
            if final else []
        )
        teams = self._team_of(year)
        series = []
        for did in order:
            pts_by = dict(st.filter(pl.col("driverId") == did).select("raceId", "points").iter_rows())
            run, pts = 0.0, []
            for r in rids:
                run = pts_by.get(r, run)
                pts.append(run)
            drv = self.drivers.filter(pl.col("driverId") == did).row(0, named=True)
            col = teams.filter(pl.col("driverId") == did)
            series.append({"driverId": did, "name": drv["name"], "code": drv["code"] or drv["surname"][:3].upper(),
                           "color": col["color"][0] if col.height else "#8a8f98", "points": pts})
        return {"year": year, "races": [r["name"].replace(" Grand Prix", "") for r in races.iter_rows(named=True)],
                "series": series}

    def season_races(self, year: int) -> list[dict]:
        self._need_year(year)
        r = self.races.filter(pl.col("year") == year).join(
            self.circuits.select("circuitId", pl.col("name").alias("circuit"), "country", "location"), on="circuitId")
        win = (
            self.res.filter(pl.col("positionOrder") == 1)
            .select("raceId", pl.col("name").alias("winner"), pl.col("driverId").alias("winnerId"),
                    pl.col("team").alias("winner_team"), pl.col("color"))
        )
        r = r.join(win, on="raceId", how="left").with_columns(pl.col("winner").is_not_null().alias("has_results")).sort("round")
        return _rows(r.select("raceId", "year", "round", "name", "date", "circuit", "country", "location",
                              "winner", "winnerId", "winner_team", "color", "has_results"))

    def latest(self) -> dict:
        rid = (self.races.filter(pl.col("raceId").is_in(list(self.raced))).sort("date")["raceId"][-1])
        d = self.race(rid)
        return {"race": d["race"], "results": d["results"]}

    # ---------- race ----------
    def race(self, rid: int) -> dict:
        r = self.races.filter(pl.col("raceId") == rid).join(
            self.circuits.select("circuitId", pl.col("name").alias("circuit"), "country", "location"), on="circuitId")
        if not r.height:
            raise NotFound(f"race {rid}")
        info = r.select("raceId", "year", "round", "name", "date", "circuit", "country", "location").row(0, named=True)
        res = (
            self.res.filter(pl.col("raceId") == rid).sort("positionOrder")
            .select("positionOrder", "driverId", "name", "code", "team", "color", "grid", "points", "laps",
                    "time", "fastestLapTime", "rank", pl.col("status"))
        )
        q = (
            self.quali.filter(pl.col("raceId") == rid)
            .join(self.drivers.select("driverId", "name", "code"), on="driverId")
            .join(self.constructors.select("constructorId", pl.col("name").alias("team"), "color"), on="constructorId")
            .sort(pl.col("position").fill_null(99))
            .select("position", "driverId", "name", "code", "team", "color", "q1", "q2", "q3")
        )
        lp = self.laps.filter(pl.col("raceId") == rid)
        series = []
        nlaps = 0
        if lp.height:
            nlaps = lp["lap"].max()
            meta = {d["driverId"]: d for d in res.iter_rows(named=True)}
            for did, g in lp.sort("lap").group_by("driverId", maintain_order=True):
                did = did[0]
                m = meta.get(did, {})
                pos = [None] * nlaps
                ms = [None] * nlaps
                for lap, p, t in g.select("lap", "position", "milliseconds").iter_rows():
                    if 1 <= lap <= nlaps:
                        pos[lap - 1] = p
                        ms[lap - 1] = t
                series.append({"driverId": did, "name": m.get("name"), "code": m.get("code"),
                               "color": m.get("color", "#8a8f98"), "positions": pos, "ms": ms})
        pits = (
            self.pits.filter(pl.col("raceId") == rid)
            .join(self.drivers.select("driverId", "name", "code"), on="driverId")
            .sort("driverId", "stop")
            .select("driverId", "name", "code", "stop", "lap", "milliseconds")
        )
        sprint = (
            self.sprint.filter(pl.col("raceId") == rid)
            .join(self.drivers.select("driverId", "name", "code"), on="driverId")
            .join(self.constructors.select("constructorId", pl.col("name").alias("team"), "color"), on="constructorId")
            .join(self.status, on="statusId", how="left")
            .sort("positionOrder")
            .select("positionOrder", "driverId", "name", "code", "team", "color", "grid", "points", "laps", "time", "fastestLapTime", "status")
        )
        practice = (
            self.practice.filter(pl.col("raceId") == rid)
            .join(self.drivers.select("driverId", "name", "code"), on="driverId")
            .join(self.constructors.select("constructorId", pl.col("name").alias("team"), "color"), on="constructorId")
            .sort("session", "position")
            .select("session", "position", "driverId", "name", "code", "team", "color", "time", "laps")
        )
        return {"race": info, "results": _rows(res), "qualifying": _rows(q),
                "laps": {"laps": nlaps, "series": series}, "pits": _rows(pits),
                "sprint": _rows(sprint), "practice": _rows(practice)}

    # ---------- drivers ----------
    def driver_list(self, q: str | None = None, limit: int | None = None) -> list[dict]:
        tcount = self.champions.group_by("driverId").agg(pl.len().alias("titles"))
        latest_y = self.years[0]
        c = (
            self.drivers.select("driverId", "forename", "surname", "code", "nationality")
            .join(self.career.select("driverId", "wins", "podiums", "poles", "points", "seasons", "entries", "first_year", "last_year"), on="driverId", how="left")
            .join(tcount, on="driverId", how="left")
            .with_columns(
                pl.col("wins", "podiums", "poles", "seasons", "entries", "titles").fill_null(0),
                pl.col("points").fill_null(0.0),
                (pl.col("last_year") == latest_y).fill_null(False).alias("active_2026"),
            )
            .sort("wins", "points", descending=True)
        )
        if q:
            ql = q.lower()
            c = c.filter((pl.col("forename") + " " + pl.col("surname")).str.to_lowercase().str.contains(ql, literal=True))
        if limit:
            c = c.head(limit)
        return _rows(c.select("driverId", "forename", "surname", "code", "nationality",
                              "wins", "podiums", "poles", "points", "titles", "entries", "seasons", "first_year", "last_year", "active_2026"))

    def _need_driver(self, did: int) -> dict:
        d = self.drivers.filter(pl.col("driverId") == did)
        if not d.height:
            raise NotFound(f"driver {did}")
        return d.row(0, named=True)

    def driver(self, did: int) -> dict:
        d = self._need_driver(did)
        c = self.career.filter(pl.col("driverId") == did)
        career = c.row(0, named=True) if c.height else {}
        titles = self.champions.filter(pl.col("driverId") == did)["year"].sort().to_list()
        per = (
            self.res.filter(pl.col("driverId") == did)
            .sort("date", "round")
            .group_by("year")
            .agg(pl.col("points").sum().alias("points"),
                 (pl.col("positionOrder") == 1).sum().alias("wins"),
                 (pl.col("positionOrder") <= 3).sum().alias("podiums"),
                 pl.len().alias("races"),
                 pl.col("team").last().alias("team"), pl.col("color").last().alias("color"))
            .sort("year")
        )
        fin = {y: p for y, p in self.dstand.filter(pl.col("driverId") == did)
               .join(self.races.select("raceId", "year"), on="raceId")
               .filter(pl.col("raceId").is_in(list(self.final_race.values())))
               .select("year", "position").iter_rows()}
        seasons = [{**s, "position": fin.get(s["year"])} for s in per.iter_rows(named=True)]
        races = self.res.filter(pl.col("driverId") == did).select("raceId", "positionOrder", "grid").rows()
        return {"driver": {k: d[k] for k in ("driverId", "forename", "surname", "name", "code", "number", "dob", "nationality", "url")},
                "career": {k: career.get(k) for k in ("wins", "podiums", "poles", "points", "seasons", "entries", "first_year", "last_year")},
                "titles": titles, "seasons": seasons, "races": races}

    def compare(self, a: int, b: int) -> dict:
        pa, pb = self.driver(a), self.driver(b)
        ra = self.res.filter(pl.col("driverId") == a).select("raceId", pl.col("positionOrder").alias("pa"), pl.col("grid").alias("ga"))
        rb = self.res.filter(pl.col("driverId") == b).select("raceId", pl.col("positionOrder").alias("pb"), pl.col("grid").alias("gb"))
        j = ra.join(rb, on="raceId")
        h2h = {"shared_races": j.height,
               "a_ahead_race": int((j["pa"] < j["pb"]).sum()), "b_ahead_race": int((j["pb"] < j["pa"]).sum()),
               "a_ahead_grid": int(((j["ga"] < j["gb"]) & (j["ga"] > 0) & (j["gb"] > 0)).sum()),
               "b_ahead_grid": int(((j["gb"] < j["ga"]) & (j["ga"] > 0) & (j["gb"] > 0)).sum())}
        return {"a": pa, "b": pb, "head_to_head": h2h}

    # ---------- teams ----------
    def team(self, cid: int) -> dict:
        t = self.constructors.filter(pl.col("constructorId") == cid)
        if not t.height:
            raise NotFound(f"team {cid}")
        res = self.res.filter(pl.col("constructorId") == cid)
        per = (
            res.group_by("year")
            .agg(pl.col("points").sum().alias("points"),
                 (pl.col("positionOrder") == 1).sum().alias("wins"),
                 (pl.col("positionOrder") <= 3).sum().alias("podiums"), pl.len().alias("entries"))
            .sort("year")
        )
        titles = self.cchampions.filter(pl.col("constructorId") == cid)["year"].sort().to_list()
        drivers = (res.group_by("driverId", "name").agg(pl.len().alias("races"),
                                                      (pl.col("positionOrder") == 1).sum().alias("wins"))
                   .sort("races", descending=True).head(12))
        return {"team": t.select("constructorId", "name", "nationality", "color", "url").row(0, named=True),
                "wins": int((res["positionOrder"] == 1).sum()),
                "podiums": int((res["positionOrder"] <= 3).sum()),
                "poles": int((res["grid"] == 1).sum()),
                "points": float(res["points"].sum()),
                "titles": titles, "seasons": _rows(per), "drivers": _rows(drivers)}

    def team_list(self, q: str | None = None, limit: int | None = None) -> list[dict]:
        tcount = self.cchampions.group_by("constructorId").agg(pl.len().alias("titles"))
        latest_y = self.years[0]
        w = self.res.group_by("constructorId").agg(
            (pl.col("positionOrder") == 1).sum().alias("wins"),
            pl.col("points").sum().alias("points"),
            pl.len().alias("entries"),
            pl.col("year").min().alias("first_year"),
            pl.col("year").max().alias("last_year"),
        )
        t = (
            self.constructors.join(w, on="constructorId")
            .join(tcount, on="constructorId", how="left")
            .with_columns(
                pl.col("titles").fill_null(0),
                (pl.col("last_year") == latest_y).fill_null(False).alias("active_2026"),
            )
            .sort("wins", "points", descending=True)
        )
        if q:
            t = t.filter(pl.col("name").str.to_lowercase().str.contains(q.lower(), literal=True))
        if limit:
            t = t.head(limit)
        return _rows(t.select("constructorId", "name", "nationality", "color", "wins", "points", "titles", "entries", "first_year", "last_year", "active_2026"))

    # ---------- circuits ----------
    def circuit_list(self) -> list[dict]:
        rc = self.races.filter(pl.col("raceId").is_in(list(self.raced)))
        last = (
            rc.join(self.res.filter(pl.col("positionOrder") == 1).select("raceId", pl.col("name").alias("winner")), on="raceId")
            .sort("date").group_by("circuitId").agg(pl.col("winner").last().alias("last_winner"),
                                                     pl.col("year").last().alias("last_year"),
                                                     pl.len().alias("races"), pl.col("year").min().alias("first_year"))
        )
        c = self.circuits.join(last, on="circuitId", how="left").with_columns(pl.col("races").fill_null(0))
        return _rows(c.select("circuitId", "name", "location", "country", "lat", "lng", "alt", "races",
                              "first_year", "last_year", "last_winner"))

    # ---------- records ----------
    def records(self, n: int = 15) -> dict:
        c = self.career
        def top(col):
            return _rows(c.sort(col, descending=True).head(n).select("driverId", "forename", "surname", "code", col))
        titles = (self.champions.group_by("driverId").agg(pl.len().alias("titles")).sort("titles", descending=True).head(n)
                  .join(self.drivers.select("driverId", "forename", "surname", "code"), on="driverId")
                  .sort("titles", descending=True))
        tw = (self.res.group_by("constructorId").agg((pl.col("positionOrder") == 1).sum().alias("wins"))
              .join(self.constructors.select("constructorId", "name", "color"), on="constructorId")
              .sort("wins", descending=True).head(n))
        ct = (self.cchampions.group_by("constructorId").agg(pl.len().alias("titles"))
              .join(self.constructors.select("constructorId", "name", "color"), on="constructorId")
              .sort("titles", descending=True).head(n))
        return {"driver_wins": top("wins"), "driver_poles": top("poles"), "driver_podiums": top("podiums"),
                "driver_points": top("points"), "driver_titles": _rows(titles),
                "team_wins": _rows(tw), "team_titles": _rows(ct)}


def load(path: Path) -> Store:
    return Store(path)
