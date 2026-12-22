"""Reproduce the #59 observed-span subset comparison from local inputs.

Run from any directory: python analysis/check_robustness.py
The probe reads local raw archives; this script writes nothing.
"""

import csv
import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def read_csv(path):
    with path.open(newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def summarize(rows):
    net = [float(row["net_carry_apr"]) for row in rows if row["net_carry_apr"]]
    replay = [row for row in rows if row["survival_status_1_5x"] == "calculated_model"]
    if not net or not replay:
        raise ValueError("no net-carry or 1.5x replay results")
    positive = sum(value > 0 for value in net)
    liquidated = sum(row["liquidated_1_5x"] == "True" for row in replay)
    return {
        "candidates": len(rows), "net_windows": len(net), "positive": positive,
        "positive_share": positive / len(net), "mean_net_carry_apr": sum(net) / len(net),
        "replays": len(replay), "liquidations": liquidated,
        "liquidation_share": liquidated / len(replay),
        "not_calculated": len(rows) - len(replay),
    }


def render_exhibit_section(rows, ids):
    """Summarize short windows and exclusions; called during notebook export."""
    short = [row for row in rows if row["side"] == "short"]
    subset = [row for row in short if row["market_id"] in ids]
    if len(ids) != 169 or len(subset) != len(ids) * 3:
        raise ValueError("expected three short candidate windows for each of 169 markets")
    full, strict = summarize(short), summarize(subset)
    lines = [
        "## Holding windows and observed-span robustness check", "",
        "The main results include windows with complete entry-to-maturity data under the "
        "stated timing assumptions. Full launch-to-expiry history was not certified.", "",
        "| Short-YU window status | 60-day | 30-day | 14-day |",
        "| --- | ---: | ---: | ---: |",
    ]
    categories = {
        "With results": lambda r: bool(r["fixed_apr"]),
        "Price snapshots missing in window": lambda r: r["entry_reason"].startswith("missing, duplicate or off-hour market snapshots"),
        "One settlement missing in window": lambda r: "missing or duplicate scheduled settlements" in r["entry_reason"] and "missing=1" in r["entry_reason"] and "duplicate_buckets=0" in r["entry_reason"],
        "Spread market (method not applicable)": lambda r: "two-venue" in r["entry_reason"],
        "Matures after 30 Nov cutoff": lambda r: "maturity date after 2026-11-30 cutoff" in r["entry_reason"],
    }
    for row in short:
        if sum(bool(test(row)) for test in categories.values()) != 1:
            raise ValueError(f"unclassified or overlapping window: {row['market_id']} / {row['entry_days']}")
    for label, test in categories.items():
        counts = [sum(test(row) for row in short if row["entry_days"] == day)
                  for day in ("60", "30", "14")]
        lines.append("| " + label + " | " + " | ".join(map(str, counts)) + " |")
    lines += ["", "| Short-YU pooled measure | All passing windows | 169-market observed-span subset |",
              "| --- | ---: | ---: |"]
    for label, make_value in (
        ("Positive net carry", lambda s: f"{s['positive']}/{s['net_windows']} ({s['positive_share']:.2%})"),
        ("Mean net carry APR", lambda s: f"{s['mean_net_carry_apr']:.2%}"),
        ("Liquidations at 1.5x IM", lambda s: f"{s['liquidations']}/{s['replays']} ({s['liquidation_share']:.2%})"),
    ):
        lines.append(f"| {label} | {make_value(full)} | {make_value(strict)} |")
    lines += ["", "The headline figures change slightly in this stricter subset; the broad picture is similar. "
              "It contains markets with no detected observed-span defect under the probe's timing assumptions, "
              "not certified complete lifetime histories. "
              "The 169 market IDs and reproducible check are in "
              "[analysis](../../analysis/gap-free-observed-span-market-ids.csv) and "
              "[check_robustness.py](../../analysis/check_robustness.py). "
              "Each valid window has equal weight; overlapping windows are not independent. "
              "Uncalculated replays are not counted as survivors. The results remain provisional "
              "constant-settings, zero-entrance-fee sensitivity results.", ""]
    return "\n".join(lines)


def main():
    try:
        output = subprocess.check_output(
            [sys.executable, str(HERE / "probe_lifetime_history.py")], cwd=HERE, text=True
        )
        probe = json.loads(output)
    except (OSError, subprocess.CalledProcessError, json.JSONDecodeError) as exc:
        raise RuntimeError("could not run or read the observed-span probe") from exc
    observed = {str(row["market_id"]) for row in probe["markets"]
                if row["span_check"] == "no_detected_defect_under_assumptions"}
    saved = [row["market_id"] for row in read_csv(HERE / "gap-free-observed-span-market-ids.csv")]
    if len(saved) != 169 or len(set(saved)) != 169 or set(saved) != observed:
        raise ValueError("saved 169 market IDs differ from the observed-span probe")
    rows = [row for row in read_csv(HERE.parent / "research/exhibit/entry_results.csv")
            if row["side"] == "short"]
    keys = [(row["market_id"], row["entry_days"]) for row in rows]
    if len(keys) != len(set(keys)):
        raise ValueError("duplicate short-side market and horizon")
    subset = [row for row in rows if row["market_id"] in observed]
    if len(subset) != 169 * 3:
        raise ValueError("expected three candidate windows per subset market")
    print(json.dumps({"markets": len(observed), "full": summarize(rows),
                      "observed_span_subset": summarize(subset)}, indent=2))


if __name__ == "__main__":
    main()
