# Engine

Owner: Kabir. Code: [`boros.js`](boros.js). Formulas and how each was checked: [`docs/spec.md`](../../../docs/spec.md). If this page and the spec disagree, the spec is right.

The engine does the maths for the planner. Each function takes a position's details and returns one result for the UI to show, such as a fee, a margin or a liquidation rate. Most results describe the position at one moment, set by the inputs. The two chart functions step through each settlement to maturity, but with the rates held constant, so they don't replay a real path.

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
| `fIM`        | Initial margin factor                                              | number                     | above 0               |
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

Every function except `validateInputs` checks its inputs and throws an error if one isn't allowed. The message names the function and the input, for example `takerFee: N must be positive. Got 0`. Missing values, text, `NaN` and `Infinity` all throw too.

Two functions have extra checks, listed under each one: `settlementCount` and `totalSettlement`. The chart functions use `settlementCount`, so they also throw when 24`TRem` / `h` isn't whole, with a message that names `settlementCount`.

`model.js` catches these errors and the app shows `--`, so the user doesn't see the message. `validateInputs` gives messages the form can show instead.

## Form checks

### `validateInputs(inputs)`

Checks everything the user can enter in the form, so the UI can show a message beside each field that needs changing. It doesn't change the inputs or stop the other functions from running.

- **Takes:** the form's raw values in one object: `side`, `N`, `rFix`, `rFloat`, `C`, `T`, `rMark`, `TRem`, `h`, `fIM`, `fMM`, `rFloor`, `tFloor`, `sigmaD`, `fT`, `fS`, `E` and `fL`. Other keys are ignored.
- **Returns:** an object of messages keyed by input name, or `{}` when everything is fine.
- **Doesn't throw** on a bad value. It returns a message instead.

```js
engine.validateInputs({ ...inputs, N: "", TRem: 61 }); // T is 60
// {
//   N: "Position size is blank. Enter a value.",
//   TRem: "Days to maturity now can't be more than days to maturity.",
// }
```

**Pass the raw `inputs` from `App.jsx`, not the result of `toNumericInputs`.** A blank field is `""` in `inputs`, but `toNumericInputs` turns it into 0. Some fields allow 0, so a blank there would get no message.

It checks each field on its own first, using the allowed values in the table above. Then it compares fields:

| Check                                            | Message is on |
| ------------------------------------------------ | ------------- |
| `TRem` is not more than `T`                      | `TRem`        |
| 24`T` / `h` is a whole number                    | `T`           |
| 24`TRem` / `h` is a whole number                 | `TRem`        |
| `fMM` is below `fIM`                             | `fMM`         |
| `C` is at least IM, only at entry (`TRem` = `T`) | `C`           |

- A comparison is skipped when one of its fields already failed its own check.
- Each field gets one message, the first one found.
- **`C` equal to IM is allowed.** Boros lets a position open when total initial margin is at or below the account's total value [S29].
- **`C` is only compared with IM at entry.** After that, settlements and fees can take the balance below IM, and the user should still be able to look at that position.
- **Assumes** `rMark` is close to `rFix` at entry. Total value on Boros also includes unrealised P&L, which this check leaves out.
- **Source:** [S29] for the rule on opening a position, and [S3] for the IM formula and for `fMM` being lower than `fIM`. The other checks match what the engine functions accept.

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

## Long result

### `breakEven({ rFix, fT, fS, E, N, T })`

The average funding rate a long needs to cover the fixed rate and the Boros fees. If funding averages more than this, the long makes money. It is as far above `rFix` as `effectiveFixedRate` is below it.

- **Returns:** decimal per year. It can be negative when `rFix` is negative.
- **Assumes** the position is held to maturity with no liquidation, opened with a market order, it is the first trade in the market, and 24`T` / `h` is a whole number.
- **Source:** our formula, from the settlement payment [S1] and the fees [S2].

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

### `cushionAt({ side, N, rFix, C, rMark, TRem, fMM, tFloor, rFloor })`

How far the balance is above maintenance margin at one mark rate: `C` + `unrealisedPnl` − MM, with MM worked out at that rate.

- **Returns:** collateral units. Positive is the room left, and negative is the shortfall.
- **The position can be liquidated when this is below 0.** Exactly 0 is still safe.
- **Used by** `liquidationRate` and `liquidationStatus`, and by the UI for the stress test, rate chart and rate list.
- **Source:** [S3] for the rule, and [S30] for a balance exactly equal to MM.

### `liquidationRate({ side, N, rFix, C, TRem, fMM, tFloor, rFloor })`

The mark rate at which the position can be liquidated. That is where `C` plus unrealised P&L falls below MM, with MM worked out again at every rate tested.

- **Returns:** decimal per year, accurate to 1e-10, or `null` in two cases:
  - the position is already liquidatable at `rMark` = `rFix`
  - no liquidation rate is found within 512 percentage points of `rFix`
- **Telling the two apart:** use `liquidationStatus`.
- **How it searches:** it starts at `rFix` and tests rates 1, 2, 4 and so on up to 512 percentage points away. Once it passes the liquidation point, it narrows in by bisection.
- **Source:** [S3]. A position can be liquidated once its balance is below MM, so a balance exactly equal to MM is not liquidatable yet. The table in [S29] counts equal as liquidatable, but the contract code doesn't [S30].

**Limitation:** it only searches in the direction that loses money, up for a short and down for a long. Close to maturity, a large move the other way could also cause liquidation, because MM can grow faster than the profit. This is only possible when `fMM` × max(`TRem`, `tFloor`) is greater than `TRem`. With `fMM` = 0.99 and `tFloor` = 7, that means fewer than about 6.93 days left.

### `liquidationStatus({ side, N, rFix, C, TRem, fMM, tFloor, rFloor })`

Explains the result of `liquidationRate`, so the UI can show a message when it is `null`.

| Returns                  | Meaning                                                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `"LIQUIDATABLE"`         | `liquidationRate` found a rate. The position is not liquidatable at `rFix`, but would be if the mark reached that rate |
| `"ALREADY_LIQUIDATABLE"` | `C` is below MM at `rMark` = `rFix`. Alex couldn't open a position like this when IM is above MM                       |
| `"NOT_LIQUIDATABLE"`     | No rate was found within 512 percentage points. It doesn't mean the position can never be liquidated                   |

- **It doesn't use the current mark rate.** It always tests at `rMark` = `rFix`. To check a position right now, use `cushionAt` with the current `rMark`.
- **Source:** our function, using the rule in [S3].

### `liquidationPenalty({ side, N, rFix, C, TRem, fMM, tFloor, rFloor })`

The part of the remaining collateral that goes to the liquidator. It is a share of MM at the liquidation rate, starting at 25% and rising to 50% as the position gets worse. The developer docs give a formula for the values in between, but not the slope it uses, so the engine returns both ends.

- **Returns:** `{ low, high }` in collateral units, for 25% and 50%. Returns `null` whenever `liquidationRate` does.
- **Assumes** the mark reaches the liquidation rate with `TRem` days left.
- **Source:** [S3] for the 25% and 50%, and [S29] for the formula in between.

## Chart series

These two give the lines on the cumulative P&L chart. Each returns an array with one value per settlement. Position 0 is now, and position k is after k settlements. Rates are held constant, so each call draws one scenario.

```js
// Alex: short 10 YU at 6%, 60 days left, 8-hour settlements, so 180 settlements
const balance = engine.cumulativeBalance({
  side: "short",
  N: 10,
  rFix: 0.06,
  rFloat: 0,
  C: 1,
  TRem: 60,
  fS: 0.002,
  h: 8,
});
// balance.length is 181, balance[0] is 1 and balance[180] is about 1.09534

const level = engine.liquidationLevel({
  side: "short",
  N: 10,
  rFix: 0.06,
  rMark: 0.16,
  TRem: 60,
  fMM: 0.99,
  tFloor: 7,
  rFloor: 0.08,
  h: 8,
});
// level.length is 180, level[0] is about 0.42477 and level[180] is undefined
```

The values are Chengye's sheet values for the worked example (issue #58), not market data.

**The arrays are different lengths.** Build the chart's rows by looping over the balance array and reading `level[k]` beside it. Looping over the level array would drop the last balance. Recharts leaves a gap where the level is `undefined`, so the red line stops one settlement before maturity.

### `cumulativeBalance({ side, N, rFix, rFloat, C, TRem, fS, h })`

The collateral balance after each settlement from now to maturity: `C` plus k settlements of `periodPayment` minus one settlement's fee.

- **Returns:** an array of 24`TRem` / `h` + 1 numbers in collateral units. The first is `C` and the last is the balance after the settlement at maturity.
- **`C` is the balance now,** so the taker and entrance fees are already paid. `netLockedIn` counts them from entry.
- **Assumes** `rFloat` stays the same at every settlement, and the last settlement is at maturity.
- **It doesn't stop at liquidation.** The balance can keep falling below the liquidation level and below 0.
- **Source:** our formula, from the settlement payment [S1] and the settlement fee [S2].

### `liquidationLevel({ side, N, rFix, rMark, TRem, fMM, tFloor, rFloor, h })`

The balance the position needs at each settlement to avoid liquidation: MM minus unrealised P&L, both worked out with the days left at that settlement. The position can be liquidated when its balance is below this level.

- **Returns:** an array of 24`TRem` / `h` numbers in collateral units, one for each settlement before maturity. There's no value at maturity, because nothing is left to liquidate.
- **Assumes** `rMark` stays the same, so the chart should label the line "mark rate held constant".
- **MM moves with time.** It uses both floors at every step, so near maturity the 7-day floor keeps MM up while the P&L shrinks.
- **Matches `liquidationRate`:** with `rMark` at the liquidation rate for a balance `C`, the first level is `C`.
- **Source:** our formula, from [S3].

## Tests

Run these from `planner/`:

```bash
npm test
```

- `boros.test.js` checks each function against the spec's worked example or Chengye's sheet values, and tests bad inputs and edge cases.
- `sheet.test.js` checks the engine against cells in Chengye's workbook (`docs/calculation-sheet.xlsx`) and rows in `docs/scenario-calculations.csv`.
- `scenarios.test.js` checks every saved scenario in `planner/src/scenarios/` against its expected values, to 4 decimal places.

Expected values come from the spec or Chengye's calculation sheet, never from running the engine.

## Sources

These are all Pendle's own docs and code, not independent sources. The ids match the [source ledger](../../../research/source_ledger.csv).

- [S1] [Boros Chapter 4: Settlement](https://docs.pendle.finance/boros-academy/the-basics/chapter-4-settlement)
- [S2] [Boros Fees](https://docs.pendle.finance/boros-docs/boros-systems/fees)
- [S3] [Boros Margin and Liquidations](https://docs.pendle.finance/boros-docs/boros-systems/margin-and-liquidations)
- [S15] [Boros Glossary](https://docs.pendle.finance/boros-docs/about-boros/glossary)
- [S29] [Boros Developer Docs: Margin](https://docs.pendle.finance/boros-dev/Mechanics/Margin)
- [S30] [Boros contract code: LiquidationViewUtils.sol](https://github.com/pendle-finance/boros-core-public/blob/78403bfe26d9a4c2cf8121726f4d6d9c1539009c/contracts/core/market/margin/LiquidationViewUtils.sol)
