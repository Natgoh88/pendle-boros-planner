# Pendle principal tokens and Boros fixed funding: what do you actually lock in?

NUS FinTech Society, Team 2. Nathaniel Goh (lead), Minzhe Lim, Renee, Kabir Basu, Alger Yu, Tasty Salmon.

Data as of 13 Dec 2026 unless stated. Simulated funds only. Not financial advice.

<!--
Headings below are placeholders until the club confirms its report headings.
Keep each section concise. Every number needs a ledger id like [S12] or a calc sheet / notebook reference like [Calc: row 8] or [Backtest: cell 14].
-->

## Summary

<!-- Nathaniel writes this last, during the review window. 4 to 5 sentences: the answer, the key number, the finding that challenges the marketing. -->

## Part A: What a principal token buyer locks in (Minzhe)

### How PTs work

Explain how Pendle separates yield-bearing assets into SY, PT and YT, allowing principal and future yield to be traded independently. [S5, S6, S7]

<!-- Point to the mechanics diagram: research/diagram/mechanics.png -->

### What is fixed, and in what units

Explain how the purchase discount, expected redemption value and remaining maturity determine the implied APY in the accounting asset, using PT-wstETH as the quantitative running example. [S5, S9, S14]

### Assumptions behind the fixed outcome

Identify the conditions necessary for the implied yield to materialise, including holding until maturity, successful redemption without principal impairment and continued protocol functionality. [S5, S8, S10]


### Risks that remain

Examine the remaining exposure to negative yield, underlying asset depreciation, smart contract vulnerabilities, interest rate movements, liquidity constraints and execution costs. [S8, S10, S11, S12, S13]

## Part B: What fixing a funding rate on Boros means (Renee)

### How a Boros position works

### What is fixed

### Costs and exposures outside the rate

## PT vs Boros compared (Minzhe and Renee)

| | Pendle PT | Boros short YU |
| --- | --- | --- |
| What is fixed | Implied yield determined by the purchase discount and expected redemption value, conditional on successful redemption at maturity. [S5, S8, S9] | |
| Units it's fixed in | Market-specific accounting asset (stETH in the running example), rather than USD. [S5, S14] | |
| How cash flows arrive | Principal redemption at maturity; no periodic underlying yield payments to the PT holder. [S5, S7] | |
| Collateral and margin | Upfront purchase cost; no additional margin required for an unleveraged PT holding. [S5, S7] | |
| Can you be liquidated | No for an unleveraged PT holding; liquidation risk may arise when PT is used as borrowing collateral. [S5, S11] | |
| Exiting early | Sell at prevailing market prices, subject to implied yield movements, liquidity, fees and slippage. [S7, S9, S10] | |
| Who it's for | Holders seeking a predetermined implied return in their accounting asset while accepting underlying asset and protocol risks. [S5, S7, S8] | |

## Did fixing pay? Backtest on Boros history (Renee, numbers from Tasty)

<!-- Chart: research/exhibit/. Then three to five sentences on what it shows. -->

### Method in brief

### Caveats

## What the marketing leaves out

<!-- The one finding that challenges Pendle or Boros marketing, backed by the backtest or the planner. -->

## Counter-thesis and what would prove us wrong

## Is blockchain needed? (Minzhe)

## Conflicts of interest

<!-- Nathaniel collects these. List anyone holding PENDLE or Pendle/Boros positions, or write "None declared". -->

## Sources

See `research/source_ledger.csv`.
