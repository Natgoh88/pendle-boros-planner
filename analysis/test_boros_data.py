import io
import json
import zipfile

import pandas as pd
import pytest

from boros_data import load, settlement_average


def _zip(files: dict[str, bytes]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        for name, data in files.items():
            zf.writestr(name, data)
    return buf.getvalue()


def _ndjson(rows):
    return "\n".join(json.dumps(r) for r in rows).encode()


def test_reads_nested_folder_zip(tmp_path):
    inner = _zip({"2025-09.ndjson": _ndjson([
        {"timestamp": 1757030400, "settlementApr": 0.10},
        {"timestamp": 1757001600, "settlementApr": 0.08},
    ])})
    outer = _zip({"settlement/market-1/2025-09.ndjson.zip": inner})
    (tmp_path / "settlement.zip").write_bytes(outer)

    df = load(tmp_path)

    assert len(df) == 2
    assert df["time"].is_monotonic_increasing
    assert df["settlementApr"].tolist() == [0.08, 0.10]


def test_settlement_average_skips_pre_first_settlement_zeros():
    df = pd.DataFrame({
        "time": pd.to_datetime([0, 8 * 3600, 16 * 3600, 24 * 3600], unit="s", utc=True),
        "settlementApr": [0.0, 0.06, 0.10, 0.20],
    })
    avg = settlement_average(df, "1970-01-01", pd.Timestamp(24 * 3600, unit="s", tz="UTC"))
    assert avg == pytest.approx(0.08)
