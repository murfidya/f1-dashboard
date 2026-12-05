from pathlib import Path

import polars as pl
import pytest

from etl.build_parquet import build

ROOT = Path(__file__).resolve().parent.parent


@pytest.fixture(scope="session")
def out(tmp_path_factory):
    o = tmp_path_factory.mktemp("pq")
    build(ROOT, o)
    return o


def test_build_creates_parquet_with_nulls(out):
    d = pl.read_parquet(out / "drivers.parquet")
    assert d.height == 835
    assert d["code"].null_count() == 727
    assert pl.read_parquet(out / "lap_times.parquet").height == 639293
    assert pl.read_parquet(out / "results.parquet")["milliseconds"].dtype.is_numeric()


def test_driver_career(out):
    c = pl.read_parquet(out / "driver_career.parquet")
    h = c.filter((pl.col("surname") == "Hamilton") & (pl.col("forename") == "Lewis")).row(0, named=True)
    assert h["wins"] >= 100
    assert {"driverId", "wins", "podiums", "poles", "points", "seasons"} <= set(c.columns)


def test_update_from_zip(tmp_path):
    import zipfile
    from etl.build_parquet import TABLES
    from etl.update_data import update_from_zip

    zpath = tmp_path / "f1.zip"
    with zipfile.ZipFile(zpath, "w") as zf:
        for t in TABLES:
            zf.write(ROOT / f"{t}.csv", arcname=f"{t}.csv")

    pq_out = tmp_path / "pq"
    update_from_zip(zpath, pq_out)
    assert (pq_out / "drivers.parquet").exists()
    assert (pq_out / "driver_career.parquet").exists()
