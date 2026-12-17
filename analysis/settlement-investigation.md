# Settlement-history investigation

Draft analysis findings from the downloaded exports, not a final backtest result.
All times below are UTC. Counts use the timing assumptions recorded in
`market_validation.csv`: API paymentPeriod held constant, boundaries anchored to
expiry, and events assigned to the preceding nominal boundary.

## Comparison: market 5

For `5-BINANCE-ETHUSDT-26DEC2025`, the final 14-day window has 42 expected
8-hour settlement slots and 42 recorded events assigned to those slots.

| Nominal boundary | Recorded block timestamp |
| --- | --- |
| 25 Dec 2025, 08:00:00 | 25 Dec 2025, 08:00:30 |
| 25 Dec 2025, 16:00:00 | 25 Dec 2025, 16:00:30 |
| 26 Dec 2025, 00:00:00 (expiry) | 26 Dec 2025, 00:00:30 |

This illustrates ordinary recording delay. Selecting only raw event timestamps
strictly before expiry would wrongly omit the final event under this attribution.
The observed delay supports inspecting nominal periods rather than using raw
block times as exact payment boundaries. It does not prove this attribution for
every contract or establish any universal maximum delay.

## Five markets with no passing window

| ID | Folder label | Expected final 14-day slots | Recorded events assigned to those slots |
| --- | --- | ---: | ---: |
| 155 | 155-HYPERLIQUID-ETH-31JUL2026 | 336 | 335 |
| 157 | 157-HYPERLIQUID-BTC-31JUL2026 | 336 | 335 |
| 161 | 161-HYPERLIQUID-BTC-31JUL2026 | 336 | 335 |
| 164 | 164-HYPERLIQUID-HYPE-31JUL2026 | 336 | 335 |
| 166 | 166-HYPERLIQUID-SOL-31JUL2026 | 336 | 335 |

Each has the same unfilled nominal slot: **19 July 2026, 13:00 UTC**.
The surrounding recorded timestamps are identical across these five markets:

| Recorded block timestamp | Interpretation under the draft rule |
| --- | --- |
| 19 July 2026, 12:00:28 | Event assigned to the 12:00 slot |
| No event in [13:00, 14:00) | No event assigned to the 13:00 slot |
| 19 July 2026, 14:04:00 | Event assigned to the 14:00 slot |
| 19 July 2026, 15:00:28 | Event assigned to the 15:00 slot |

The gap from 12:00:28 to 14:04:00 is 2 hours, 3 minutes and 32 seconds.
This is not just the usual few seconds of recording delay. However, the export
alone cannot distinguish a missing exported event, a delayed/cumulative update,
or a change in the actual update schedule. Do not invent a 13:00 rate or treat the
missing slot as a zero payment.

## Wider scan

The validator found 18 affected entry windows across 13 markets, not just these
five. Other flagged slots include 10 October 2025 at 22:00, 25 February 2026 at
01:00 and 04:00, and the same 19 July 2026 at 13:00. Exact expected/observed counts
and first missing boundaries are now included in each report reason.
Eight of those 13 markets still pass the final 14-day window provisionally. A gap
in a longer window must not automatically discard an unaffected shorter window.

## Recommended treatment

Do not use the 18 flagged windows for the main calculation unless their events
can be reconstructed from authoritative records or their update semantics are
confirmed. Keep their report status pending rather than claiming the markets
were defective. Seek Nathaniel's approval for a conservative exclusion policy;
do not silently change the universe or forward-fill rates.

The 446 provisionally passing windows can support development of the backtest
now. Their timing assumptions still require disclosure/review, and these window
checks do not certify the team's separate launch-to-expiry completeness criterion.
There is no need to stop implementing the rest of the analysis while the flagged
cases are investigated.

## Sources and reproduction

- Raw events: `analysis/data/raw/settlement.zip`, the named market folders,
  `2025-12.ndjson.zip` for the comparison and `2026-07.ndjson.zip` for the five gaps.
- Contract metadata and request URLs: `analysis/data/raw/metadata/markets-matured.json`.
- Reproduce the full scan using the API-backed command in `validation-rules.md`.
- This report makes no claim about historical fees or margin parameters.
