import io
import json
import zipfile

import pytest

from download import folder_files, matured_markets, save_folder
from validate_markets import read_archive

MARKET = "3-BINANCE-ETHUSDT-26SEP2025"


def monthly_zip(record):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("2025-09.ndjson", json.dumps(record) + "\n")
    return buffer.getvalue()


def test_saved_folder_is_readable_by_the_backtest(tmp_path):
    data = monthly_zip({"timestamp": 0, "settlementApr": 0.05})
    listing = [
        {"path": f"settlement/{MARKET}/2025-09.ndjson.zip", "size": len(data)},
        {"path": f"market-data/{MARKET}/2025-09.ndjson.zip", "size": 1},
    ]
    dest = tmp_path / "settlement.zip"
    assert save_folder("settlement", listing, dest, lambda path: data) == 1
    groups = read_archive(dest)
    assert list(groups) == [MARKET]
    assert groups[MARKET][0]["settlementApr"] == 0.05


def test_short_download_is_refused(tmp_path):
    listing = [{"path": f"settlement/{MARKET}/2025-09.ndjson.zip", "size": 10}]
    with pytest.raises(ValueError, match="expected 10 bytes, got 3"):
        save_folder("settlement", listing, tmp_path / "settlement.zip", lambda path: b"abc")
    assert not list(tmp_path.iterdir())


def test_empty_folder_is_refused():
    with pytest.raises(ValueError, match="no files listed"):
        folder_files([{"path": "ohlcv/a.zip", "size": 1}], "settlement")


def test_pages_follow_the_resume_token():
    replies = {None: {"results": [{"marketId": 2}], "resumeToken": "a"}, "a": {"results": [{"marketId": 3}]}}
    pages = matured_markets(lambda params: replies[params.get("resumeToken")])
    assert [m["marketId"] for p in pages for m in p["response"]["results"]] == [2, 3]


def test_repeated_token_stops():
    with pytest.raises(ValueError, match="same page token"):
        matured_markets(lambda params: {"results": [{"marketId": 2}], "resumeToken": "a"})
