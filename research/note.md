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

Boros lets people trade the funding rate of a perp. The unit is called a YU. One YU-ETHUSDT-Binance pays the floating funding on 1 ETH of the Binance ETHUSDT perp until maturity. [S15]

Every trade has two sides. Long YU pays a fixed rate and receives the floating rate. Short YU pays the floating rate and receives the fixed rate. The fixed rate is the implied APR at the moment you enter. [S1]

Our example is Alex, who is long 10 ETH spot and short 10 ETH of the ETHUSDT perp on Binance. The two sides roughly cancel ETH price moves, so the income is the funding. That funding changes all the time and can turn negative, and then Alex pays instead of getting paid. [S21] To fix it, Alex shorts 10 YU, the same size as the perp.

Boros settles every 8 hours for Binance markets, at the same time as Binance funding. The difference between the fixed and floating rate is added to or taken from Alex's collateral. [S1] So Alex receives floating funding on Binance, pays it out on Boros, and is left with the fixed rate.

### What is fixed

On 13 Dec 2026 at 14:32 UTC, the quoted rate on our market was 4.02% a year, with about 46 days to maturity. [13 Dec snapshot] On 10 ETH, that is about 0.0507 ETH over the whole period.

Fees come out of this. Alex pays a taker fee to open, a settlement fee every period and a one-time entrance fee. [S2] Together they are about 0.0022 ETH, which leaves about 0.0485 ETH, or 3.85% a year. The snapshot did not record the entrance fee, so we used the 0.00027 ETH example from the Boros docs. [S2, docs/spec.md]

If everything goes to plan, Alex ends up with that amount whether funding goes to zero, turns negative or spikes. This is the useful part of Boros. It also works in both directions. If funding averages 30%, Alex still keeps only 3.85% and gives up the rest.

Three things limit what "fixed" means here. The rate is in ETH, so its USD value still moves. It covers 10 ETH of notional and nothing more. It also ends at maturity, on 29 January 2027 for our market, and after that Alex has to take whatever rate is on offer.

### Costs and exposures outside the rate

**Liquidation.** This is the biggest one. Boros values the position at the mark rate, which is an average of recent trades. [S16] If the mark rate rises, the short YU loses value on paper, and the maintenance margin goes up as well. When collateral plus unrealised P&L falls below that margin, the position can be closed. Alex then pays a penalty and a protocol fee, and is back on floating funding. [S2, S3]

How likely this is depends on the collateral. The minimum to open our example is about 0.049 ETH. With only that posted, a rise from 4.02% to about 5.3% is enough to be liquidated. With 0.3 ETH, the rate has to reach about 19%. With 1 ETH, it has to reach about 58%. [docs/spec.md formula, 13 Dec snapshot inputs]

Alex can be right about funding and still lose the hedge. The mark rate and the settlement payments move separately, so one can go against Alex while the other is fine. [S1] If Alex does survive to maturity, the paper loss shrinks to zero. [S3]

**Cash in the wrong account.** Alex's gain and loss sit in two different places. If funding averaged 30% for the 46 days, Alex would collect about 0.378 ETH on Binance and pay out about 0.327 ETH from the Boros collateral. The total is still fine, but someone who posted 0.3 ETH would have to top up Boros along the way. It also works the other way round. A jump in the ETH price can liquidate the Binance short even when the Boros side is healthy.

**Funding mismatch.** The hedge cancels only if Binance pays Alex the same rate that Boros reads, on the same size. Binance pays every 8 hours by default but can change the interval. [S21] If Alex closes part of the perp and forgets the YU, the leftover YU is a bet on funding and not a hedge.

**Liquidity.** The 4.02% is a quote and not a promise. On 13 Dec our market showed 143.5 ETH of open interest and no trading volume in the past 24 hours. [13 Dec snapshot] A 10 YU order might not get the full size at that rate, and closing early could be expensive. Blockworks, which is independent of Pendle, also says hedging only works if the order book is liquid enough. [S23]

**Forced closing and contract risk.** In extreme cases Boros can close a healthy position to cover one that is failing, and losses can be shared. [S20] The contracts can also be upgraded or paused, and liquidations are done by accounts that Pendle approves. [S22] None of this is included in the 3.85%.

So Alex does swap a floating rate for a fixed one, but the result still depends on margin. The fixed rate is best read as what Alex gets if nothing goes wrong before 29 January. Most of what we know about how Boros works comes from Pendle's own docs, so those claims are theirs and not independently checked.

## PT vs Boros compared (Minzhe and Renee)

| | Pendle PT | Boros short YU |
| --- | --- | --- |
| What is fixed | | The funding rate quoted at entry (implied APR), before fees, if the position is held to maturity and not liquidated. [S1, S2, S3] |
| Units it's fixed in | | A yearly rate paid in the market's collateral asset (ETH in the running example), not USD. [S1, S15] |
| How cash flows arrive | | A payment every 8 hours on Binance markets, added to or taken from collateral, until maturity. [S1] |
| Collateral and margin | | Initial margin to open, then a maintenance margin that rises when the mark rate rises. [S3] |
| Can you be liquidated | | Yes. It happens when collateral plus unrealised P&L falls below maintenance margin, with a penalty and a fee on top. [S2, S3] |
| Exiting early | | Close at the market's current rate, which can mean a gain or a loss, and pay another taker fee on a market order. [S1, S2] |
| Who it's for | | Traders who collect floating funding and want a steadier rate, and who can watch their margin. Alex is our example. [S1, S3] |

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
