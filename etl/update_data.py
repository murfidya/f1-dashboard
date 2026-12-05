"""Download the latest F1 CSVs from Kaggle and rebuild Parquet.
Source: https://www.kaggle.com/datasets/samuelpombourcq/formula-1-world-championship-1950-2026
Usage:  uv run python -m etl.update_data
"""
import tempfile
import zipfile
from pathlib import Path

import httpx

from .build_parquet import build

DATASET = "samuelpombourcq/formula-1-world-championship-1950-2026"
DATASET_URL = f"https://www.kaggle.com/datasets/{DATASET}"
DOWNLOAD_URL = f"https://www.kaggle.com/api/v1/datasets/download/{DATASET}"
ROOT = Path(__file__).resolve().parent.parent


def update_from_zip(zip_path: Path, out: Path) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        with zipfile.ZipFile(zip_path) as zf:
            for member in zf.infolist():
                if member.is_dir() or not member.filename.endswith(".csv"):
                    continue
                target = tmp_dir / Path(member.filename).name
                target.write_bytes(zf.read(member))
        build(tmp_dir, out)


def update(out: Path = ROOT / "data" / "parquet") -> None:
    with tempfile.TemporaryDirectory() as tmp:
        zpath = Path(tmp) / "dataset.zip"
        with httpx.stream("GET", DOWNLOAD_URL, follow_redirects=True, timeout=120) as r:
            r.raise_for_status()
            with zpath.open("wb") as f:
                for chunk in r.iter_bytes():
                    f.write(chunk)
        update_from_zip(zpath, out)


if __name__ == "__main__":
    update()
    print("updated parquet from", DATASET_URL)
