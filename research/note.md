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

Suppose you buy one PT-wstETH and hold it to maturity. How much wstETH should you expect back? The clue is in the full market name, **PT-wstETH (stETH)**. The asset in brackets is the unit Pendle uses to measure principal. If redemption works as expected, you receive **one stETH worth of wstETH**. The number of wstETH tokens you receive depends on how much stETH each one represents at maturity. [S5, S6, S14]

That distinction matters because wstETH is a wrapped form of Lido's stETH. As staking rewards accrue, each wstETH represents more stETH. Someone holding wstETH directly benefits from that increase. A principal token (PT) buyer gives up those future rewards in exchange for buying the principal at a discount. [S5, S6, S31]

Pendle makes this trade possible by wrapping the yield-bearing asset in a standardised yield token (SY). A holder can split SY into a PT and a yield token (YT). The PT carries the claim on principal. The YT receives the yield generated up to maturity. The two trade separately, so a buyer can purchase PT directly without ever holding YT. [S5, S6]

![Pendle PT and Boros funding rate mechanics](diagram/mechanics.drawio.png)

*Figure 1. Pendle separates principal from future yield,
while Boros enables the exchange of fixed and floating
funding rate exposure. [S1, S3, S5, S6, S8, S15, S22, S28]*

### What is fixed, and in what units

A PT pays no periodic interest. The buyer earns the difference between what they pay today and what they can redeem at maturity. Assuming full redemption, the purchase price determines the gross return in the accounting asset. The time left to maturity determines how that return translates into an annual rate. [S5, S7, S9]

#### Running example: PT-wstETH

On 13 December 2026 at 14:00 UTC, one PT in the Ethereum market maturing on 30 December 2027 cost about **0.97414 stETH**. We recovered the historical quotes on 15 December. A buyer paying that price would gain **0.02586 stETH** if they redeemed in full. Relative to the amount spent, that works out to a **2.65% return** over roughly 381 days. [S14, S18, S19]

Annualising that return gives an **annual percentage yield (APY) of 2.54%**, close to the **2.53%** Pendle reported. We used a separate stETH price from DefiLlama. The [APY appendix](pt-apy.md) shows the calculation, why the estimates can differ and how to check Pendle's figure using the saved market data. [S6, S9, S18, S19]

### Assumptions behind the fixed outcome

The example assumes the buyer can trade at the quoted price, hold through maturity and redeem in full. A large order can move the price against the buyer. Paying more for the same claim leaves a smaller discount. Swap fees and gas further reduce the gain. [S5, S9, S10]

Full redemption also depends on the backing of the PT. Pendle tracks the highest recorded exchange rate for the yield-bearing asset, called the watermark. If each wstETH represents less stETH at maturity than it did at that high point, the PT can redeem for less than one stETH worth. [S8]

Some impairment would still leave the buyer ahead. The break-even point in our example is 0.97414 stETH per PT before costs. Below that, even a buyer who waited until maturity would lose stETH. [S8, S18, S19]

### Risks that remain

**Depeg.** Even with full redemption, stETH could trade at a discount to ETH. A buyer measuring returns in dollars also faces changes in the price of ETH. In our example, the buyer paid USD 1,440.58. If the redemption proceeds sell for less than that, the buyer loses dollars despite earning more stETH. [S18, S19, S31]

**Smart contracts.** A bug in Pendle could prevent the buyer from redeeming. A failure in Lido's contracts could damage the backing of the asset itself. The buyer depends on both systems throughout the trade. [S10, S31]

**Selling early.** A buyer who needs cash before maturity sells at the prevailing market price. If new buyers demand a higher yield for the same remaining term, they will pay less for the same claim. Thin liquidity can make a large sale especially costly. [S7, S11, S12]

**Yield and points.** The underlying APY of 2.31% in our snapshot reflects past performance. Staking rewards could rise enough for holding wstETH directly to beat the PT. Where a programme awards points to YT holders, the PT buyer also gives up those points. [S5, S6, S13, S18]

**Rollover.** The original discount covers only the period until maturity. To keep earning a fixed return, the buyer needs to buy another PT with a later maturity. The rate available then could be lower. [S5, S32]

**Looped PT collateral.** Where a lender accepts PT as collateral, a buyer can pledge it, borrow, buy more PT and repeat. Rising borrowing costs can consume the discount. If the lender's price oracle marks down the collateral enough, the lender can liquidate the position before maturity. Someone who pays entirely with their own funds avoids this liquidation risk. [S10, S11]

## Part B: What fixing a funding rate on Boros means (Renee)

### How a Boros position works

Boros lets people trade the funding rate of a perp. The unit is called a YU. One YU-ETHUSDT-Binance pays the floating funding on 1 ETH of the Binance ETHUSDT perp until maturity. [S15]

Every trade has two sides. Long YU pays a fixed rate and receives the floating rate. Short YU pays the floating rate and receives the fixed rate. The fixed rate is the implied APR at the moment you enter. [S1]

Our example is Alex, who is long 10 ETH spot and short 10 ETH of the ETHUSDT perp on Binance. The two sides roughly cancel ETH price moves, so the income is the funding. That funding changes all the time and can turn negative, and then Alex pays instead of getting paid. [S21] To fix it, Alex shorts 10 YU, the same size as the perp.

Boros settles every 8 hours for Binance markets, at the same time as Binance funding. The difference between the fixed and floating rate is added to or taken from Alex's collateral. [S1] So Alex receives floating funding on Binance, pays it out on Boros, and is left with the fixed rate.

### What is fixed

On 13 Dec 2026 at 14:32 UTC, the quoted rate on our market was 4.02% a year, with about 46 days to maturity. [S33] On 10 ETH, that is about 0.0507 ETH over the whole period.

Fees come out of this. Alex pays a taker fee to open, a settlement fee every period and a one-time entrance fee. [S2] Together they are about 0.0022 ETH, which leaves about 0.0485 ETH, or 3.85% a year. The snapshot did not record the entrance fee, so we used the 0.00027 ETH example from the Boros docs. [S2, docs/spec.md]

If everything goes to plan, Alex ends up with that amount whether funding goes to zero, turns negative or spikes. This is the useful part of Boros. It also works in both directions. If funding averages 30%, Alex still keeps only 3.85% and gives up the rest.

Three things limit what "fixed" means here. The rate is in ETH, so its USD value still moves. It covers 10 ETH of notional and nothing more. It also ends at maturity, on 29 January 2027 for our market, and after that Alex has to take whatever rate is on offer.

### Costs and exposures outside the rate

**Liquidation.** This is the biggest one. Boros values the position at the mark rate, which is an average of recent trades. [S16] If the mark rate rises, the short YU loses value on paper, and the maintenance margin goes up as well. When collateral plus unrealised P&L falls below that margin, the position can be closed. Alex then pays a penalty and a protocol fee, and is back on floating funding. [S2, S3]

How likely this is depends on the collateral. The minimum to open our example is about 0.049 ETH. With only that posted, a rise from 4.02% to about 5.3% is enough to be liquidated. With 0.3 ETH, the rate has to reach about 19%. With 1 ETH, it has to reach about 58%. [docs/spec.md formula, 13 Dec snapshot inputs]

Alex can be right about funding and still lose the hedge. The mark rate and the settlement payments move separately, so one can go against Alex while the other is fine. [S1] If Alex does survive to maturity, the paper loss shrinks to zero. [S3]

**Cash in the wrong account.** Alex's gain and loss sit in two different places. If funding averaged 30% for the 46 days, Alex would collect about 0.378 ETH on Binance and pay out about 0.327 ETH from the Boros collateral. The total is still fine, but someone who posted 0.3 ETH would have to top up Boros along the way. It also works the other way round. A jump in the ETH price can liquidate the Binance short even when the Boros side is healthy.

**Funding mismatch.** The hedge cancels only if Binance pays Alex the same rate that Boros reads, on the same size. Binance pays every 8 hours by default but can change the interval. [S21] If Alex closes part of the perp and forgets the YU, the leftover YU is a bet on funding and not a hedge.

**Liquidity.** The 4.02% is a quote and not a promise. On 13 Dec our market showed 143.5 ETH of open interest and no trading volume in the past 24 hours. [S33] A 10 YU order might not get the full size at that rate, and closing early could be expensive. Blockworks, which is independent of Pendle, also says hedging only works if the order book is liquid enough. [S23]

**Forced closing and contract risk.** In extreme cases Boros can close a healthy position to cover one that is failing, and losses can be shared. [S20] The contracts can also be upgraded or paused, and liquidations are done by accounts that Pendle approves. [S22] None of this is included in the 3.85%.

So Alex does swap a floating rate for a fixed one, but the result still depends on margin. The fixed rate is best read as what Alex gets if nothing goes wrong before 29 January. Most of what we know about how Boros works comes from Pendle's own docs, so those claims are theirs and not independently checked.

## PT vs Boros compared (Minzhe and Renee)

| | Pendle PT | Boros short YU |
| --- | --- | --- |
| What is fixed | Implied yield determined by the purchase discount and expected redemption value, conditional on successful redemption at maturity. [S5, S8, S9] | The funding rate quoted at entry (implied APR), before fees, if the position is held to maturity and not liquidated. [S1, S2, S3] |
| Units it's fixed in | Market-specific accounting asset (stETH in the running example), rather than USD. [S5, S14] | A yearly rate paid in the market's collateral asset (ETH in the running example), not USD. [S1, S15] |
| How cash flows arrive | Principal redemption at maturity; no periodic underlying yield payments to the PT holder. [S5, S7] | A payment every 8 hours on Binance markets, added to or taken from collateral, until maturity. [S1] |
| Collateral and margin | Upfront purchase cost; no additional margin required for an unleveraged PT holding. [S5, S7] | Initial margin to open, then a maintenance margin that rises when the mark rate rises. [S3] |
| Can you be liquidated | No for an unleveraged PT holding; liquidation risk may arise when PT is used as borrowing collateral. [S5, S11] | Yes. It happens when collateral plus unrealised P&L falls below maintenance margin, with a penalty and a fee on top. [S2, S3] |
| Exiting early | Sell at prevailing market prices, subject to implied yield movements, liquidity, fees and slippage. [S7, S9, S10] | Close at the market's current rate, which can mean a gain or a loss, and pay another taker fee on a market order. [S1, S2] |
| Who it's for | Holders seeking a predetermined implied return in their accounting asset while accepting underlying asset and protocol risks. [S5, S7, S8] | Traders who collect floating funding and want a steadier rate, and who can watch their margin. Alex is our example. [S1, S3] |

## Did fixing pay? Backtest on Boros history (Renee, numbers from Tasty)

<!-- Chart: research/exhibit/. Then three to five sentences on what it shows. -->

### Method in brief

### Caveats

## What the marketing leaves out

<!-- The one finding that challenges Pendle or Boros marketing, backed by the backtest or the planner. -->

## Counter-thesis and what would prove us wrong

## Is blockchain needed? (Minzhe)

Neither payoff requires a blockchain. A central intermediary could keep separate records of who owns the principal and who receives the yield. It could also settle a fixed rate against a floating one. Pendle's smart contracts turn principal and yield into separate tokens. According to Pendle, a buyer can trade the PT separately from the YT or use it as collateral in another protocol that accepts it. [S5, S6] Boros uses the blockchain to settle Alex's swap against posted collateral. Binance still sets the funding rate off-chain. An oracle supplies that rate to Boros, which credits or debits Alex's collateral based on the difference between the fixed and floating rates. [S1, S22, S28] If the oracle reports a different rate from the one Binance applies to Alex's position, the two floating payments no longer cancel.

## Conflicts of interest

<!-- Nathaniel collects these. List anyone holding PENDLE or Pendle/Boros positions, or write "None declared". -->

## Sources

See `research/source_ledger.csv`.
