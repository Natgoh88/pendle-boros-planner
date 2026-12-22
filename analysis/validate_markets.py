"""Draft historical-data checks; files are written only via explicit output flags."""

from __future__ import annotations

import argparse
import csv
import json
import math
import re
import sys
import zipfile
from collections import Counter, defaultdict
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

from boros_data import RAW_DIR, iter_records

CUTOFF = date(2026, 11, 30)
LOOKBACKS = (60, 30, 14)
MARKET = re.compile(r"^\d+-.+-\d{1,2}[A-Z]{3}\d{4}$")
FIELDS = ("market_id", "market_name", "lookback_days", "status", "reason", "assumptions")
INVENTORY_FIELDS = ("market_id", "market_name", "exchange", "asset", "collateral",
                    "maturity_utc", "settlement_hours", "included", "exclusion_reason")


def utc_seconds(value, *, allow_fractional=False):
    """Require explicit UTC; contract times must be whole seconds."""
    if not allow_fractional and any(any(digit != "0" for digit in digits) for digits in re.findall(r"[.,](\d+)", value)):
        raise ValueError("timestamp must use whole seconds")
    dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if dt.utcoffset() != timedelta(0):
        raise ValueError("timestamp must explicitly use UTC")
    if dt.microsecond and not allow_fractional:
        raise ValueError("timestamp must use whole seconds")
    return int(dt.timestamp())


def finite(value):
    return (isinstance(value, int) and not isinstance(value, bool)) or (
        isinstance(value, float) and math.isfinite(value)
    )


def whole_number(value):
    return finite(value) and (isinstance(value, int) or value.is_integer())


def folder_date(name):
    return datetime.strptime(name.rsplit("-", 1)[1], "%d%b%Y").date()


def market_name(parts):
    matches = [part for part in parts if MARKET.fullmatch(part)]
    if len(matches) != 1:
        raise ValueError("cannot identify one market folder: " + "/".join(parts))
    return matches[0]


def read_archive(path):
    """Discover even empty monthly files, then read records without dropping zeros."""
    groups = defaultdict(list)
    with zipfile.ZipFile(path) as archive:
        for name in archive.namelist():
            if not name.endswith("/"):
                groups[market_name(name.split("/")[:-1])]
    if not groups:
        raise ValueError(f"no market folders in {path}")
    marker = path.name + "/"
    for record in iter_records(path):
        relative = record["_source"].split(marker, 1)[1]
        groups[market_name(relative.split("/")[:-1])].append(record)
    return groups


def metadata_problem(meta, name):
    required = ("asset", "collateral", "maturity_utc", "settlement_hours",
                "settlement_anchor_utc", "max_settlement_delay_seconds", "source", "retrieved_at_utc")
    if not isinstance(meta, dict):
        return "metadata must be an object"
    missing = [key for key in required if meta.get(key) in (None, "")]
    if missing:
        return "missing verified metadata: " + ", ".join(missing)
    try:
        for key in ("asset", "collateral", "source"):
            if not isinstance(meta[key], str) or not meta[key].strip():
                raise ValueError(f"{key} must be nonempty text")
        expiry = utc_seconds(meta["maturity_utc"])
        utc_seconds(meta["retrieved_at_utc"], allow_fractional=True)
        anchor = utc_seconds(meta["settlement_anchor_utc"])
        hours, delay = meta["settlement_hours"], meta["max_settlement_delay_seconds"]
        if not finite(hours) or hours <= 0 or not whole_number(hours * 3600):
            raise ValueError("settlement_hours must give a positive whole-second interval")
        if not whole_number(delay) or delay < 0 or delay >= hours * 3600:
            raise ValueError("delay must be whole seconds, >= 0 and shorter than the interval")
        if datetime.fromtimestamp(expiry, UTC).date() != folder_date(name):
            raise ValueError("verified expiry date conflicts with folder date")
        if expiry % 3600 or (expiry - anchor) % (hours * 3600):
            raise ValueError("draft supports only hourly expiry aligned with the settlement schedule")
    except (ValueError, TypeError, AttributeError, OverflowError, OSError) as exc:
        return "metadata needs review: " + str(exc)
    return ""


def metadata_from_api(market_payload, asset_payload):
    """Join saved official API responses, preserving unverified timing assumptions."""
    assets = {a["tokenId"]: a for a in asset_payload["response"]["results"]
              if a.get("isCollateral")}
    converted = {}
    for page in market_payload["pages"]:
        for market in page["response"]["results"]:
            market_id = str(market["marketId"])
            if market_id in converted:
                raise ValueError("duplicate API market ID: " + market_id)
            period = market["extConfig"]["paymentPeriod"]
            if not whole_number(period) or period <= 0:
                raise ValueError("invalid API paymentPeriod for " + market_id)
            expiry = datetime.fromtimestamp(market["imData"]["maturity"], UTC).isoformat()
            converted[market_id] = {
                "asset": market["metadata"].get("underlyingSymbol", ""),
                "collateral": assets.get(market["tokenId"], {}).get("symbol", ""),
                "maturity_utc": expiry,
                "settlement_hours": period / 3600,
                "settlement_anchor_utc": expiry,
                "max_settlement_delay_seconds": period - 1,
                "source": "https://api-boros.pendle.finance/apis/v1/markets; "
                          "https://api-boros.pendle.finance/apis/v1/assets",
                "retrieved_at_utc": market_payload["retrievedAtUtc"],
                "assumptions": "API paymentPeriod interpreted as seconds and assumed constant over "
                               "the historical window; nominal boundaries anchored to expiry; "
                               "events bucketed into the preceding nominal period with delay < "
                               "one interval. maxUpdateDelay is NOT used as a latency bound. "
                               "Historical schedule and event-period attribution need confirmation.",
            }
    return converted


def check_window(name, market_rows, settlement_rows, meta, days):
    """Validate one holding window, not lifetime coverage or financial returns."""
    if folder_date(name) > CUTOFF:
        return "excluded", "maturity date after 2026-11-30 cutoff"
    if len(name.split("-")) != 4:
        return "pending", "two-venue or unrecognised market type; needs method approval"
    if market_rows is None or settlement_rows is None:
        return "excluded", "missing market-data or settlement folder"
    if not market_rows or not settlement_rows:
        return "excluded", "empty market-data or settlement history"
    problem = metadata_problem(meta, name)
    if problem:
        return "pending", problem
    expiry = utc_seconds(meta["maturity_utc"])
    start = expiry - days * 86400
    interval = int(meta["settlement_hours"] * 3600)
    anchor = utc_seconds(meta["settlement_anchor_utc"])
    delay = int(meta["max_settlement_delay_seconds"])
    if (start - anchor) % interval:
        return "pending", "entry is not settlement-aligned; partial-period rule needed"
    for label, rows in (("market-data", market_rows), ("settlement", settlement_rows)):
        if any(not whole_number(r.get("timestamp")) for r in rows):
            return "pending", label + " has invalid timestamps; cannot safely assign records to windows"
    quotes = [r for r in market_rows if start <= r["timestamp"] < expiry]
    counts = Counter(r["timestamp"] for r in quotes)
    expected = set(range(start, expiry, 3600))
    if set(counts) != expected or any(n != 1 for n in counts.values()):
        return "excluded", "missing, duplicate or off-hour market snapshots in holding window"
    if any(not all(finite(r.get(key)) for key in ("midApr", "markApr")) for r in quotes):
        return "excluded", "missing or nonfinite midApr/markApr in holding window"
    # Assign block event times to the preceding nominal settlement boundary.
    # Include the last settlement even if its transaction lands after expiry.
    observed = Counter()
    for record in settlement_rows:
        timestamp = int(record["timestamp"])
        nominal = anchor + ((timestamp - anchor) // interval) * interval
        if nominal <= start or nominal > expiry:
            continue  # Outside this holding window's nominal payment boundaries.
        if timestamp - nominal > delay:
            return "excluded", "settlement event outside verified schedule/delay allowance"
        if not finite(record.get("settlementApr")):
            return "excluded", "missing or nonfinite settlementApr in holding window"
        observed[nominal] += 1
    due = set(range(start + interval, expiry + 1, interval))
    if set(observed) != due or any(n != 1 for n in observed.values()):
        missing = sorted(due - observed.keys())
        duplicates = sum(n > 1 for n in observed.values())
        first_missing = datetime.fromtimestamp(missing[0], UTC).isoformat() if missing else "none"
        return "excluded", (
            "missing or duplicate scheduled settlements in holding window: "
            f"expected={len(due)}, observed={sum(observed.values())}, "
            f"missing={len(missing)}, duplicate_buckets={duplicates}, "
            f"first_missing_utc={first_missing}"
        )
    if meta.get("assumptions"):
        return "provisional", "window passed under stated timing assumptions; not final inclusion"
    return "usable", "holding-window rate history passed; fees, margin and lifetime history not certified"


def build_report(markets, settlements, metadata):
    names = sorted(set(markets) | set(settlements), key=lambda n: (int(n.split("-", 1)[0]), n))
    for name in names:
        for days in LOOKBACKS:
            status, reason = check_window(name, markets.get(name), settlements.get(name),
                                          metadata.get(name.split("-", 1)[0], {}), days)
            meta = metadata.get(name.split("-", 1)[0], {})
            assumptions = meta.get("assumptions", "") if isinstance(meta, dict) else ""
            if assumptions and status == "excluded" and reason.startswith((
                "settlement event outside verified schedule/delay allowance",
                "missing or duplicate scheduled settlements in holding window",
            )):
                status, reason = "pending", reason + "; attribution depends on timing assumptions"
            yield dict(zip(FIELDS, (name.split("-", 1)[0], name, days, status, reason, assumptions), strict=True))


def inventory_rows(report, metadata):
    """Mark markets with passing holding windows, not certified lifetime histories."""
    grouped = defaultdict(list)
    for row in report:
        grouped[row["market_name"]].append(row)
    for name, windows in grouped.items():
        market_id = name.split("-", 1)[0]
        supplied = metadata.get(market_id, {})
        meta = supplied if isinstance(supplied, dict) else {}
        passing = any(row["status"] in ("usable", "provisional") for row in windows)
        spread = market_id in {"232", "233"} and any(
            "two-venue or unrecognised market type" in row["reason"] for row in windows
        )
        excluded = all(row["status"] == "excluded" for row in windows)
        if passing:
            flag, reason = "true", ""
        elif spread:
            flag, reason = "false", "two-venue market, method not applicable"
        elif excluded:
            flag, reason = "false", "; ".join(sorted({r["reason"] for r in windows}))
        else:
            flag = "pending"
            reason = "pending: no passing window; entry windows: " + ", ".join(
                f"{status}={count}" for status, count in sorted(
                    Counter(row["status"] for row in windows).items())
            )
        yield {
            "market_id": market_id, "market_name": name,
            "exchange": "/".join(name.split("-")[1:-1:2]),
            "asset": meta.get("asset", ""), "collateral": meta.get("collateral", ""),
            "maturity_utc": meta.get("maturity_utc", ""),
            "settlement_hours": meta.get("settlement_hours", ""),
            "included": flag,
            "exclusion_reason": reason,
        }


def save_csv(path, fields, rows):
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-dir", type=Path, default=RAW_DIR)
    parser.add_argument("--metadata", type=Path, help="verified metadata JSON keyed by market ID")
    parser.add_argument("--api-markets", type=Path, help="saved paginated official market responses")
    parser.add_argument("--api-assets", type=Path, help="saved official collateral asset response")
    parser.add_argument("--report-output", type=Path, help="explicit output CSV; otherwise stdout")
    parser.add_argument("--inventory-output", type=Path, help="explicit original-schema inventory output")
    args = parser.parse_args()
    outputs = [p.resolve() for p in (args.report_output, args.inventory_output) if p]
    inputs = {p.resolve() for p in (args.metadata, args.api_markets, args.api_assets, Path(__file__)) if p}
    if len(outputs) != len(set(outputs)) or any(
        p in inputs or p.is_relative_to(args.raw_dir.resolve()) for p in outputs
    ):
        parser.error("outputs must be distinct and outside raw data/input files")
    if bool(args.api_markets) != bool(args.api_assets) or (args.metadata and args.api_markets):
        parser.error("supply both API files, or --metadata, not a mixture")
    try:
        metadata = json.loads(args.metadata.read_text(encoding="utf-8")) if args.metadata else {}
        if args.api_markets:
            metadata = metadata_from_api(
                json.loads(args.api_markets.read_text(encoding="utf-8")),
                json.loads(args.api_assets.read_text(encoding="utf-8")),
            )
        if not isinstance(metadata, dict):
            raise ValueError("metadata JSON must be an object keyed by market ID")
        markets = read_archive(args.raw_dir / "market-data.zip")
        settlements = read_archive(args.raw_dir / "settlement.zip")
        rows = list(build_report(markets, settlements, metadata))
    except (OSError, ValueError, KeyError, TypeError, zipfile.BadZipFile) as exc:
        parser.exit(1, f"Validation aborted; no report produced: {exc}\n")
    if args.report_output:
        save_csv(args.report_output, FIELDS, rows)
    else:
        writer = csv.DictWriter(sys.stdout, fieldnames=FIELDS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    if args.inventory_output:
        save_csv(args.inventory_output, INVENTORY_FIELDS, inventory_rows(rows, metadata))
    print(f"{len(markets.keys() | settlements.keys())} markets, {len(rows)} entry windows: "
          f"{dict(Counter(row['status'] for row in rows))}", file=sys.stderr)


if __name__ == "__main__":
    main()
