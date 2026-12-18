# Engine

Owner: Kabir. Code: [`boros.js`](boros.js). Formulas and how each was checked: [`docs/spec.md`](../../../docs/spec.md). If this page and the spec disagree, the spec is right.

The engine does the maths for the planner. Each function takes a position's details and returns one result for the UI to show, such as a fee, a margin or a liquidation rate. Results describe the position at one moment, set by the inputs. The engine doesn't simulate the position day by day.

- **Pure functions.** No network calls, no clock and no global state. The same inputs always give the same result.
- **Unrounded results.** The UI does the rounding: 5 decimal places for collateral, 2 for percentages.
- **Decimal rates.** 6% is `0.06`. One percentage point is `0.01`.
- **A year** is 365 days or 8,760 hours.
- **Simulated funds only.** Nothing here is trading advice.

## Example

All functions take one object, except `settlementCount(T, h)`, which takes two separate arguments.

```js
import * as engine from "./boros.js";

// Alex shorts 10 YU at 6% with 60 days to maturity
engine.effectiveFixedRate({ rFix: 0.06, fT: 0.0005, fS: 0.002, E: 0.00027, N: 10, T: 60 });
// about 0.0573, or 5.73% a year
```

The inputs and result are from the worked example in the spec. They are illustrative, not market data.

## Inputs

| Input        | Meaning                                                            | Unit                       | Allowed values        |
| ------------ | ------------------------------------------------------------------ | -------------------------- | --------------------- |
| `side`       | Long pays fixed and receives floating. Short is the reverse        | text                       | `"long"` or `"short"` |
| `N`          | Notional, the size of the position                                 | YU                         | above 0               |
| `rFix`       | Entry implied APR, the fixed rate                                  | decimal per year           | any number            |
| `rFloat`     | Underlying APR, the floating rate                                  | decimal per year           | any number            |
| `rFloatPath` | One `rFloat` for each settlement                                   | array of decimals per year | at least one rate     |
| `rMark`      | Mark rate now, not the last trade                                  | decimal per year           | any number            |
| `T`          | Days to maturity at entry                                          | days                       | above 0               |
| `TRem`       | Days to maturity now                                               | days                       | above 0               |
| `h`          | Time between settlements                                           | hours                      | above 0               |
| `C`          | Collateral balance now, not the amount first posted                | collateral units           | 0 or more             |
| `factor`     | Margin factor: pass `fIM` or `fMM`                                 | number                     | above 0               |
| `fMM`        | Maintenance margin factor                                          | number                     | above 0               |
| `tFloor`     | Time floor for margin                                              | days                       | 0 or more             |
| `rFloor`     | Rate floor for margin                                              | decimal per year           | 0 or more             |
| `sigmaD`     | Daily volatility, the 7-day average of the daily implied APR range | decimal per day            | 0 or more             |
| `fT`         | Taker fee rate                                                     | decimal per year           | 0 or more             |
| `fS`         | Settlement fee rate                                                | decimal per year           | 0 or more             |
| `fL`         | Liquidation fee rate                                               | decimal per year (assumed) | 0 or more             |
| `E`          | Entrance fee, charged once per market                              | collateral units           | 0 or more             |

Collateral units are the market's collateral, which is ETH in our examples.

### Errors

Every function checks its inputs and throws an error if one isn't allowed. The message names the function and the input, for example `takerFee: N must be positive. Got 0`. Missing values, text, `NaN` and `Infinity` all throw too.

Two functions have extra checks, listed under each one: `settlementCount` and `totalSettlement`.

`App.jsx` catches these errors and shows `--`, so the user doesn't see the message.

## Settlements

### `settlementCount(T, h)`

Number of settlements until maturity, 24`T` / `h`.

- **Returns:** a whole number.
- **Also throws** when 24`T` / `h` isn't a whole number. Part periods aren't supported.
- **Source:** our formula. The settlement interval is from [S1].

### `periodPayment({ side, N, rFix, rFloat, h })`

Cash from one settlement, before fees. A long receives `rFloat` and pays `rFix`. A short does the reverse.

- **Returns:** collateral units. Positive means the position receives cash, negative means it pays.
- **Source:** [S1]. The scaling to one period follows [S2].

### `totalSettlement({ side, N, rFix, rFloatPath, h })`

The sum of `periodPayment` over every rate in `rFloatPath`, before fees. The length of the path sets the number of settlements.

- **Returns:** collateral units. Positive means received overall, negative means paid.
- **Also throws** when `rFloatPath` isn't an array, is empty, or contains a rate that isn't a number. The message gives the position of the bad rate.
- **Source:** [S1].

### `fixedLeg({ N, rFix, T })`

The fixed side of every settlement, added up to maturity.

- **Returns:** collateral units. When `rFix` is positive, the long pays this amount and the short receives it. When `rFix` is negative, the result is negative and the direction flips.
- **Assumes** 24`T` / `h` is a whole number. It can't check this because it doesn't take `h`.
- **Source:** [S1].

## Fees

All fees are returned as positive amounts paid. A fee rate of 0 is allowed.

### `takerFee({ N, fT, T })`

Fee for opening the position with a market order. It is larger when there is more time to maturity.

- **Returns:** collateral units.
- **Source:** [S2].

### `settlementFees({ N, fS, T })`

Settlement fees added up from entry to maturity. Both sides pay them at every settlement.

- **Returns:** collateral units.
- **Assumes** 24`T` / `h` is a whole number, like `fixedLeg`.
- **Source:** [S2].

### `liquidationFee({ N, fL, TRem })`

Fee paid to Boros on liquidation, on top of `liquidationPenalty`.

- **Returns:** collateral units.
- **Assumes** the whole position is liquidated with `TRem` days left.
- **Source:** partly [S2], which says the fee grows with size and time to maturity but gives no formula or rate. We assume it has the same shape as the taker fee. The 13 Dec snapshot didn't capture `fL`, so the planner leaves this fee out.

## Hedger results

These two are only for a hedger like Alex, who is short the perp and short YU. The floating payments on the two positions cancel, which leaves the fixed rate minus fees.

Both assume that:

- the perp pays the same funding rate that Boros reads
- the position is held to maturity with no liquidation on either venue
- Alex opens with a market order
- this is Alex's first trade in the market, so `E` is charged once
- 24`T` / `h` is a whole number

Trading fees on the perp aren't included. Both results can be negative when `rFix` is lower than the fees. That is a valid result, not an error.

### `netLockedIn({ N, rFix, fT, fS, E, T })`

What the hedger keeps after Boros fees: `fixedLeg` − `takerFee` − `settlementFees` − `E`.

- **Returns:** collateral units.
- **Source:** our formula, from the settlement payment [S1] and the fees [S2].

### `effectiveFixedRate({ rFix, fT, fS, E, N, T })`

The same result as a yearly rate.

- **Returns:** decimal per year.
- **Source:** our formula, from [S1] and [S2].

## Rate moves

### `rateSensitivity({ N, TRem })`

How much the position's value changes when the implied APR moves by 1 percentage point. The size is the same for both sides. A long gains when the rate rises and a short gains when it falls.

- **Returns:** collateral units per percentage point.
- **Source:** [S3].

### `dailyRange({ N, TRem, sigmaD })`

Typical daily P&L swing: `rateSensitivity` × daily volatility in percentage points.

- **Returns:** collateral units. It is always 0 or more, and the swing can go either way.
- **Source:** [S3]. The docs don't give the unit of `sigmaD`, so decimal per day is our reading.

### `unrealisedPnl({ side, N, rFix, rMark, TRem })`

Profit or loss on paper at the current mark rate. It leaves out fees and past settlements.

- **Returns:** collateral units. A long gains when `rMark` is above `rFix`, and a short gains when it is below.
- **Source:** [S3] and [S15]. Neither gives a formula, so the spec checks ours against the example in [S1].

## Margin and liquidation

### `margin({ factor, N, TRem, tFloor, rMark, rFloor })`

Collateral the position needs. Pass `fIM` as `factor` for initial margin (IM), or `fMM` for maintenance margin (MM). The formula is the same.

- **Returns:** collateral units. This is a requirement, not a payment.
- **Floors:** it uses the larger of `TRem` and `tFloor`, and the larger of |`rMark`| and `rFloor`.
- **MM moves with the mark rate.** Work it out again for each mark rate. Never reuse a fixed MM to check for liquidation.
- **Source:** [S3]. [S15] says `fMM` is 66% of `fIM`, but markets can differ, so the engine takes it as an input.

### `liquidationRate({ side, N, rFix, C, TRem, fMM, tFloor, rFloor })`

The mark rate at which the position can be liquidated. That is where `C` plus unrealised P&L falls to MM, with MM worked out again at every rate tested.

- **Returns:** decimal per year, accurate to 1e-10, or `null` in two cases:
  - the position is already liquidatable at `rMark` = `rFix`
  - no liquidation rate is found within 512 percentage points of `rFix`
- **Telling the two apart:** use `liquidationStatus`.
- **How it searches:** it starts at `rFix` and tests rates 1, 2, 4 and so on up to 512 percentage points away. Once it passes the liquidation point, it narrows in by bisection.
- **Source:** [S3]. The docs say a position can be liquidated below MM. We also count a balance exactly equal to MM.

**Limitation:** it only searches in the direction that loses money, up for a short and down for a long. Close to maturity, a large move the other way could also cause liquidation, because MM can grow faster than the profit. This is only possible when `fMM` × max(`TRem`, `tFloor`) is greater than `TRem`. With `fMM` = 0.99 and `tFloor` = 7, that means fewer than about 6.93 days left.

### `liquidationStatus({ side, N, rFix, C, TRem, fMM, tFloor, rFloor })`

Explains the result of `liquidationRate`, so the UI can show a message when it is `null`.

| Returns                  | Meaning                                                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `"LIQUIDATABLE"`         | `liquidationRate` found a rate. The position is not liquidatable at `rFix`, but would be if the mark reached that rate |
| `"ALREADY_LIQUIDATABLE"` | `C` is at or below MM at `rMark` = `rFix`. Alex couldn't open a position like this when IM is above MM                 |
| `"NOT_LIQUIDATABLE"`     | No rate was found within 512 percentage points. It doesn't mean the position can never be liquidated                   |

- **It doesn't use the current mark rate.** It always tests at `rMark` = `rFix`. To check a position right now, compare `C` + `unrealisedPnl` with `margin` at the current `rMark`.
- **Source:** our function, using the rule in [S3].

### `liquidationPenalty({ side, N, rFix, C, TRem, fMM, tFloor, rFloor })`

The part of the remaining collateral that goes to the liquidator. It is a share of MM at the liquidation rate, starting at 25% and rising to 50% as the position gets worse. The docs don't give a formula for the values in between, so the engine returns both ends.

- **Returns:** `{ low, high }` in collateral units, for 25% and 50%. Returns `null` whenever `liquidationRate` does.
- **Assumes** the mark reaches the liquidation rate with `TRem` days left.
- **Source:** [S3].

## Tests

Run these from `planner/`:

```bash
npm test
```

- `boros.test.js` checks each function against the spec's worked example, and tests bad inputs and edge cases.
- `scenarios.test.js` checks every saved scenario in `planner/src/scenarios/` against its expected values, to 4 decimal places.

Expected values come from the spec or Tasty's calculation sheet, never from running the engine.

## Sources

These are all Pendle's own docs, not independent sources. The ids match [`docs/spec.md`](../../../docs/spec.md).

- [S1] [Boros Chapter 4: Settlement](https://docs.pendle.finance/boros-academy/the-basics/chapter-4-settlement)
- [S2] [Boros Fees](https://docs.pendle.finance/boros-docs/boros-systems/fees)
- [S3] [Boros Margin and Liquidations](https://docs.pendle.finance/boros-docs/boros-systems/margin-and-liquidations)
- [S15] [Boros Glossary](https://docs.pendle.finance/boros-docs/about-boros/glossary)
