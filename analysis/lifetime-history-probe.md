# Strict lifetime-history probe

Local-data investigation for Chengye. This report records the original probe, before
Nathaniel's 22 Dec decision to use complete holding windows for inclusion. That
later decision and the current inventory are documented in [issue-59-checks.md](issue-59-checks.md).
No network requests were made in the probe. These are diagnostic counts, not
performance results. The 169 observed-span IDs and their sensitivity comparison are
now recorded separately; observed-span cleanliness does not certify launch history.

## What was checked

The 227 non-excluded inventory markets were matched against saved market metadata,
`market-data.zip` and `settlement.zip`. Two are spread markets, which the current
single-venue method does not support. The remaining 225 have saved expiry times
and payment intervals.

Hourly prices were checked from the first observed hourly quote to expiry.
Settlement slots were checked from the earlier of the first quote and first
settlement event to expiry. We assumed the saved payment interval was constant,
anchored boundaries to expiry and assigned each event to its preceding boundary,
just as in the notebook's provisional timing policy. An observed starting record
is NOT treated as an authoritative launch date.

## Results

| Check | Result |
| --- | ---: |
| Single-venue markets inspected | 225 |
| No detected gap/duplicate/invalid rate under these assumptions | 169 |
| Markets with unfilled nominal settlement slots needing review | 56 |
| Total unfilled nominal settlement slots | 226 |
| Unfilled slots exactly at the first hourly quote | 40 |
| Markets with an hourly-price gap after their first quote | 0 |
| Markets missing the nominal maturity settlement | 0 |
| Markets with duplicate nominal settlement slots | 0 |
| Markets whose first settlement event has APR zero | 223 |

The 40 slots at the first quote are part of the 226 total, not additional gaps.
Startup/partial-period rules might explain some unfilled slots. Later gaps also
need investigation. The export alone does not prove whether a slot represents
missing data, a different schedule or delayed/cumulative updating.

Examples:

- Market 5, Binance ETHUSDT, expiry 26 Dec 2025: first event is zero APR at
  21 Aug 2025 09:14:19 UTC; first quote is at 10:00. All 380 expected subsequent
  nominal slots through expiry are represented under the assumptions.
- Market 30, Hyperliquid BTC, expiry 30 Jan 2026: the initial event precedes the
  first quote; one nominal slot at that first quote is unfilled. This needs a
  startup-rule check, not an automatic missing-data verdict.
- Market 155, Hyperliquid ETH, expiry 31 Jul 2026: one slot at 19 Jul 2026 13:00 UTC
  is unfilled. This is well after its first record, so opening-period handling
  alone does not explain it.
- Markets 2 and 3 start on 1 Aug 2025 with nonzero settlement APRs. Unlike the
  other 223 single-venue markets, they do not have a leading zero-rate event.
  Their actual launch dates need a separate check; no conclusion about truncation
  is established by this difference alone.

## Do the local files establish strict complete history?

**Not yet, but they contain useful leads.** The saved API schema has contract
addresses, expiry and paymentPeriod, but no explicit launch timestamp or schedule
change history. Settlement records contain block numbers and transaction hashes.
The leading zero events may be initialization records. Zero APR alone does not
prove that, because genuine zero funding is also valid.

Next checks:

1. Verify whether those first zero-rate events are market initialization, using
   their transactions and authoritative contract event semantics. Compare with
   the factory's creation events, including markets 2 and 3.
2. Establish the first expected payment, startup/partial-period handling and
   whether the payment schedule is immutable or changed over the market's life.
3. Reconcile the flagged slots against authoritative events before calling the
   relevant histories complete or incomplete.

No market was certified for strict lifetime inclusion by this probe. The 169
clean observed spans are candidates for further verification, not 169 approvals.
This is a more specific evidence gap than saying the historical records are
simply unavailable.

## Reproduce

From `analysis/`, with the project's Python environment and local raw inputs:

```powershell
.\.venv\Scripts\python.exe probe_lifetime_history.py
.\.venv\Scripts\python.exe -m pytest -q
```

The probe prints per-market JSON diagnostics and the inspected metadata/record
field names. The current inventory excludes the two spread markets, so the total
market count is now 225 rather than the original 227. Redirect stdout to a local
JSON file if needed; that large generated file is not needed in the PR. To verify
the saved 169 IDs and reproduce the short-YU comparison, run
`.\.venv\Scripts\python.exe check_robustness.py` from `analysis/`. Five synthetic probe tests cover gaps, duplicates,
delayed final payments, zero APRs and the first-hour boundary. The complete
analysis suite passed 40 tests after adding these checks.
