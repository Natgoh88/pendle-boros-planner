"""Recompute the short-YU backtest results without the notebook's code.

Written from docs/spec.md and the timing rules in validation-rules.md. It shares no code with
backtest.ipynb, validate_markets.py or boros_data.py, so a mistake in one should show up as a
difference here. It needs the raw exports (python download.py) and compares every short position
with research/exhibit/entry_results.csv.

    python independent_check.py
"""

from __future__ import annotations

import csv
import io
import json
import math
import sys
import zipfile
from collections import defaultdict
from datetime import UTC, datetime
from pathlib import Path

HERE = Path(__file__).parent
RAW = HERE / "data/raw"
PUBLISHED = HERE.parent / "research/exhibit/entry_results.csv"
CUTOFF = datetime(2026, 12, 1, tzinfo=UTC).timestamp()  # matured by 30 Nov 2026
HOUR, DAY, YEAR = 3600, 86400, 365 * 86400
N = 10
MULTIPLES = {"1_5x": 1.5, "2x": 2, "3x": 3}


def load(path):
    """Records by market folder, from a zip of zips."""
    groups = defaultdict(list)
    with zipfile.ZipFile(path) as outer:
        for name in outer.namelist():
            with zipfile.ZipFile(io.BytesIO(outer.read(name))) as inner:
                for part in inner.namelist():
                    lines = inner.read(part).decode().splitlines()
                    groups[name.split("/")[0]] += [json.loads(line) for line in lines if line.strip()]
    return groups


def settings(market):
    def scaled(value):
        return int(value) / 1e18

    config, info, extra = market["config"], market["imData"], market["extConfig"]
    return {
        "expiry": info["maturity"],
        "interval": extra["paymentPeriod"],
        "taker": scaled(config["takerFee"]),
        "settle": scaled(extra["settleFeeRate"]),
        "im": scaled(config["kIM"]),
        "mm": scaled(config["kMM"]),
        "time_floor": int(config["tThresh"]),
        "rate_floor": 1.00005 ** (info["iTickThresh"] * info["tickStep"]) - 1,
    }


def liquidated(multiple, s, start, fixed, quotes, payments):
    """Hourly check of balance + unrealised P&L against maintenance margin, payments first."""
    end = s["expiry"]

    def margin(factor, t):
        rate = max(abs(quotes[t][0]["markApr"]), s["rate_floor"])
        return factor * N * max(end - t, s["time_floor"]) / YEAR * rate

    balance = multiple * margin(s["im"], start) - N * s["taker"] * (end - start) / YEAR
    for t in range(start, end, HOUR):
        if t > start and t in payments:
            balance += N * (fixed - payments[t][0] - s["settle"]) * s["interval"] / YEAR
        pnl = N * (fixed - quotes[t][0]["markApr"]) * (end - t) / YEAR
        if balance + pnl < margin(s["mm"], t):
            return True
    return False


def positions():
    markets, settlements = load(RAW / "market-data.zip"), load(RAW / "settlement.zip")
    saved = json.loads((RAW / "metadata/markets-matured.json").read_text(encoding="utf-8"))
    api = {str(m["marketId"]): m for page in saved["pages"] for m in page["response"]["results"]}
    for name, rows in markets.items():
        parts = name.split("-")
        if len(parts) != 4 or parts[0] not in api:  # spread market, or not matured yet
            continue
        s = settings(api[parts[0]])
        end, step = s["expiry"], s["interval"]
        if end >= CUTOFF:
            continue
        quotes, payments = defaultdict(list), defaultdict(list)
        for row in rows:
            quotes[row["timestamp"]].append(row)
        for row in settlements[name]:
            due = end - math.ceil((end - row["timestamp"]) / step) * step
            payments[due].append(row["settlementApr"])
        for days in (60, 30, 14):
            start = end - days * DAY
            due = range(start + step, end + 1, step)
            if any(len(quotes.get(t, [])) != 1 for t in range(start, end, HOUR)):
                continue
            if any(len(payments.get(t, [])) != 1 for t in due):
                continue
            fixed = quotes[start][0]["midApr"]
            floating = sum(payments[t][0] for t in due) / len(due)
            carry = fixed - floating - s["taker"] - s["settle"]
            hits = {k: liquidated(m, s, start, fixed, quotes, payments) for k, m in MULTIPLES.items()}
            yield (name, days), carry, hits


def main():
    mine = {key: (carry, hits) for key, carry, hits in positions()}
    with PUBLISHED.open(encoding="utf-8") as handle:
        published = {
            (r["market_name"], int(r["entry_days"])): r
            for r in csv.DictReader(handle)
            if r["side"] == "short" and r["net_carry_apr"]
        }
    carries = [carry for carry, _ in mine.values()]
    print(f"positions {len(mine)}, markets {len({name for name, _ in mine})}")
    print(f"ahead {sum(c > 0 for c in carries)}, mean {sum(carries) / len(carries):.4%}")
    for key in MULTIPLES:
        print(f"liquidated at {key}: {sum(hits[key] for _, hits in mine.values())}")

    if set(mine) != set(published):
        sys.exit(f"Different positions: {sorted(set(mine) ^ set(published))[:5]}")
    gap = max(abs(float(published[k]["net_carry_apr"]) - carry) for k, (carry, _) in mine.items())
    wrong = sum(
        published[k][f"liquidated_{m}"] != str(hit) for k, (_, hits) in mine.items() for m, hit in hits.items()
    )
    print(f"largest carry difference {gap:.1e}, liquidation differences {wrong}")
    if gap > 1e-9 or wrong:
        sys.exit("The results do not match.")
    print("Every position matches research/exhibit/entry_results.csv.")


if __name__ == "__main__":
    main()
