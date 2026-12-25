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
| Notional | `N` | YU (1 YU = funding on 1 unit of collateral, e.g. 1 ETH) | 10 | User | Matches. 1 YU = the floating rate earned on 1 unit of collateral [S15]. |
| Entry implied APR (fixed rate) | `rFix` | decimal per year | 0.06 | Market page, 13 Dec snapshot | Matches. Entry implied APR is the fixed rate paid by the long [S1]. |
| Mark rate now | `rMark` | decimal per year | 0.06 at entry | Market page. Boros margins on this TWAP, not the last trade [S16] | Matches. Mark rate = TWAP of recent trade rates over a rolling window, typically 5 minutes (subject to change) [S16]. Used for margining and liquidations [S16]. |
| Underlying APR | `rFloat` | decimal per year, single value or array per period | per scenario | Scenario preset or historical file | Matches. Underlying APR is the perp's funding rate [S1]. |
| Days to maturity at entry | `T` | days | 60 | Market page | User. Taken from the market page or entered by the user. No doc needed. |
| Days to maturity now | `TRem` | days | 59 | Derived | Derived. No doc needed. |
| Settlement interval | `h` | hours | 8 (Binance), 1 (Hyperliquid) | [S1] | Matches [S1]. |
| Collateral balance | `C` | collateral units | 1 | User | Note. In net balance (C + unrealised PnL), C is the current collateral balance, not the amount first posted. Settlement cash and fees change it over time [S2, S3]. The worked example ignores one day of fees (about 0.00114 ETH), which doesn't change its rounded answers. |
| Initial margin factor | `fIM` | number | 1.5 (made up) | Market info | Matches. The factor is a term in the [S3] formula. 1.5 is made up, and the real value comes from the 13 Dec snapshot. Initial margin is the collateral required to open a position, and once used it is locked and cannot back other positions [S3]. |
| Maintenance margin factor | `fMM` | number | 0.66 × fIM | Glossary [S15] and market info | Matches. fMM is 66% of fIM [S15]. A position can be liquidated when net balance falls below maintenance margin [S3]. |
| Rate floor | `rFloor` | decimal per year | 0.08 | Market info [S3] | Matches [S3]. |
| Time floor | `tFloor` | days | 7 | Market info [S3] | Matches [S3]. |
| Daily volatility | `sigmaD` | decimal per day | from history | 7-day average of daily implied APR range [S3] | Matches [S3]. |
| Taker fee rate | `fT` | decimal per year | 0.0005 | Market info [S2] | Matches [S2]. |
| Settlement fee rate | `fS` | decimal per year | 0.002 | Market info [S2] | Matches [S2]. |
| Entrance fee | `E` | collateral units | 0.00027 | [S2] | Matches. About $1, in the market's base asset, charged once per market [S2]. |
| Liquidation fee rate | `fL` | decimal per year (assumed) | TODO | Market info, 13 Dec snapshot [S2] | Partly matches. Protocol fee on the liquidated position size, on top of the liquidation penalty. Scales with size and time to maturity, but no rate or formula given, so the unit assumes the taker fee's shape [S2]. Chengye takes the value from the market info panel in the 13 Dec snapshot. If it isn't shown there, it stays TODO and the planner says the fee is left out. |

Example fee rates, floors and factors are the docs' examples or made up. Chengye replaces them with our market's real values in the 13 Dec snapshot.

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

Checked: Partly matches. The payment matches [S1] in substance: long receives floating and pays fixed, short the reverse, and the difference is scaled to the interval. S1 doesn't give the h/8760 factor, but [S2] uses the same scaling for its per-period settlement fee. rFloat,i is the exchange's funding rate for that interval, Binance for our market [S1]. n = 24T/h is ours and assumes T is a whole number of intervals. The docs don't cover part periods.

**Fixed leg, held to maturity** [S1]. The fixed side of every settlement, summed to maturity. Long pays it and short receives it.

```math
\text{fixed leg} = \sum_{i=1}^{n} N \, r_{fix} \, \frac{h}{8760} = N \, r_{fix} \, \frac{T}{365}
```

Checked: Partly matches. [S1] says the long pays the implied APR fixed at entry and the short receives it, but gives no formula. The sum uses the same h/8760 scaling as the settlement payment above, and n × h/8760 = T/365 because n = 24T/h. The sum equals the closed form only when n is whole, the same assumption as the settlement count. The worked example's 0.09863 reproduces.

**Fees** [S2]. The taker fee scales with time to maturity. The settlement fee is charged every period, on both sides. The liquidation fee is assumed to have the same shape as the taker fee, charged on the liquidated position size with the time left at liquidation.

```math
\text{taker} = N f_t \frac{T}{365} \qquad \text{settlement fees} = N f_s \frac{T}{365} \qquad \text{liquidation} = N f_l \frac{T_{rem}}{365}
```

Checked: Taker and settlement fees match [S2]. Both of S2's examples reproduce (0.05% × 90/365 ≈ 0.012% and 0.2% × 8/8760 ≈ 0.000183%). Assumes Alex opens with a market order, holds to maturity and gets no referral discount. The settlement fee total equals the per-period sum only when n is whole, the same assumption as the settlement count above. The liquidation fee only partly matches: [S2] says it is charged on top of the liquidation penalty and scales with position size and time to maturity, but gives no rate or formula. The shape is our assumption. The 13 Dec snapshot didn't capture fL, so it stays TODO and the planner leaves the fee out.

**Hedger's effective fixed rate, held to maturity** (short perp collecting funding, plus short YU). Funding on the perp cancels the floating leg, assuming the hedger's venue pays the same rate the oracle reads.

```math
r_{eff} \approx r_{fix} - f_t - f_s - \frac{365 \, E}{N T}
```

Checked: Ours. Not in the docs, derived from the settlement payment [S1] and the fees [S2]. The floating legs cancel, leaving net = N × T/365 × (rFix − fT − fS) − E. Dividing by N and multiplying by 365/T gives the formula above, and the worked example's 5.73% reproduces. Assumptions: the perp pays the same rate the oracle reads, the position is held to maturity with no liquidation on either venue, Alex opens with a market order, this is Alex's first trade in the market (E is charged once per market), and n is whole. Trading fees on the perp outside Boros are not included.

**Long's break-even funding, held to maturity.** The average funding rate a long needs to cover the fixed rate and the fees.

```math
r_{be} = r_{fix} + f_t + f_s + \frac{365 \, E}{N T}
```

Checked: Ours. Not in the docs, derived from the settlement payment [S1] and the fees [S2]. A long receives N × T/365 × (average rFloat − rFix) and pays the same fees as the hedger. Setting the total to 0 gives the formula above. It is as far above rFix as the hedger's effective rate is below it. Assumptions: the position is held to maturity with no liquidation, opened with a market order, it is the first trade in the market (E is charged once per market), and n is whole.

**Rate sensitivity, typical daily swing, unrealised P&L (long; flip the sign for short)** [S1, S3, S15]

```math
S = N \frac{T_{rem}}{365} \times 0.01 \qquad \text{dailyRange} = S \cdot \frac{\sigma_d}{0.01} \qquad \text{PnL}_{long} = N (r_{mark} - r_{fix}) \frac{T_{rem}}{365}
```

Checked: S matches [S3], and the 1.64 cross-check [S1] and the worked example's 0.01644 reproduce. dailyRange matches [S3]. Dividing sigmaD by 0.01 converts a decimal into percentage points, which is our reading because the docs don't state the units. PnL partly matches: no source gives a formula, but it uses the mark rate [S15], moves with it [S3] and reproduces the 3.28 ETH example in [S1].

**Margin** [S3]. Maintenance margin uses the same shape with `fMM` (66% of fIM [S15]).

```math
IM = f_{IM} \, |N| \, \frac{\max(T_{rem}, t_{floor})}{365} \, \max(|r_{mark}|, r_{floor})
```

Checked: Matches [S3]. fMM is 66% of fIM and the time unit is years [S15]. "Higher of the two floors" is read as both floors applying, matching the [S3] formula. [S15] gives a simplified formula with no time floor, so the spec follows [S3]. The worked example's 0.19726 and 0.25604 reproduce.

**Liquidation.** A position can be liquidated once `C + PnL < MM`, where `C` is the current collateral balance [S3]. MM depends on the mark rate through the floors and |rMark|, so it changes as the mark rate moves against the position and the answer is piecewise. Solve numerically (bisection is fine). A balance exactly equal to MM is not liquidatable yet. `cushionAt` returns C + PnL − MM at a given mark rate, so below 0 means liquidatable. The planner searches in the adverse direction only (up for a short, down for a long), doubling the step out to ±512 points from rFix, then bisects. It returns null when the position is already liquidatable at rMark = rFix or no crossing is found, and `liquidationStatus` tells the UI which. A liquidated position is closed at the mark rate. The penalty is 25% to 50% of MM [S3], plus a protocol fee [S2].

Checked: Matches [S3]. The trigger is net balance (C + PnL) below MM. [S15] says the same. The table in [S29] counts a health ratio of exactly 1.0 (balance equal to MM) as liquidatable, but its text says "drops below" and the contract code requires a health ratio below 1.0 [S30], so the planner doesn't count a tie. We read the public code (file last changed 11 Aug 2025) and haven't checked it against the live contract. Above the floors the solve has a closed form, which reproduces the worked example's 34.1% and 12.3%. The penalty is k × MM, with k rising from 25% to 50% [S3]. The protocol fee only partly matches: [S2] describes it but gives no rate, so it is the fL input with its value TODO.

**Liquidation penalty** [S3]. Deducted from the liquidated user's remaining collateral, as the liquidator's incentive. k is 25% when the position first becomes liquidatable (health ratio 1.0) and rises linearly to 50% as it becomes more distressed. The planner returns both ends, with MM taken at the liquidation rate.

```math
\text{penalty} = k \cdot MM(r_{liq}) \qquad 0.25 \le k \le 0.50 \qquad MM(r_{liq}) = f_{MM} \, |N| \, \frac{\max(T_{rem}, t_{floor})}{365} \, \max(|r_{liq}|, r_{floor})
```

Checked: Partly matches. k × MM and the 25% and 50% ends match [S3]. [S3] gives no health ratio formula and no schedule between the ends, and says k can change when a market is in distress, so the planner shows a range, not one value. [S3] says the position is closed at the mark rate, which we read as the whole position. Using TRem assumes the mark rate reaches rLiq with TRem days left. Not in the worked example, so expected values come from Chengye's sheet.

**Form checks.** `validateInputs` checks what the user enters, so the form can show a message beside each field that needs changing. It takes the raw form values, where a blank is still `""`.

| Field | Rule |
| --- | --- |
| `side` | long or short |
| `N`, `T`, `TRem`, `h`, `fIM`, `fMM` | above 0 |
| `C`, `rFloor`, `tFloor`, `sigmaD`, `fT`, `fS`, `E`, `fL` | 0 or more |
| `rFix`, `rFloat`, `rMark` | any number |
| `T` and `TRem` | a whole number of settlements each, and `TRem` is not more than `T` |
| `fMM` | below `fIM` |
| `C` | at least IM, only at entry (`TRem` = `T`) |

Blank fields and text always get a message. `C` equal to IM is allowed. After entry, `C` isn't compared with IM, because settlements and fees can take the balance below it.

Checked: Partly matches. [S29] says a position can open when total initial margin is at or below total value. Total value includes unrealised P&L, which this check leaves out, so it assumes the mark rate is close to rFix at entry. [S3] says MM uses a lower factor than IM. The other rules are ours and match what the engine functions accept.

**Chart series.** Two series for the cumulative P&L chart, one value per settlement from now to maturity. Step k = 0 is now, and each step after it is one settlement. With n = 24 TRem / h settlements left, the balance has n + 1 values (k = 0 to n) and the liquidation level has n (k = 0 to n − 1).

```math
\text{balance}_k = C + k \left( \text{payment} - N f_s \frac{h}{8760} \right) \qquad \text{level}_k = MM(T_k) - \text{PnL}(T_k) \qquad T_k = T_{rem} - \frac{k h}{24}
```

The payment is the settlement payment above with rFloat held constant. MM and PnL use the formulas above with rMark held constant and T_k days left, so MM uses both floors at every step. The position can be liquidated at step k when balance_k is below level_k, the same rule as `C + PnL < MM`.

Checked: Ours. Not in the docs, built from the settlement payment [S1], the settlement fee [S2], and margin and the liquidation rule [S3]. Chengye's sheet values (issue #58) reproduce to 5 dp at k = 0, 1, 90 and 180 for the balance and k = 0, 90 and 179 for the level. Assumptions: C is the balance now, so the taker and entrance fees are already paid (see net locked in). rFloat and rMark stay constant. The last settlement is at maturity, so the balance includes it. The docs don't say this outright, and the backtest assumes the same. The level has no value at maturity, because there is nothing left to liquidate. The balance doesn't stop at liquidation, so it can keep falling below the level and below 0. With rMark equal to the liquidation rate, level_0 equals C.

## Engine functions

These are implemented in `planner/src/engine/boros.js`. Signatures were fixed at the 6 Dec gate, except six that were added later: `liquidationStatus` on 16 Dec, so the UI can explain a null liquidation rate, `validateInputs` on 19 Dec, so the form can show messages for invalid inputs, `cumulativeBalance` and `liquidationLevel` on 21 Dec, for the cumulative P&L chart, and `breakEven` and `cushionAt` on 25 Dec, to move that maths out of the UI.

| Function | Returns |
| --- | --- |
| `settlementCount(T, h)` | number of settlements |
| `periodPayment({ side, N, rFix, rFloat, h })` | collateral units for one settlement |
| `totalSettlement({ side, N, rFix, rFloatPath, h })` | collateral units over the path |
| `fixedLeg({ N, rFix, T })` | collateral units. Positive when rFix > 0 (long pays, short receives). Negative when rFix < 0 (long receives, short pays) |
| `netLockedIn({ N, rFix, fT, fS, E, T })` | collateral units, hedger only |
| `takerFee({ N, fT, T })` | collateral units |
| `settlementFees({ N, fS, T })` | collateral units |
| `effectiveFixedRate({ rFix, fT, fS, E, N, T })` | decimal per year |
| `breakEven({ rFix, fT, fS, E, N, T })` | decimal per year, long only |
| `rateSensitivity({ N, TRem })` | collateral units per 1 point move |
| `dailyRange({ N, TRem, sigmaD })` | collateral units |
| `unrealisedPnl({ side, N, rFix, rMark, TRem })` | collateral units |
| `margin({ factor, N, TRem, tFloor, rMark, rFloor })` | collateral units (IM or MM) |
| `cushionAt({ side, N, rFix, C, rMark, TRem, fMM, tFloor, rFloor })` | collateral units, C + PnL − MM. Liquidatable when below 0 |
| `liquidationRate({ side, N, rFix, C, TRem, fMM, tFloor, rFloor })` | decimal per year, or null when already liquidatable at rMark = rFix, or not liquidatable within ±512 points of rFix in the adverse direction. `liquidationStatus` says which |
| `liquidationPenalty({ side, N, rFix, C, TRem, fMM, tFloor, rFloor })` | `{ low, high }` in collateral units (25% and 50% of MM at the liquidation rate), or null whenever `liquidationRate` is null |
| `liquidationStatus({ side, N, rFix, C, TRem, fMM, tFloor, rFloor })` | `"ALREADY_LIQUIDATABLE"`, `"NOT_LIQUIDATABLE"` (not within ±512 points of rFix) or `"LIQUIDATABLE"` |
| `liquidationFee({ N, fL, TRem })` | collateral units, fL TODO |
| `validateInputs(inputs)` | messages keyed by input name, or `{}` when every input is fine |
| `cumulativeBalance({ side, N, rFix, rFloat, C, TRem, fS, h })` | array of n + 1 balances in collateral units, from now (C) to maturity |
| `liquidationLevel({ side, N, rFix, rMark, TRem, fMM, tFloor, rFloor, h })` | array of n levels in collateral units, from now to the last settlement before maturity |

## Scenarios

1. **Flat:** funding stays at the entry implied APR.
2. **Funding dries up:** 0% for the whole period.
3. **Funding flips negative:** -5%.
4. **Funding spikes:** 30%.
5. **Rate shock:** mark rate jumps by 10 points, and separately by 11.15 points, the largest 24-hour rise in the Binance ETHUSDT data (`analysis/mark-move-findings.md`).

A 60-day historical replay was planned and dropped on 25 Dec. The backtest already replays real funding across past markets.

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

Checked: Recomputed in a spreadsheet, every value matches to 5 d.p.

## Sources

- [S1] [Boros Chapter 4: Settlement](https://docs.pendle.finance/boros-academy/the-basics/chapter-4-settlement)
- [S2] [Boros Fees](https://docs.pendle.finance/boros-docs/boros-systems/fees)
- [S3] [Boros Margin and Liquidations](https://docs.pendle.finance/boros-docs/boros-systems/margin-and-liquidations)
- [S15] [Boros Glossary](https://docs.pendle.finance/boros-docs/about-boros/glossary)
- [S16] [Boros Order Book: Mark Rate](https://docs.pendle.finance/boros-docs/boros-systems/orderbook#mark-rate)
- [S29] [Boros Developer Docs: Margin](https://docs.pendle.finance/boros-dev/Mechanics/Margin)
- [S30] [Boros contract code: LiquidationViewUtils.sol](https://github.com/pendle-finance/boros-core-public/blob/78403bfe26d9a4c2cf8121726f4d6d9c1539009c/contracts/core/market/margin/LiquidationViewUtils.sol)
