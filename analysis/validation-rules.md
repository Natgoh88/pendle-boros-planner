# Historical market validation rules

Draft policy for Chengye's backtest preparation, not a Boros protocol specification.
The script is `validate_markets.py`. It never edits raw inputs. It writes an
inventory only when explicitly requested with `--inventory-output`.

## Scope and statuses

Produce one report row per market and entry horizon: 60, 30 and 14 days.
Keep excluded rows so selection is auditable. A failed 60-day window does not
exclude a passing 14-day window. This report is separate from the market inventory.

- `excluded`: outside the date cutoff, missing/empty history, or a known data defect
  prevents the specified window from being replayed under these rules.
- `pending`: metadata is absent/invalid, the market is a spread, or timing requires
  a policy not supported by this draft. Do not treat pending as included or excluded.
- `provisional`: window checks passed using the saved API configuration with the
  timing assumptions below. The window is included in the provisional exhibit, but its timing is not independently verified.
- `usable`: this entry window has verified metadata supplied and passes rate-history
  coverage checks. This does NOT certify lifetime history, tradability, fees,
  historical margin parameters or the financial correctness of a backtest.

The universe and entry horizons come from `docs/team-plan.md`: markets matured on
or before 30 November 2026, with entries 60, 30 and 14 days before maturity.
The folder date supplies the initial date screen; it is not an exact UTC expiry.
The window report retains unsupported spread markets as pending; the inventory explicitly excludes the two identified two-venue markets, IDs 232 and 233, because this method does not apply.

## Required metadata

Optional `--metadata` accepts a JSON object keyed by market ID as text, e.g. `"5"`.
Each value requires these fields, verified by a person against an authoritative
source. The script checks presence/format, not the truth of the source's claims.

| Field | Meaning |
| --- | --- |
| `asset`, `collateral` | Nonempty asset and payment/collateral unit labels |
| `maturity_utc` | Exact UTC expiry as ISO 8601, not a date with guessed midnight |
| `settlement_hours` | Positive constant nominal settlement interval in hours |
| `settlement_anchor_utc` | A verified nominal settlement boundary, in UTC |
| `max_settlement_delay_seconds` | Verified nonnegative block-event delay allowance, shorter than one interval |
| `source` | Source URL or precise archived reference supporting these metadata |
| `retrieved_at_utc` | UTC retrieval timestamp for the metadata |

All UTC timestamps require an explicit zero offset. Contract times require whole
seconds; retrieval timestamps may retain fractional seconds. Do not use
the test fixtures as real metadata. Missing values remain pending; no 8-hour or
1-hour interval, block delay, asset or expiry is inferred from a ticker or median.
A single metadata object asserts that the schedule holds across each tested window.
Schedule changes require an extension to this validator, not a guessed interval.

## Saved official API inputs

Alternatively, supply `--api-markets data/raw/metadata/markets-matured.json` and
`--api-assets data/raw/metadata/assets.json`. The former contains all paginated
responses and URLs in `pages`, plus `retrievedAtUtc`; the latter contains `response`
and `retrievedAtUtc`. Raw API responses remain under the ignored raw-data folder.

The adapter joins by `marketId` and collateral `tokenId`. It uses `imData.maturity`
as Unix seconds, `metadata.underlyingSymbol` as the asset, and the collateral token's
actual symbol (e.g. WETH, not an inferred ETH label). `paymentPeriod` is interpreted
as seconds, consistent with observed intervals, but its historical constancy still
needs confirmation. It assumes nominal payment boundaries anchored to expiry and
allows block events anywhere before the next nominal boundary. This broad bucket
is a screening policy, NOT a verified maximum settlement delay. `maxUpdateDelay`
is retained in the raw response but is NOT treated as a latency limit.

Every API-backed row carries these assumptions. Passing windows are `provisional`;
settlement coverage defects under assumed timing are `pending`, not final exclusions.
The current API response is not evidence of historical fees or margin settings.
Official request examples: [markets](https://github.com/pendle-finance/boros-api-examples/blob/main/examples/03-markets.ts)
and [assets](https://github.com/pendle-finance/boros-api-examples/blob/main/examples/02-assets.ts).

## Data checks

1. Read both `market-data.zip` and `settlement.zip`, including nested monthly ZIPs.
   Unreadable archives, invalid JSON and unrecognised folder paths abort the run.
2. Check the folder date cutoff and market type, and require nonempty histories in
   both archives. Validate required metadata before checking holding-window coverage.
3. This draft only supports exact expiry on a UTC hour and settlement-aligned entry
   and expiry. Other timing stays pending, because partial-period handling is not
   specified in `docs/spec.md`. It does not silently round a timestamp.
4. Entry is exact expiry minus the stated number of 24-hour days. Require exactly
   one market snapshot at every hour in `[entry, expiry)`, including the entry quote.
   `midApr` and `markApr` must be finite numbers, not booleans or missing values.
5. Expected payment boundaries are `entry + interval` through expiry, inclusive.
   Match each settlement block timestamp to its preceding nominal boundary. Require
   one event per expected boundary, within the supplied delay allowance. Include
   the final event even if its transaction arrives after expiry. Ignore an event
   for the boundary at entry, even if its transaction arrives just after entry.
6. Require finite `settlementApr` values. Retain negative and zero rates. There is no
   arbitrary maximum-rate filter and no forward-fill of missing observations.
7. Invalid timestamps anywhere in a market's records require review because their
   membership in a holding window cannot be determined. Other coverage checks are
   restricted to the specified window, not unrelated early history.

Hourly snapshots and record fields follow Pendle's own [historical-data documentation](https://docs.pendle.finance/boros-dev/Backend/historical-data).
Settlement timestamps are block-event times, not necessarily nominal period times.
The strict missing-data and timing policies above are draft research choices.

## Run and output

From `analysis/`, using the project's installed Python environment:

```powershell
.\.venv\Scripts\python.exe validate_markets.py
.\.venv\Scripts\python.exe validate_markets.py --metadata verified-metadata.json
.\.venv\Scripts\python.exe -m pytest -q
```

Reproduce the API-backed report and original-schema inventory:

```powershell
.\.venv\Scripts\python.exe validate_markets.py --api-markets data/raw/metadata/markets-matured.json --api-assets data/raw/metadata/assets.json --report-output market_validation.csv --inventory-output markets.csv
```

Without metadata, in-scope nonempty single-venue markets will be pending. By default
CSV goes to standard output; a count summary goes to standard error. The explicit
output flags create or overwrite those selected files. Outputs cannot overwrite raw
inputs or each other. No network requests occur during validation.

Report columns are `market_id`, `market_name`, `lookback_days`, `status`, `reason`,
`assumptions`. The inventory retains its original nine columns. It records known
contract metadata and exclusions. Following Nathaniel's 22 Dec decision on #59,
`included` is `true` when at least one holding window passes as `usable` or
`provisional`; `false` for definite exclusions and the two specified spread
markets; and `pending` when no window passes but a case still needs review.
The `exclusion_reason` column records exclusions or pending-review counts. These
flags do not certify full lifetime history or historical financial settings. No
blank flags are emitted. The notebook accepts legacy blanks as pending. In the
matured-only API download, metadata for post-cutoff markets is absent and stays
blank rather than being guessed. Archive filenames and folder names are retained
unchanged as inputs. The validator requires
the original market directory structure; loose mixed-market NDJSON is not supported.

Nathaniel's 22 Dec #59 decision supersedes the earlier launch-to-expiry inclusion
requirement: complete data in the tested holding period is the relevant screen.
Full lifetime history has not been certified. Historical fees and margin settings
remain separate limitations for net carry and survival. A passing report is not
investment advice.
