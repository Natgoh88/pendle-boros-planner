# Largest 24-hour mark-rate move, draft for #56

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

## Results

| Measure | Market | Start UTC and mark APR | End UTC and mark APR | Move |
| --- | --- | --- | --- | --- |
| Largest absolute move, also largest decrease | 84-HYPERLIQUID-xyzCL-24APR2026 | 2026-04-06 17:00, -120.1591% | 2026-04-07 17:00, -384.9912% | -264.8321 percentage points |
| Largest increase | 84-HYPERLIQUID-xyzCL-24APR2026 | 2026-04-07 17:00, -384.9912% | 2026-04-08 17:00, -173.9498% | +211.0414 percentage points |

These are different directions. An increase is adverse to Alex's short YU, while the
largest absolute historical move is downward. The market is not Alex's ETHUSDT
market. Choosing which signed stress to feed into the UI requires the team to be
explicit about that distinction; do not silently relabel the downward move as an
observed upward move.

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
found the same 280,622 windows and both extremes. This shift is appropriate for this
archive because the separate scan found no duplicates, invalid marks or off-hour
records; it would need additional safeguards on different data.
