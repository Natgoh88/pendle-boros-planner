# Planner spec

Status: **draft, locked on Sun 6 Dec 2026.** After that, any formula change needs Nathaniel's approval in the PR.

The planner answers one question: if I fix my funding rate on Boros, what rate do I actually end up with, and what could still knock me out before maturity?

Each Boros position is a swap. Long YU pays the fixed implied APR and receives the floating underlying APR. Short YU does the opposite. [S1]

Kabir: in week 1, check each formula below against the linked docs page and fill in the "Checked" column.

## Inputs

Checked 7 Dec 2026. **Matches**: the docs say this. **Partly matches**: the docs support part of it and the rest is explained. **Note**: matches, with something the engine has to handle. **User** or **Derived**: an input or a calculated value, no doc needed.

| Input | Symbol | Unit | Example | Source | Checked |
| --- | --- | --- | --- | --- | --- |
| Side | `side` | `"long"` or `"short"` | short | User | Matches. Long YU pays fixed and receives floating, short YU pays floating and receives fixed [S1]. |
| Notional | `N` | YU (1 YU = funding on 1 unit of collateral, e.g. 1 ETH) | 10 | User | Matches. 1 YU = the floating rate earned on 1 unit of collateral [S4]. |
| Entry implied APR (fixed rate) | `rFix` | decimal per year | 0.06 | Market page, 13 Dec snapshot | Matches. Entry implied APR is the fixed rate paid by the long [S1]. |
| Mark rate now | `rMark` | decimal per year | 0.06 at entry | Market page. Boros margins on this TWAP, not the last trade [S5] | Matches. Mark rate = TWAP of recent trade rates over a rolling window, typically 5 minutes (subject to change) [S5]. Used for margining and liquidations [S5]. |
| Underlying APR | `rFloat` | decimal per year, single value or array per period | per scenario | Scenario preset or historical file | Matches. Underlying APR is the perp's funding rate [S1]. |
| Days to maturity at entry | `T` | days | 60 | Market page | User. Taken from the market page or entered by the user. No doc needed. |
| Days to maturity now | `TRem` | days | 59 | Derived | Derived. No doc needed. |
| Settlement interval | `h` | hours | 8 (Binance), 1 (Hyperliquid) | [S1] | Matches [S1]. |
| Collateral balance | `C` | collateral units | 1 | User | Note. In net balance (C + unrealised PnL), C is the current collateral balance, not the amount first posted. Settlement cash and fees change it over time [S2, S3]. The worked example ignores one day of fees (about 0.00114 ETH), which doesn't change its rounded answers. |
| Initial margin factor | `fIM` | number | 1.5 (made up) | Market info | Formula term matches. Collateral required to initially open a position. Locked, cannot be used to back other positions [S3]. |
| Maintenance margin factor | `fMM` | number | 0.66 × fIM | Glossary and market info, 0.66 x fIM [S4] | Formula term matches. Position can be liquidated when net balance falls below maintenance margin [S3]. |
| Rate floor | `rFloor` | decimal per year | 0.08 | Market info [S3] | Matches [S3]. |
| Time floor | `tFloor` | days | 7 | Market info [S3] | Matches [S3]. |
| Daily volatility | `sigmaD` | decimal per day | from history | 7-day average of daily implied APR range [S3] | Matches [S3]. |
| Taker fee rate | `fT` | decimal per year | 0.0005 | Market info [S2] | Matches [S2]. |
| Settlement fee rate | `fS` | decimal per year | 0.002 | Market info [S2] | Matches [S2]. |
| Entrance fee | `E` | collateral units | 0.00027 | [S2] | Matches. About $1, in the market's base asset, charged once per market [S2]. |
| Liquidation fee rate | `fL` | decimal per year (assumed) | TODO | Market info, 13 Dec snapshot [S2] | Partly matches. Protocol fee on the liquidated position size, on top of the liquidation penalty. Scales with size and time to maturity, but no rate or formula given, so the unit assumes the taker fee's shape [S2]. Tasty takes the value from the market info panel in the 13 Dec snapshot. If it isn't shown there, it stays TODO and the planner says the fee is left out. |

Example fee rates, floors and factors are the docs' examples or made up. Tasty replaces them with our market's real values in the 13 Dec snapshot.

## Conventions

- Rates are decimals in code (`0.06`) and shown as percentages to 2 decimal places.
- Collateral amounts are shown to 5 decimal places.
- A year is 365 days or 8,760 hours.
- All data timestamps are UTC.
- Functions are pure: no network calls, no dates from the clock, no global state.

## Formulas

**Settlements to maturity and one settlement payment (long; flip the sign for short)** [S1]

```math
n = \frac{24T}{h} \qquad \text{payment}_i = N \, (r_{float,i} - r_{fix}) \, \frac{h}{8760}
```

**Fees** [S2]. The taker fee scales with time to maturity. The settlement fee is charged every period, on both sides.

```math
\text{taker} = N f_t \frac{T}{365} \qquad \text{settlement fees} = N f_s \frac{T}{365}
```

**Hedger's effective fixed rate, held to maturity** (short perp collecting funding, plus short YU). Funding on the perp cancels the floating leg, assuming the hedger's venue pays the same rate the oracle reads.

```math
r_{eff} \approx r_{fix} - f_t - f_s - \frac{365 \, E}{N T}
```

**Rate sensitivity, typical daily swing, unrealised P&L (long; flip the sign for short)** [S3]

```math
S = N \frac{T_{rem}}{365} \times 0.01 \qquad \text{dailyRange} = S \cdot \frac{\sigma_d}{0.01} \qquad \text{PnL}_{long} = N (r_{mark} - r_{fix}) \frac{T_{rem}}{365}
```

**Margin** [S3]. Maintenance margin uses the same shape with `fMM`.

```math
IM = f_{IM} \, |N| \, \frac{\max(T_{rem}, t_{floor})}{365} \, \max(|r_{mark}|, r_{floor})
```

**Liquidation.** A position can be liquidated once `C + PnL < MM`. Because MM grows as the mark rate moves against a short, there is no clean closed form. Solve for the liquidation mark rate numerically (bisection is fine). If liquidated, the penalty is 25% to 50% of MM, plus a protocol fee. [S3]

## Engine functions

These are stubbed in `planner/src/engine/boros.js`. Signatures may change before 6 Dec, not after.

| Function | Returns |
| --- | --- |
| `settlementCount(T, h)` | number of settlements |
| `periodPayment({ side, N, rFix, rFloat, h })` | collateral units for one settlement |
| `totalSettlement({ side, N, rFix, rFloatPath, h })` | collateral units over the path |
| `takerFee({ N, fT, T })` | collateral units |
| `settlementFees({ N, fS, T })` | collateral units |
| `effectiveFixedRate({ rFix, fT, fS, E, N, T })` | decimal per year |
| `rateSensitivity({ N, TRem })` | collateral units per 1 point move |
| `dailyRange({ N, TRem, sigmaD })` | collateral units |
| `unrealisedPnl({ side, N, rFix, rMark, TRem })` | collateral units |
| `margin({ factor, N, TRem, tFloor, rMark, rFloor })` | collateral units (IM or MM) |
| `liquidationRate({ side, N, rFix, C, TRem, fMM, tFloor, rFloor })` | decimal per year |

## Scenarios

1. **Flat:** funding stays at the entry implied APR.
2. **Funding dries up:** 0% for the whole period.
3. **Funding flips negative:** -5%.
4. **Funding spikes:** 30%.
5. **Historical replay:** real funding over a past 60-day window from the Boros exports.
6. **Rate shock:** mark rate jumps by the largest one-day move in Boros history (Tasty finds it), and separately by a 10-point stress.

## Worked example (illustrative inputs)

Alex is long 10 ETH spot and short 10 ETH of the ETHUSDT perp on Binance, collecting funding. Alex shorts 10 YU-ETHUSDT-Binance at 6% implied APR with 60 days to maturity. Inputs as in the table above.

| Line | Working | Expected (ETH) |
| --- | --- | --- |
| Fixed leg over 60 days | 10 × 0.06 × 60/365 | 0.09863 |
| Taker fee | 10 × 0.0005 × 60/365 | 0.00082 |
| Settlement fees, 180 periods | 10 × 0.002 × 60/365 | 0.00329 |
| Entrance fee | flat | 0.00027 |
| Net locked in | 0.09863 minus fees | 0.09425 |
| Effective fixed rate | 0.09425 / 10 × 365/60 | 5.73% a year |
| Rate sensitivity at entry | 10 × 60/365 × 0.01 | 0.01644 per point |
| Initial margin to open | 1.5 × 10 × 60/365 × 0.08 | 0.19726 |
| Shock: mark 6% to 16% with 59 days left | 10 × 0.10 × 59/365 | -0.16164 unrealised |
| Maintenance margin after shock | 0.99 × 10 × 59/365 × 0.16 | 0.25604 |
| Posted 1 ETH | 1 - 0.16164 = 0.83836 | safe; liquidation at about 34.1% |
| Posted 0.3 ETH | 0.3 - 0.16164 = 0.13836 | liquidated; liquidation at about 12.3% |

Docs cross-check: 1,000 YU with 60 days to maturity has a rate sensitivity of about 1.64 ETH per 1 point. [S1]

## Sources

- [S1] [Boros Chapter 4: Settlement](https://docs.pendle.finance/boros-academy/the-basics/chapter-4-settlement)
- [S2] [Boros Fees](https://docs.pendle.finance/boros-docs/boros-systems/fees)
- [S3] [Boros Margin and Liquidations](https://docs.pendle.finance/boros-docs/boros-systems/margin-and-liquidations)
- [S4] [Boros Glossary](https://docs.pendle.finance/boros-docs/about-boros/glossary)
- [S5] [Boros Order Book: Mark Rate](https://docs.pendle.finance/boros-docs/boros-systems/orderbook#mark-rate)