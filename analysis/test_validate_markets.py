import io
import json
import zipfile
from copy import deepcopy

import pytest

from validate_markets import (
    INVENTORY_FIELDS,
    build_report,
    check_window,
    inventory_rows,
    metadata_from_api,
    read_archive,
    utc_seconds,
)

NAME = "5-BINANCE-ETHUSDT-26DEC2025"
EXPIRY = utc_seconds("2025-12-26T00:00:00Z")
START = EXPIRY - 14 * 86400
# Synthetic metadata and records for tests, not observed market parameters.
META = {
    "asset": "ETH", "collateral": "ETH", "maturity_utc": "2025-12-26T00:00:00Z",
    "settlement_hours": 8, "settlement_anchor_utc": "2025-12-26T00:00:00Z",
    "max_settlement_delay_seconds": 60, "source": "synthetic test fixture",
    "retrieved_at_utc": "2026-12-15T00:00:00Z",
}


@pytest.fixture
def histories():
    quotes = [{"timestamp": t, "midApr": 0.06, "markApr": -0.01}
              for t in range(START, EXPIRY, 3600)]
    payments = [{"timestamp": t + 30, "settlementApr": 0.0}
                for t in range(START + 8 * 3600, EXPIRY + 1, 8 * 3600)]
    return quotes, payments


def test_complete_window_accepts_zero_negative_and_final_delayed_payment(histories):
    assert len(histories[0]) == 336
    assert len(histories[1]) == 42
    assert check_window(NAME, histories[0], histories[1], META, 14)[0] == "usable"


@pytest.mark.parametrize("change", ["hour_gap", "duplicate_quote", "bad_rate", "missing_payment",
                                    "duplicate_payment", "late_payment", "off_hour", "off_schedule"])
def test_broken_window_excluded(histories, change):
    quotes, payments = histories
    if change == "hour_gap":
        quotes.pop(10)
    if change == "duplicate_quote":
        quotes.append(dict(quotes[10]))
    if change == "bad_rate":
        quotes[10]["markApr"] = float("nan")
    if change == "missing_payment":
        payments.pop(10)
    if change == "duplicate_payment":
        payments.append(dict(payments[10]))
    if change == "late_payment":
        payments[-1]["timestamp"] += 60
    if change == "off_hour":
        quotes[10]["timestamp"] += 1
    if change == "off_schedule":
        payments[10]["timestamp"] += 60
    assert check_window(NAME, quotes, payments, META, 14)[0] == "excluded"


def test_missing_metadata_and_invalid_timestamps_are_pending(histories):
    assert check_window(NAME, histories[0], histories[1], {}, 14)[0] == "pending"
    histories[0][0]["timestamp"] = "not-a-time"
    assert check_window(NAME, histories[0], histories[1], META, 14)[0] == "pending"


@pytest.mark.parametrize("key,value", [
    ("settlement_hours", 0), ("max_settlement_delay_seconds", -1),
    ("maturity_utc", "2025-12-26"), ("maturity_utc", "2025-12-25T00:00:00Z"),
    ("maturity_utc", "2025-12-26T00:30:00Z"), ("source", " "),
])
def test_bad_metadata_pending(histories, key, value):
    meta = deepcopy(META)
    meta[key] = value
    assert check_window(NAME, histories[0], histories[1], meta, 14)[0] == "pending"


def test_short_history_does_not_exclude_all_entries(histories):
    rows = list(build_report({NAME: histories[0]}, {NAME: histories[1]}, {"5": META}))
    assert [(r["lookback_days"], r["status"]) for r in rows] == [
        (60, "excluded"), (30, "excluded"), (14, "usable")]


def test_cutoff_spread_missing_and_empty(histories):
    assert check_window("251-BINANCE-ETHUSDT-29JAN2027", [], [], {}, 14)[0] == "excluded"
    spread = "232-HYPERLIQUID-ETH-GATE-ETHUSDT-27NOV2026"
    assert check_window(spread, histories[0], histories[1], {}, 14)[0] == "pending"
    assert check_window(NAME, None, histories[1], {}, 14)[0] == "excluded"
    assert check_window(NAME, [], histories[1], {}, 14)[0] == "excluded"


def test_delayed_payment_at_entry_is_not_part_of_holding_window(histories):
    histories[1].insert(0, {"timestamp": START + 30, "settlementApr": 0.20})
    assert check_window(NAME, histories[0], histories[1], META, 14)[0] == "usable"


@pytest.mark.parametrize("folder", [NAME, "176-HYPERLIQUID-xyzSKHX-5AUG2026"])
def test_empty_monthly_zip_still_discovers_market(tmp_path, folder):
    empty = io.BytesIO()
    with zipfile.ZipFile(empty, "w") as inner:
        inner.writestr("2025-11.ndjson", "")
    path = tmp_path / "market-data.zip"
    with zipfile.ZipFile(path, "w") as outer:
        outer.writestr(folder + "/2025-11.ndjson.zip", empty.getvalue())
    assert read_archive(path) == {folder: []}


def test_nested_archives_preserve_zero_rates(tmp_path):
    payload = io.BytesIO()
    with zipfile.ZipFile(payload, "w") as inner:
        inner.writestr("2025-11.ndjson", json.dumps({"timestamp": START, "settlementApr": 0}))
    path = tmp_path / "settlement.zip"
    with zipfile.ZipFile(path, "w") as outer:
        outer.writestr(NAME + "/2025-11.ndjson.zip", payload.getvalue())
    assert read_archive(path)[NAME][0]["settlementApr"] == 0


def test_extra_late_final_event_is_not_hidden_by_valid_final_payment(histories):
    histories[1].append({"timestamp": EXPIRY + 61, "settlementApr": 0.1})
    assert check_window(NAME, histories[0], histories[1], META, 14)[0] == "excluded"


def test_large_json_integers_do_not_crash_or_impose_a_rate_cap(histories):
    histories[0][0]["markApr"] = 10 ** 400
    histories[0].append({"timestamp": 10 ** 400, "midApr": 0, "markApr": 0})
    assert check_window(NAME, histories[0], histories[1], META, 14)[0] == "usable"


def test_submicrosecond_expiry_is_not_silently_rounded(histories):
    meta = dict(META, maturity_utc="2025-12-26T00:00:00.0000001Z")
    assert check_window(NAME, histories[0], histories[1], meta, 14)[0] == "pending"
    with pytest.raises(ValueError, match="whole seconds"):
        utc_seconds(meta["maturity_utc"])


def api_metadata():
    # Synthetic API-shaped responses, not real historical contract settings.
    markets = {"retrievedAtUtc": "2026-12-15T00:00:00.123Z", "pages": [{"response": {
        "results": [{"marketId": 5, "tokenId": 2,
                     "imData": {"maturity": EXPIRY},
                     "extConfig": {"paymentPeriod": 28800, "maxUpdateDelay": 1},
                     "metadata": {"underlyingSymbol": "ETH"}}]}}]}
    assets = {"response": {"results": [{"tokenId": 2, "symbol": "WETH", "isCollateral": True}]}}
    return metadata_from_api(markets, assets)


def test_api_join_preserves_provenance_and_does_not_misuse_update_delay(histories):
    metadata = api_metadata()
    assert metadata["5"]["collateral"] == "WETH"
    assert metadata["5"]["settlement_hours"] == 8
    assert metadata["5"]["max_settlement_delay_seconds"] == 28799
    assert check_window(NAME, histories[0], histories[1], metadata["5"], 14)[0] == "provisional"


def test_assumed_schedule_defects_need_review_not_final_exclusion(histories):
    metadata = api_metadata()
    histories[1].pop(10)
    report = list(build_report({NAME: histories[0]}, {NAME: histories[1]}, metadata))
    assert report[-1]["status"] == "pending"
    assert report[-1]["assumptions"]
    reason = report[-1]["reason"]
    assert isinstance(reason, str)
    assert "expected=42, observed=41, missing=1" in reason
    assert "first_missing_utc=2025-12-15T16:00:00+00:00" in reason


def test_inventory_includes_passing_windows_and_excludes_cutoff(histories):
    metadata = api_metadata()
    future = "251-BINANCE-ETHUSDT-29JAN2027"
    report = list(build_report({NAME: histories[0], future: []}, {NAME: histories[1], future: []}, metadata))
    inventory = list(inventory_rows(report, metadata))
    assert tuple(inventory[0]) == INVENTORY_FIELDS
    assert inventory[0]["included"] == "true"
    assert inventory[0]["exclusion_reason"] == ""
    assert inventory[1]["included"] == "false"
    assert inventory[1]["exclusion_reason"] == "maturity date after 2026-11-30 cutoff"


def test_inventory_spread_exclusion_and_other_pending():
    reason = "two-venue or unrecognised market type; needs method approval"
    report = [
        {"market_name": "232-HYPERLIQUID-ETH-GATE-ETHUSDT-27NOV2026",
         "status": "pending", "reason": reason},
        {"market_name": "999-UNKNOWN-MARKET-EXTRA-27NOV2026",
         "status": "pending", "reason": reason},
    ]
    spread, unknown = list(inventory_rows(report, {}))
    assert spread["included"] == "false"
    assert spread["exclusion_reason"] == "two-venue market, method not applicable"
    assert unknown["included"] == "pending"
