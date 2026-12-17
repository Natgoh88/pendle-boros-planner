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

A PT buyer locks in an implied yield through the difference
between the purchase price and expected redemption value
at maturity. This return is denominated in the market's
accounting asset rather than USD. [S5, S9]

#### Running example: PT-wstETH

The selected market is PT-wstETH on Ethereum, maturing
on 30 December 2027. Historical market data was recovered
for 13 December 2026 at 14:00 UTC. [S14, S18]

| Parameter | Value |
| --- | ---: |
| Total market TVL [S18] | $3,459,356.99 |
| PT price (USD) [S18] | $1,440.58 |
| stETH price (USD) [S19] | $1,478.83 |
| PT price (stETH) | 0.97414 |
| Days to maturity | 381.41667 |
| Underlying APY [S18] | 2.31% |
| Reported implied APY [S18] | 2.53% |
| Independently calculated APY | 2.54% |

#### Independent implied APY calculation

The PT price in its accounting asset is obtained by dividing
the USD price of PT by the USD price of stETH:

$$
P_{PT} = \frac{P_{PT,USD}}{P_{stETH,USD}}
\approx 0.97414
$$

Assuming redemption at par, the expected holding-period
return is:

$$
R = \frac{1-P_{PT}}{P_{PT}}
\approx 2.65\%
$$

Using a 365-day year, the annualised implied yield is:

$$
APY = \left(\frac{1}{P_{PT}}\right)^{365/T}-1
$$

$$
APY \approx
\left(\frac{1}{0.97414}\right)^{365/381.41667}-1
\approx 2.54\%
$$

where T is the remaining number of days until maturity.
[S5, S9]

#### Explaining the APY discrepancy

The independently calculated implied APY of 2.54% exceeds
Pendle's reported implied APY of 2.53% by 1.04 basis points,
calculated using unrounded inputs.

The discrepancy may arise from differences in pricing
methodology, since the independent calculation uses the
ratio of USD asset prices rather than Pendle's directly
implied market exchange rate. The observations were also
recorded 19 seconds apart. [S9, S18, S19]

The close agreement supports the discounted-principal
interpretation of PT pricing. However, the calculated APY
remains conditional on successful redemption at par and
excludes transaction fees, slippage and potential principal
impairment. [S5, S8, S10]

Historical observations were recovered on 15 December 2026.
All calculations use unrounded inputs; displayed figures
are rounded according to the project's numerical conventions.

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
