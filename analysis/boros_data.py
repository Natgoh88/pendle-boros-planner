"""Load Boros historical exports into pandas.

Boros publishes NDJSON files, zipped, one per market per month. The site also
offers "Download folder as ZIP", which gives a zip that contains more zips.
This module reads any of those shapes so the notebook doesn't have to care.

Docs: https://docs.pendle.finance/boros-dev/Backend/historical-data
"""

from __future__ import annotations

import io
import json
import zipfile
from pathlib import Path
from typing import Iterator

import pandas as pd

RAW_DIR = Path(__file__).parent / "data" / "raw"


def _records_from_bytes(name: str, data: bytes, origin: str) -> Iterator[dict]:
    """Yield JSON records from a .ndjson file or a (possibly nested) .zip."""
    if name.endswith(".zip"):
        with zipfile.ZipFile(io.BytesIO(data)) as zf:
            for info in zf.infolist():
                if info.is_dir():
                    continue
                yield from _records_from_bytes(
                    info.filename, zf.read(info), f"{origin}/{info.filename}"
                )
    elif name.endswith(".ndjson") or name.endswith(".jsonl"):
        for line in data.decode("utf-8").splitlines():
            line = line.strip()
            if line:
                record = json.loads(line)
                record["_source"] = origin
                yield record


def iter_records(path: Path) -> Iterator[dict]:
    """Yield every record from one file or every file under a folder."""
    path = Path(path)
    files = sorted(p for p in path.rglob("*") if p.is_file()) if path.is_dir() else [path]
    for f in files:
        yield from _records_from_bytes(f.name, f.read_bytes(), str(f))


def load(path: Path) -> pd.DataFrame:
    """Load records into a DataFrame with a UTC `time` column, sorted by time."""
    df = pd.DataFrame(list(iter_records(path)))
    if df.empty:
        return df
    if "timestamp" in df.columns:
        df["time"] = pd.to_datetime(df["timestamp"], unit="s", utc=True)
        df = df.sort_values("time").reset_index(drop=True)
    return df


def _utc(value) -> pd.Timestamp:
    """Treat naive times as UTC, which is what every Boros export uses."""
    ts = pd.Timestamp(value)
    return ts.tz_localize("UTC") if ts.tzinfo is None else ts.tz_convert("UTC")


def settlement_average(settlements: pd.DataFrame, start, end) -> float:
    """Average settled APR from start (inclusive) to end (exclusive).

    Settlements are equally spaced within a market, so a plain mean is the
    time-weighted average. Rates are decimals (0.07 = 7%).
    """
    start, end = _utc(start), _utc(end)
    mask = (settlements["time"] >= start) & (settlements["time"] < end)
    window = settlements.loc[mask & (settlements["settlementApr"] != 0), "settlementApr"]
    if window.empty:
        raise ValueError("No settlements in that window")
    return float(window.mean())
