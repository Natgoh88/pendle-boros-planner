"""Find 24-hour mark-APR moves in every market in a local Boros archive.

Rates are decimal annualised APRs, and changes are percentage-point differences.
No network access, forward filling, market cutoff, or outlier removal is used.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from collections import Counter, defaultdict
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path

from boros_data import RAW_DIR
from validate_markets import finite, read_archive, whole_number

HOUR = 3600
DAY = 24 * HOUR
# Alex's hedge is on Binance ETHUSDT, so the planner's shock comes from this group.
PLANNER_GROUP = "-BINANCE-ETHUSDT-"


def iso_utc(timestamp):
    return datetime.fromtimestamp(timestamp, UTC).isoformat().replace("+00:00", "Z")


def scan_market(name, records):
    """Return every unambiguous exact-24h pair plus data-quality counts."""
    by_time = defaultdict(list)
    counts = Counter(invalid_or_off_hour_timestamps=0)
    for record in records:
        timestamp = record.get("timestamp")
        if not whole_number(timestamp) or timestamp % HOUR:
            counts["invalid_or_off_hour_timestamps"] += 1
            continue
        try:
            iso_utc(int(timestamp))
        except (OverflowError, OSError, ValueError):
            counts["invalid_or_off_hour_timestamps"] += 1
            continue
        by_time[int(timestamp)].append(record)
    counts["duplicate_timestamps"] = sum(len(group) > 1 for group in by_time.values())
    counts["invalid_mark_records"] = sum(
        not finite(record.get("markApr")) for group in by_time.values() for record in group
    )
    # Any duplicate timestamp is ambiguous even if its values happen to agree.
    rates = {timestamp: Decimal(str(group[0]["markApr"])) for timestamp, group in by_time.items()
             if len(group) == 1 and finite(group[0].get("markApr"))}
    pairs = []
    for end in sorted(rates):
        start = end - DAY
        if start not in rates:
            continue
        present = sum(start + i * HOUR in rates for i in range(25))
        pairs.append({"market": name, "start_timestamp": start, "end_timestamp": end,
                      "start_rate": rates[start], "end_rate": rates[end],
                      "change": rates[end] - rates[start], "valid_hourly_snapshots": present,
                      "complete": present == 25})
    counts["records"] = len(records)
    counts["usable_unique_hourly_marks"] = len(rates)
    counts["endpoint_pairs"] = len(pairs)
    counts["complete_pairs"] = sum(pair["complete"] for pair in pairs)
    return pairs, dict(counts), rates


def extremes(pairs):
    """Choose one deterministic representative and report number of tied pairs."""
    if not pairs:
        return {}
    result = {}
    for label, key in (("largest_absolute", lambda p: abs(p["change"])),
                       ("largest_increase", lambda p: p["change"]),
                       ("largest_decrease", lambda p: -p["change"])):
        target = max(key(pair) for pair in pairs)
        tied = sorted((p for p in pairs if key(p) == target),
                      key=lambda p: (p["market"], p["start_timestamp"]))
        result[label] = {**tied[0], "tie_count": len(tied)}
    return result


def serialise_pair(pair, rates):
    start, end = pair["start_timestamp"], pair["end_timestamp"]
    return {
        "market": pair["market"], "start_utc": iso_utc(start), "end_utc": iso_utc(end),
        "start_mark_apr_decimal": str(pair["start_rate"]),
        "end_mark_apr_decimal": str(pair["end_rate"]),
        "change_percentage_points": str(pair["change"] * 100),
        "valid_hourly_snapshots": pair["valid_hourly_snapshots"],
        "ties": pair["tie_count"],
        "surrounding_hourly_marks": [
            {"timestamp_utc": iso_utc(t), "mark_apr_decimal": str(rates[t]) if t in rates else None}
            for t in list(range(start - 2 * HOUR, start + 3 * HOUR, HOUR))
            + list(range(end - 2 * HOUR, end + 3 * HOUR, HOUR))
        ],
    }


def scan_archive(path):
    markets = read_archive(path)
    complete, endpoint = [], []
    quality, market_rates = {}, {}
    for name, records in markets.items():
        pairs, counts, rates = scan_market(name, records)
        quality[name], market_rates[name] = counts, rates
        endpoint.extend(pairs)
        complete.extend(pair for pair in pairs if pair["complete"])
    if not complete:
        raise ValueError("no complete 24-hour hourly-mark windows in archive")
    def render(pairs):
        return {key: serialise_pair(value, market_rates[value["market"]])
                for key, value in extremes(pairs).items()}
    planner_pairs = [pair for pair in complete if PLANNER_GROUP in pair["market"]]
    timestamps = [t for values in market_rates.values() for t in values]
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return {
        "archive": path.name, "archive_sha256": digest.hexdigest(),
        "method": "Same market, exact 24-hour difference in markApr; complete windows require 25 unique finite hourly marks. No market cutoff or outlier removal.",
        "markets_in_archive": len(markets),
        "markets_with_complete_pairs": sum(q["complete_pairs"] > 0 for q in quality.values()),
        "markets_without_complete_pairs": sorted(k for k, q in quality.items() if not q["complete_pairs"]),
        "earliest_valid_mark_utc": iso_utc(min(timestamps)),
        "latest_valid_mark_utc": iso_utc(max(timestamps)),
        "quality_totals": {key: sum(q[key] for q in quality.values()) for key in (
            "records", "usable_unique_hourly_marks", "invalid_or_off_hour_timestamps",
            "duplicate_timestamps", "invalid_mark_records", "endpoint_pairs", "complete_pairs")},
        "markets_with_quality_flags": {name: {key: q[key] for key in (
            "invalid_or_off_hour_timestamps", "duplicate_timestamps", "invalid_mark_records")}
            for name, q in quality.items() if any(q[key] for key in (
                "invalid_or_off_hour_timestamps", "duplicate_timestamps", "invalid_mark_records"))},
        "complete_window_extremes": render(complete),
        "endpoint_only_extremes": render(endpoint),
        "binance_ethusdt": {
            "markets": sum(PLANNER_GROUP in name for name in markets),
            "complete_pairs": len(planner_pairs),
            "complete_window_extremes": render(planner_pairs),
        },
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, default=RAW_DIR / "market-data.zip")
    args = parser.parse_args()
    try:
        result = scan_archive(args.archive)
    except (OSError, ValueError) as exc:
        parser.exit(1, f"Could not scan archive: {exc}\n")
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
