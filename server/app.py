from pathlib import Path

import orjson
from fastapi import FastAPI, Response
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from .data import NotFound, Store, load

ROOT = Path(__file__).resolve().parent.parent


class ORJSON(Response):
    media_type = "application/json"

    def render(self, content) -> bytes:
        return orjson.dumps(content, option=orjson.OPT_SERIALIZE_NUMPY)


def create_app(store: Store) -> FastAPI:
    app = FastAPI(title="F1 Dashboard", default_response_class=ORJSON)

    @app.exception_handler(NotFound)
    async def _nf(_, e: NotFound):
        return JSONResponse({"error": "not found", "detail": str(e)}, status_code=404)

    @app.get("/api/seasons")
    def seasons():
        return store.seasons()

    @app.get("/api/seasons/{year}/standings")
    def standings(year: int):
        return store.standings(year)

    @app.get("/api/seasons/{year}/progression")
    def progression(year: int, top: int = 10):
        return store.progression(year, max(1, min(top, 25)))

    @app.get("/api/seasons/{year}/races")
    def races(year: int):
        return store.season_races(year)

    @app.get("/api/latest")
    def latest():
        return store.latest()

    @app.get("/api/races/{rid}")
    def race(rid: int):
        return store.race(rid)

    @app.get("/api/drivers")
    def drivers(q: str | None = None):
        return store.driver_list(q)

    # must be registered before /api/drivers/{did}
    @app.get("/api/drivers/compare")
    def compare(a: int, b: int):
        return store.compare(a, b)

    @app.get("/api/drivers/{did}")
    def driver(did: int):
        return store.driver(did)

    @app.get("/api/teams")
    def teams(q: str | None = None):
        return store.team_list(q)

    @app.get("/api/teams/{cid}")
    def team(cid: int):
        return store.team(cid)

    @app.get("/api/circuits")
    def circuits():
        return store.circuit_list()

    @app.get("/api/records")
    def records():
        return store.records()

    web = ROOT / "web"
    if web.exists():
        app.mount("/", StaticFiles(directory=web, html=True), name="web")
    return app


def _default():
    return create_app(load(ROOT / "data" / "parquet"))


# `granian server.app:app`
app = _default() if (ROOT / "data" / "parquet").exists() else None
