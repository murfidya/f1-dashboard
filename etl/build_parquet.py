"""CSV -> cleaned Parquet + aggregates.
Source: https://www.kaggle.com/datasets/samuelpombourcq/formula-1-world-championship-1950-2026
Usage:  uv run python -m etl.build_parquet
"""
from pathlib import Path

import polars as pl

TABLES = [
    "races", "results", "drivers", "constructors", "circuits", "status",
    "driver_standings", "constructor_standings", "constructor_results",
    "qualifying", "lap_times", "pit_stops", "sprint_results", "seasons",
    "practice_sessions",
]


def _read(src: Path, name: str) -> pl.DataFrame:
    return pl.read_csv(src / f"{name}.csv", null_values=["\\N"], infer_schema_length=20000)


def build(src: Path, out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    frames = {t: _read(src, t) for t in TABLES}
    for name, df in frames.items():
        df.write_parquet(out / f"{name}.parquet", compression="zstd")

    res = frames["results"].join(frames["races"].select("raceId", "year"), on="raceId")
    career = (
        res.group_by("driverId")
        .agg(
            (pl.col("positionOrder") == 1).sum().alias("wins"),
            (pl.col("positionOrder") <= 3).sum().alias("podiums"),
            (pl.col("grid") == 1).sum().alias("poles"),
            pl.col("points").sum().alias("points"),
            pl.col("year").n_unique().alias("seasons"),
            pl.col("year").min().alias("first_year"),
            pl.col("year").max().alias("last_year"),
            pl.len().alias("entries"),
        )
        .join(frames["drivers"].select("driverId", "forename", "surname", "code", "nationality"), on="driverId")
    )
    career.write_parquet(out / "driver_career.parquet", compression="zstd")


if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    build(root, root / "data" / "parquet")
    print("parquet written to", root / "data" / "parquet")
