# Largest 24-hour mark-rate move, for #56

## Number for the planner

**+11.15 percentage points** is the largest 24-hour increase in the Binance ETHUSDT
markets. Use it for the "max 1-day move" row.

| Market | Start UTC and mark APR | End UTC and mark APR | Move |
| --- | --- | --- | --- |
| 3-BINANCE-ETHUSDT-26SEP2025 | 2025-09-24 23:00, -3.4894% | 2025-09-25 23:00, 7.6636% | +11.1530 percentage points |

Only increases count here because Alex is short YU, so a rising rate hurts him. This
covers 30,935 complete 24-hour windows in all 17 Binance ETHUSDT markets in the archive.

**The market was about to expire.** The move ended one hour before maturity. The
largest increases with more time left were:

| Time left at the start of the move | Market | Start UTC and mark APR | End UTC and mark APR | Move |
| --- | --- | --- | --- | --- |
| At least 2 days | 86-BINANCE-ETHUSDT-24APR2026 | 2026-04-21 13:00, -3.9873% | 2026-04-22 13:00, 5.2322% | +9.2195 percentage points |
| At least 7 days | 129-BINANCE-ETHUSDT-25DEC2026 | 2026-11-23 15:00, 2.9321% | 2026-11-24 15:00, 6.5390% | +3.6069 percentage points |

So using +11.15 points on a position with about 59 days left is a stress test. A move
that big was not seen that far from maturity in this data. It is also not a worst case,
because future moves can be larger.

The all-market results below are context only.

This scans the local Boros `market-data.zip` archive, SHA-256
`6b7d2b562b160cdd49239a8995fd800716c9367a5a00e961e321c4ec40297058`.
It covers all 260 market folders in that archive, not only the backtest's included
markets. The earliest valid hourly mark is 2025-08-01 00:00 UTC and the latest is
2026-12-14 02:00 UTC. This is the coverage of the local download, not proof that it
covers all Boros markets or history. The raw archive is not committed.

## Method

Within each market, compare the `markApr` snapshots exactly 24 hours apart, at every
hour. The headline requires 25 distinct, finite, on-the-hour marks covering the full
window. Rates are annualised APRs; changes below are **percentage points**, not
relative percentage changes. No data is forward-filled, no market cutoff is applied,
and no outlier is removed. This is a rolling 24-hour definition, not a calendar-day
open-to-close change.

There are 280,622 complete windows across all 260 market folders. The scan found no
duplicate timestamps, invalid marks or off-hour timestamps. All endpoint-only pairs
also had complete hourly coverage, so the endpoint-only and complete-window maxima
are identical. See `analysis/mark-move-report.json` for counts, ties, the source hash
and hourly marks around the winning endpoints.

## All-market results (context, not for the planner)

| Measure | Market | Start UTC and mark APR | End UTC and mark APR | Move |
| --- | --- | --- | --- | --- |
| Largest absolute move, also largest decrease | 84-HYPERLIQUID-xyzCL-24APR2026 | 2026-04-06 17:00, -120.1591% | 2026-04-07 17:00, -384.9912% | -264.8321 percentage points |
| Largest increase | 84-HYPERLIQUID-xyzCL-24APR2026 | 2026-04-07 17:00, -384.9912% | 2026-04-08 17:00, -173.9498% | +211.0414 percentage points |

These are different directions. An increase is adverse to Alex's short YU, while the
largest absolute historical move is downward. The market is not Alex's ETHUSDT
market. Nathaniel decided in the #126 review that the planner should use the Binance
ETHUSDT increase above instead.

The extreme records have surrounding hourly marks and similar contemporaneous mid
APRs in the local archive, but this does not independently verify an extreme quote
or prove it was executable. It is an observed mark movement, not realised profit or
investment advice. The report retains full-precision values.

## Reproduce and check

From the repository root, with `analysis/requirements.txt` installed:

```bash
python analysis/largest_mark_move.py
python -m pytest -q analysis/test_largest_mark_move.py
```

Compare the printed JSON with `analysis/mark-move-report.json`. The archive is local,
so anyone reproducing it needs the same raw file and must check the SHA-256. The scan
was also independently checked with a pandas sort/24-row shift on every market: it
found the same 280,622 windows and both extremes. A separate pandas check of the 17
Binance ETHUSDT markets also matched the +11.1530 result and produced the time-left
table, which the script does not print. This shift is appropriate for this
archive because the separate scan found no duplicates, invalid marks or off-hour
records; it would need additional safeguards on different data.
