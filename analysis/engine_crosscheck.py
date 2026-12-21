"""Compare synthetic notebook replays with the planner, never with the calc sheet.

Run by the notebook before exporting and by pytest. Node must be on PATH.
This checks the shared spec model, not historical protocol applicability.
"""

import json
import math
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# Independently replay cash flows using public engine functions. The engine has
# no public current-mark liquidation predicate, so use the spec's strict test.
NODE_REPLAY = r"""
import fs from 'node:fs';
import * as e from './planner/src/engine/boros.js';
const cases = JSON.parse(fs.readFileSync(0, 'utf8'));
const results = cases.map(c => {
  const {window: w, margin: m, fees: f, side, multiple} = c;
  const N = c.notional;
  const required = (factor, rMark, TRem) => e.margin({
    factor, N, TRem, rMark, tFloor: m.time_floor_days, rFloor: m.rate_floor
  });
  const initial = required(m.initial_factor, w.quotes[0][1], w.days);
  const posted = initial * multiple;
  let cash = posted - e.takerFee({N, fT: f.taker_apr, T: w.days}) - f.entrance;
  const payments = new Map(w.payments);
  const path = [];
  let liquidatedAt = null;
  for (const [timestamp, rMark] of [...w.quotes, [w.expiry, w.fixed_rate]]) {
    if (payments.has(timestamp)) {
      cash += e.periodPayment({side, N, rFix: w.fixed_rate,
        rFloat: payments.get(timestamp), h: w.interval / 3600})
        - e.settlementFees({N, fS: f.settlement_apr, T: w.interval / 86400});
    }
    const TRem = (w.expiry - timestamp) / 86400;
    // Engine functions require TRem > 0. A matured position is settled/closed.
    const pnl = TRem ? e.unrealisedPnl({side, N, rFix: w.fixed_rate, rMark, TRem}) : 0;
    const mm = TRem ? required(m.maintenance_factor, rMark, TRem) : 0;
    const equity = cash + pnl;
    path.push({timestamp, cash, unrealised_pnl: pnl, equity, maintenance_margin: mm});
    if (TRem && equity < mm) { liquidatedAt = timestamp; break; }
  }
  return {initial_margin: initial, posted_collateral: posted,
    liquidated_at: liquidatedAt, path};
});
console.log(JSON.stringify({node: process.version, results}));
"""


def check_replays(replay, Window, Fees, Margin):
    """Require 4-dp cash agreement and identical first-breach timestamps.

    Cases cover both sides, signed marks, both floors, fee/settlement cash,
    maturity closure and equity at/just above/just below maintenance margin.
    No expected value or scenario fixture is obtained from the engine.
    """
    from dataclasses import asdict

    cases = []
    for side in ("short", "long"):
        for rate_floor, time_floor in ((.08, 0), (.25, 7)):
            for shock in (-.30, .30):
                window = Window(
                    "synthetic", 1, 0, 86400, 28800, .10, None,
                    tuple((h * 3600, .10 if h < 12 else shock) for h in range(24)),
                    ((28800, -.04), (57600, .46), (86400, .04)), "usable", "synthetic",
                )
                cases.append((window, side, Fees(.01, .02, .005, "synthetic"),
                              Margin(1, .5, rate_floor, time_floor, "synthetic"), 2.25))
    for offset in (-1e-8, 0, 1e-8):
        window = Window(
            "tie", 1, 0, 86400, 28800, .10, None,
            tuple((h * 3600, .10) for h in range(24)),
            ((28800, .04), (57600, .04), (86400, .04)), "usable", "synthetic",
        )
        cases.append((window, "short", Fees(0, 0, .125 + offset, "synthetic"),
                      Margin(1, 1, .125, 0, "synthetic"), 2))
    payload = [
        {"window": asdict(w), "notional": 365, "side": side, "fees": asdict(fees),
         "margin": asdict(margin), "multiple": multiple}
        for w, side, fees, margin, multiple in cases
    ]
    try:
        process = subprocess.run(
            ["node", "--input-type=module", "-e", NODE_REPLAY],
            input=json.dumps(payload), text=True, capture_output=True, cwd=ROOT,
            check=True, timeout=30,
        )
        engine = json.loads(process.stdout)
    except FileNotFoundError as exc:
        raise RuntimeError("Engine cross-check requires Node on PATH") from exc
    except subprocess.CalledProcessError as exc:
        raise RuntimeError(f"Engine cross-check failed: {exc.stderr}") from exc
    except json.JSONDecodeError as exc:
        raise RuntimeError("Engine cross-check returned invalid JSON") from exc
    assert len(engine["results"]) == len(cases)
    max_difference = 0.0
    hourly_checks = 0

    def compare(actual, expected):
        nonlocal max_difference
        assert math.isfinite(actual) and math.isfinite(expected)
        max_difference = max(max_difference, abs(actual - expected))
        # Compare unrounded values. Tiny float differences at a half-way decimal
        # can format differently despite agreeing far beyond four places.
        assert abs(actual - expected) < .00005, (actual, expected)
        assert math.isclose(actual, expected, rel_tol=1e-11, abs_tol=1e-12), (actual, expected)

    for (w, side, fees, margin, multiple), expected in zip(cases, engine["results"], strict=True):
        actual = replay(w, notional=365, side=side, fees=fees,
                        margin=margin, collateral_multiple=multiple)
        for key in ("initial_margin", "posted_collateral"):
            compare(actual[key], expected[key])
        assert actual["liquidated_at"] == expected["liquidated_at"]
        if w.market_name == "tie":
            # Hand oracle: .25 posted - entrance, versus .125 entry MM.
            boundary_time = 0 if fees.entrance > .125 else None
            assert actual["liquidated_at"] == boundary_time
            assert expected["liquidated_at"] == boundary_time
        assert len(actual["path"]) == len(expected["path"])
        for row, engine_row in zip(actual["path"], expected["path"], strict=True):
            assert row["timestamp"] == engine_row["timestamp"]
            for key in ("cash", "unrealised_pnl", "equity", "maintenance_margin"):
                compare(row[key], engine_row[key])
            hourly_checks += 1
    return {"synthetic_cases": len(cases), "hourly_checks": hourly_checks,
            "agreement_decimal_places": 4, "max_absolute_difference": max_difference,
            "first_breach_timestamps_agree": True,
            "boundary_cases_match_hand_calculation": True, "node": engine["node"]}
