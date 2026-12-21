"""Probe local coverage, without certifying launch times or changing inclusion.

Run from analysis/: python probe_lifetime_history.py
Output goes to stdout as JSON. Checks start from observed records, NOT a verified
market launch. Raw inputs are never changed.
"""

import csv
import json
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path

from boros_data import RAW_DIR
from validate_markets import finite, read_archive


def iso(timestamp):
    return datetime.fromtimestamp(timestamp, UTC).isoformat() if timestamp is not None else None


def span_probe(quotes, payments, expiry, period):
    """Inspect observed-span hourly quotes and assumed nominal payment slots."""
    valid_quotes = [r for r in quotes if type(r.get("timestamp")) is int]
    valid_payments = [r for r in payments if type(r.get("timestamp")) is int]
    qt = sorted(r["timestamp"] for r in valid_quotes)
    st = sorted(r["timestamp"] for r in valid_payments)
    result = {
        "quote_records": len(quotes), "settlement_records": len(payments),
        "invalid_quote_timestamps": len(quotes) - len(qt),
        "invalid_settlement_timestamps": len(payments) - len(st),
        "first_quote_utc": iso(qt[0]) if qt else None,
        "last_quote_utc": iso(qt[-1]) if qt else None,
        "first_settlement_event_utc": iso(st[0]) if st else None,
        "last_settlement_event_utc": iso(st[-1]) if st else None,
        "first_settlement_apr_is_zero": (
            min(valid_payments, key=lambda r: r["timestamp"]).get("settlementApr") == 0
            if valid_payments else None
        ),
        "invalid_settlement_aprs": sum(not finite(r.get("settlementApr")) for r in payments),
        "invalid_quote_aprs": sum(
            not finite(r.get("midApr")) or not finite(r.get("markApr")) for r in quotes),
    }
    if not qt or qt[0] >= expiry or qt[0] % 3600 or expiry % 3600:
        return {**result, "span_check": "not_supported_or_empty"}
    start = qt[0]
    # Use an earlier observed event too, if available, to catch a first scheduled
    # payment at the first hourly quote. Neither record certifies market launch.
    payment_start = min(start, st[0]) if st else start
    first_payment = payment_start + (expiry - payment_start) % period
    if first_payment <= payment_start:
        first_payment += period
    expected_payments = set(range(first_payment, expiry + 1, period))
    assigned = Counter(expiry + (t - expiry) // period * period for t in st)
    missing = sorted(expected_payments - assigned.keys())
    duplicates = {t: assigned[t] for t in expected_payments if assigned[t] > 1}
    expected_quotes = set(range(start, expiry, 3600))
    observed_quotes = Counter(t for t in qt if start <= t < expiry)
    quote_gaps = sorted(expected_quotes - observed_quotes.keys())
    off_hour = sum(t % 3600 != 0 for t in observed_quotes)
    duplicate_quotes = sum(count - 1 for count in observed_quotes.values() if count > 1)
    valid = not (
        missing or duplicates or quote_gaps or off_hour or duplicate_quotes
        or result["invalid_quote_timestamps"] or result["invalid_settlement_timestamps"]
        or result["invalid_settlement_aprs"] or result["invalid_quote_aprs"]
    )
    return {
        **result, "span_check": "no_detected_defect_under_assumptions" if valid else "needs_review",
        "observed_span_days": (expiry - start) / 86400,
        "settlement_scan_start_utc": iso(payment_start),
        "expected_settlement_slots": len(expected_payments),
        "missing_settlement_slots": len(missing),
        "duplicate_settlement_slots": len(duplicates),
        "first_missing_settlement_slots_utc": [iso(t) for t in missing[:5]],
        "first_duplicate_settlement_slots_utc": [iso(t) for t in sorted(duplicates)[:5]],
        "settlements_assigned_before_first_quote": sum(n for t, n in assigned.items() if t < start),
        "settlements_assigned_after_expiry": sum(n for t, n in assigned.items() if t > expiry),
        "missing_hourly_quotes": len(quote_gaps),
        "first_missing_hourly_quotes_utc": [iso(t) for t in quote_gaps[:5]],
        "duplicate_hourly_quotes": duplicate_quotes, "off_hour_quote_timestamps": off_hour,
        "last_nominal_settlement_matches_expiry": bool(assigned.get(expiry)),
    }


def probe():
    """Return derived diagnostics for all in-scope inventory markets."""
    with (Path(__file__).parent / "markets.csv").open(encoding="utf-8", newline="") as handle:
        inventory = list(csv.DictReader(handle))
    try:
        with (RAW_DIR / "metadata/markets-matured.json").open(encoding="utf-8") as handle:
            payload = json.load(handle)
    except (OSError, json.JSONDecodeError) as exc:
        raise ValueError("Cannot read saved market metadata for the probe") from exc
    metadata = {str(r["marketId"]): r for page in payload["pages"] for r in page["response"]["results"]}
    quotes = read_archive(RAW_DIR / "market-data.zip")
    payments = read_archive(RAW_DIR / "settlement.zip")
    rows = []
    for market in inventory:
        if market["included"] == "false":
            continue
        name = market["market_name"]
        meta = metadata.get(market["market_id"])
        row = {"market_id": market["market_id"], "market_name": name,
               "verified_launch_evidence": False, "verified_historical_schedule": False,
               "strict_lifetime_certified": False}
        if not meta or len(name.split("-")) != 4:
            rows.append({**row, "span_check": "missing_metadata_or_spread"})
            continue
        expiry, period = meta["imData"]["maturity"], meta["extConfig"]["paymentPeriod"]
        rows.append({**row, "expiry_utc": iso(expiry), "saved_payment_period_seconds": period,
                     **span_probe(quotes.get(name, []), payments.get(name, []), expiry, period)})
    return {
        "scope": "Local files only; no chain/RPC requests or raw-data edits.",
        "limitations": [
            "No explicit launch/creation time or configuration-change history in the inspected saved metadata schema.",
            "Quotes checked from first quote; settlements from earlier of first quote/event; neither is an authoritative launch time.",
            "Saved paymentPeriod assumed constant; events assigned to preceding expiry-anchored boundary.",
            "No-detected-defect is not strict lifetime certification; gaps can also reflect different update semantics.",
        ],
        "saved_metadata_fields": sorted({k for r in metadata.values() for k in r}),
        "saved_metadata_nested_fields": {
            section: sorted({k for r in metadata.values() for k in r.get(section, {})})
            for section in ("imData", "metadata", "extConfig", "config", "data")
        },
        "quote_record_fields": sorted({k for rs in quotes.values() for r in rs for k in r if k != "_source"}),
        "settlement_record_fields": sorted({k for rs in payments.values() for r in rs for k in r if k != "_source"}),
        "summary": dict(Counter(r["span_check"] for r in rows)),
        "market_count": len(rows), "markets": rows,
    }


if __name__ == "__main__":
    print(json.dumps(probe(), indent=2, allow_nan=False))
