# Pendle principal tokens and Boros fixed funding: what do you actually lock in?

NUS FinTech Society, Team 2. Nathaniel Goh (lead), Minzhe Lim, Renee, Kabir Basu, Alger Yu, Tasty Salmon.

Part A and the blockchain section are by Minzhe. Part B and the backtest write-up are by Renee. Tasty ran the backtest and collected the data. Kabir and Alger built the planner. Nathaniel edited the note.

Data as of 13 Dec 2026 unless stated. Simulated funds only. Not financial advice.

<!--
Headings below are placeholders until the club confirms its report headings.
Keep each section concise. Every number needs a ledger id like [S12] or a calc sheet / notebook reference like [Calc: row 8] or [Backtest: cell 14].
-->

## Summary

Both products fix a rate, but neither one guarantees the final result. A buyer of our example PT locks in about 2.54% a year, measured in stETH, if they hold to maturity and it redeems in full. [S14, S18, S19] A trader who shorts YU on Boros swaps changing funding for a fixed rate, which was 4.02% a year on 13 Dec 2026, or 3.85% after fees. [S2, S33]

The Boros rate only holds if the position isn't liquidated first. We simulated 446 positions on past Boros markets. Fixing beat floating 54% of the time, and the average gain was 0.42 points a year. But with 1.5 times the initial margin posted, 8.1% of the positions were liquidated before maturity. [backtest, summary.csv] Pendle's hedging guide tells someone hedging the funding they receive to look only at the current rate, and never mentions collateral or liquidation. [S34] We found that collateral is what decides whether the fixed rate lasts.

## Part A: What a principal token buyer locks in

### How PTs work

Suppose someone buys one PT-wstETH and holds it to maturity. How much wstETH do they get back? The full market name, **PT-wstETH (stETH)**, gives the answer. The asset in brackets is the unit Pendle uses to measure principal. If redemption works as expected, the buyer receives **one stETH worth of wstETH**. The number of wstETH tokens depends on how much stETH each one represents at maturity. [S5, S6, S14]

That distinction matters because wstETH is a wrapped form of Lido's stETH. As staking rewards accrue, each wstETH represents more stETH. Someone holding wstETH directly benefits from that increase. A principal token (PT) buyer gives up those future rewards in exchange for buying the principal at a discount. [S5, S6, S31]

Pendle makes this trade possible by wrapping the yield-bearing asset in a standardised yield token (SY). A holder can split SY into a PT and a yield token (YT). The PT carries the claim on principal. The YT receives the yield generated up to maturity. The two trade separately, so a buyer can purchase PT directly without ever holding YT. [S5, S6] Most of what we know about how PTs work comes from Pendle's own docs, so those claims are theirs and not independently checked.

![Pendle PT and Boros funding rate mechanics](diagram/mechanics.drawio.png)

*Figure 1. Pendle separates principal from future yield,
while Boros enables the exchange of fixed and floating
funding rate exposure. [S1, S3, S5, S6, S8, S15, S22, S28]*

### What is fixed, and in what units

A PT pays no periodic interest. The buyer earns the difference between what they pay today and what they can redeem at maturity. Assuming full redemption, the purchase price determines the gross return in the accounting asset. The time left to maturity determines how that return translates into an annual rate. [S5, S7, S9]

#### Running example: PT-wstETH

On 13 Dec 2026 at 14:00 UTC, one PT in the Ethereum market maturing on 30 Dec 2027 cost about **0.97414 stETH**. We pulled these past quotes on 15 Dec. A buyer paying that price would gain **0.02586 stETH** if they redeemed in full. Relative to the amount spent, that works out to a **2.65% return** over roughly 381 days. [S14, S18, S19]

Annualising that return gives an **annual percentage yield (APY) of 2.54%**, close to the **2.53%** Pendle reported. We used a separate stETH price from DefiLlama. The [APY appendix](pt-apy.md) shows the calculation, why the estimates can differ and how to check Pendle's figure using the saved market data. [S6, S9, S18, S19]

### Assumptions behind the fixed outcome

The example assumes the buyer can trade at the quoted price, hold to maturity and redeem in full. A large order can push the price up, which leaves a smaller discount. Swap fees and gas reduce the gain further. [S5, S9, S10]

Full redemption also depends on the backing of the PT. Pendle tracks the highest recorded exchange rate for the yield-bearing asset, called the watermark. If each wstETH represents less stETH at maturity than it did at that high point, the PT can redeem for less than one stETH worth. [S8]

A small shortfall would still leave the buyer ahead. In our example, the break-even point is 0.97414 stETH per PT before costs. Below that, even a buyer who waited until maturity would lose stETH. [S8, S18, S19]

### Risks that remain

**Depeg.** Even with full redemption, stETH could trade at a discount to ETH. A buyer measuring returns in dollars also faces changes in the price of ETH. In our example, the buyer paid USD 1,440.58. If the redemption proceeds sell for less than that, the buyer loses dollars despite earning more stETH. [S18, S19, S31]

**Smart contracts.** A bug in Pendle could prevent the buyer from redeeming. A failure in Lido's contracts could damage the backing of the asset itself. The buyer depends on both systems throughout the trade. [S10, S31]

**Selling early.** A buyer who needs cash before maturity sells at the prevailing market price. If new buyers demand a higher yield for the same remaining term, they will pay less for the same claim. Thin liquidity can make a large sale especially costly. [S7, S11, S12]

**Yield and points.** The 2.31% underlying APY in our snapshot is what wstETH earned in the past. Staking rewards could rise enough for holding wstETH directly to beat the PT. Where a programme awards points to YT holders, the PT buyer also gives up those points. [S5, S6, S13, S18]

**Rollover.** The original discount covers only the period until maturity. To keep earning a fixed return, the buyer needs to buy another PT with a later maturity. The rate available then could be lower. [S5, S32]

**Looped PT collateral.** Where a lender accepts PT as collateral, a buyer can pledge it, borrow, buy more PT and repeat. Rising borrowing costs can consume the discount. If the lender's price oracle marks down the collateral enough, the lender can liquidate the position before maturity. Someone who pays entirely with their own funds avoids this liquidation risk. [S10, S11]

## Part B: What fixing a funding rate on Boros means

### How a Boros position works

A perp is a futures contract that never expires, and its traders pay each other funding to keep its price near the spot price. [S21] Boros lets people trade that funding rate. The unit is called a YU. One YU-ETHUSDT-Binance pays the floating funding on 1 ETH of the Binance ETHUSDT perp until maturity. [S15]

Every trade has two sides. Long YU pays a fixed rate and receives the floating rate. Short YU pays the floating rate and receives the fixed rate. The fixed rate is the implied APR at the moment you enter. [S1]

Our example is Alex, who is long 10 ETH spot and short 10 ETH of the ETHUSDT perp on Binance. The two sides roughly cancel ETH price moves, so the income is the funding. That funding changes all the time and can turn negative, and then Alex pays instead of getting paid. [S21] To fix it, Alex shorts 10 YU, the same size as the perp.

Boros settles every 8 hours for Binance markets, at the same time as Binance funding. The difference between the fixed and floating rate is added to or taken from Alex's collateral. [S1] So Alex receives floating funding on Binance, pays it out on Boros, and is left with the fixed rate.

### What is fixed

On 13 Dec 2026 at 14:32 UTC, the quoted rate on our market was 4.02% a year, with about 46 days to maturity. [S33] On 10 ETH, that is about 0.0507 ETH over the whole period.

Fees come out of this. Alex pays a taker fee to open, a settlement fee every period and a one-time entrance fee. [S2] Together they are about 0.0022 ETH, which leaves about 0.0485 ETH, or 3.85% a year. The snapshot did not record the entrance fee, so we used the 0.00027 ETH example from the Boros docs. [S2, docs/spec.md]

If everything goes to plan, Alex ends up with that amount whether funding goes to zero, turns negative or spikes. This is the useful part of Boros. It also works in both directions. If funding averages 30%, Alex still keeps only 3.85% and gives up the rest.

Three things limit what "fixed" means here. The rate is in ETH, so its USD value still moves. It covers 10 ETH of notional and nothing more. It also ends at maturity, on 29 Jan 2027 for our market, and after that Alex has to take whatever rate is on offer.

### Costs and exposures outside the rate

**Liquidation.** This is the biggest one. Boros values the position at the mark rate, which is an average of recent trades. [S16] If the mark rate rises, the short YU loses value on paper, and the maintenance margin goes up as well. When collateral plus unrealised P&L falls below that margin, the position can be closed. Alex then pays a penalty and a protocol fee, and is back on floating funding. [S2, S3]

How likely this is depends on the collateral. The minimum to open our example is about 0.049 ETH. With only that posted, a rise from 4.02% to about 5.3% is enough to be liquidated. With 0.3 ETH, the rate has to reach about 19%. With 1 ETH, it has to reach about 58%. [docs/spec.md formula, 13 Dec snapshot inputs]

Alex can be right about funding and still lose the hedge. The mark rate and the settlement payments move separately, so one can go against Alex while the other is fine. [S1] If Alex does survive to maturity, the paper loss shrinks to zero. [S3]

**Cash in the wrong account.** Alex's gain and loss sit in two different places. If funding averaged 30% for the 46 days, Alex would collect about 0.378 ETH on Binance and pay out about 0.327 ETH from the Boros collateral. The total is still fine, but someone who posted 0.3 ETH would have to top up Boros along the way. It also works the other way round. A jump in the ETH price can liquidate the Binance short even when the Boros side is healthy.

**Funding mismatch.** The hedge cancels only if Binance pays Alex the same rate that Boros reads, on the same size. Binance pays every 8 hours by default but can change the interval. [S21] If Alex closes part of the perp and forgets the YU, the leftover YU is a bet on funding and not a hedge.

**Liquidity.** The 4.02% is a quote and not a promise. On 13 Dec our market showed 143.5 ETH of open interest and no trading volume in the past 24 hours. [S33] A 10 YU order might not get the full size at that rate, and closing early could be expensive. Blockworks, which is independent of Pendle, also says hedging only works if the order book is liquid enough. [S23]

**Forced closing and contract risk.** In extreme cases Boros can close a healthy position to cover one that is failing, and losses can be shared. [S20] The contracts can also be upgraded or paused, and liquidations are done by accounts that Pendle approves. [S22] None of this is included in the 3.85%.

So Alex does swap a floating rate for a fixed one, but the result still depends on margin. The fixed rate is best read as what Alex gets if nothing goes wrong before 29 Jan. Most of what we know about how Boros works comes from Pendle's own docs, so those claims are theirs and not independently checked.

## PT vs Boros compared

| | Pendle PT | Boros short YU |
| --- | --- | --- |
| What is fixed | Implied yield determined by the purchase discount and expected redemption value, conditional on successful redemption at maturity. [S5, S8, S9] | The funding rate quoted at entry (implied APR), before fees, if the position is held to maturity and not liquidated. [S1, S2, S3] |
| Units it's fixed in | Market-specific accounting asset (stETH in the running example), rather than USD. [S5, S14] | A yearly rate paid in the market's collateral asset (ETH in the running example), not USD. [S1, S15] |
| How cash flows arrive | Principal redemption at maturity; no periodic underlying yield payments to the PT holder. [S5, S7] | A payment every 8 hours on Binance markets, added to or taken from collateral, until maturity. [S1] |
| Collateral and margin | Upfront purchase cost; no additional margin required for an unleveraged PT holding. [S5, S7] | Initial margin to open, then a maintenance margin that rises when the mark rate rises. [S3] |
| Can you be liquidated | No for an unleveraged PT holding; liquidation risk may arise when PT is used as borrowing collateral. [S5, S11] | Yes. It happens when collateral plus unrealised P&L falls below maintenance margin, with a penalty and a fee on top. [S2, S3] |
| Exiting early | Sell at prevailing market prices, subject to implied yield movements, liquidity, fees and slippage. [S7, S9, S10] | Close at the market's current rate, which can mean a gain or a loss, and pay another taker fee on a market order. [S1, S2] |
| Who it's for | Holders seeking a predetermined implied return in their accounting asset while accepting underlying asset and protocol risks. [S5, S7, S8] | Traders who collect floating funding and want a steadier rate, and who can watch their margin. Alex is our example. [S1, S3] |

The two rates shouldn't be compared directly. The PT figure is an APY, which includes compounding, while the Boros figure is a simple yearly rate. [S9, docs/spec.md] They also cover different periods, about 381 days and 46 days.

## Did fixing pay? Backtest on Boros history

![Boros fixed versus realised funding and modelled survival](exhibit/backtest.png)

*Figure 2. Fixed rate at entry against realised funding for each window, with modelled liquidations marked. Simulated positions only. [backtest]*

The backtest asks a simple question: if someone like Alex had shorted 10 YU on past Boros markets and held to maturity, did the fixed rate beat the floating funding they gave up? Across 446 entry windows in 220 markets, the short side came out ahead after fees in 54% of them, with an average gain of 0.42 points a year. [backtest, summary.csv] So fixing roughly broke even. It worked like insurance, not like a source of extra profit.

The spread of outcomes matters more than the average. Windows that started 60 days before maturity were steady: 63% came out ahead and the worst was 3.73 points behind. Windows that started 14 days out had a worst case of 66 points behind. The five worst were all crude oil markets on Hyperliquid, where the short locked in a rate between -61% and -110% and funding then came in less negative. For ETHUSDT on Binance, Alex's market, 24 of 36 windows came out ahead, with an average gain of 1.06 points a year. [backtest, entry_results.csv]

The bigger risk was not getting there. With collateral of 1.5 times the initial margin, 36 of the 446 short positions (8.1%) were liquidated before maturity. That fell to 2.5% with twice the margin and 0.9% with three times. [backtest, summary.csv] On Alex's market, 5 of the 36 windows were liquidated at 1.5 times and none at twice the margin. [backtest, entry_results.csv] In 7 of the 36 cases at 1.5 times, the fixed rate would have beaten floating funding by maturity, so the trader was right about funding and still lost the hedge. [backtest, entry_results.csv]

### Method in brief

We replayed the 220 Boros markets with usable data that matured by 30 Nov 2026, using hourly mark rates and the recorded settlement payments. Each test position is 10 YU, opened at the recorded mid rate 60, 30 or 14 days before maturity, with 1.5, 2 or 3 times the initial margin as collateral. Fees are taken from Boros's settings, and margin follows docs/spec.md. A position counts as liquidated when collateral plus unrealised P&L falls below maintenance margin at any hourly check. The long side was also tested, as a separate comparison. Full method: analysis/backtest.ipynb and research/exhibit/README.md.

### Caveats

- The results are provisional. Today's fee and margin settings are assumed to have applied in the past, and the entrance fee is assumed to be zero.
- Entries fill at the mid rate with no slippage. On a thin market, a real 10 YU order could get a worse rate.
- Windows overlap, and 60-, 30- and 14-day entries on the same market are not independent. The 446 windows are fewer separate data points than they look.
- Gains assume holding to maturity, even for positions that were liquidated. Liquidation penalties and the perp side of Alex's trade are left out.
- The model checks margin once an hour, allows no top-ups and closes positions in full. Boros also has an extra margin rule near maturity that the model leaves out.
- Windows with missing data were dropped, and none of them were counted as survivors. A stricter check on 169 markets with no detected gaps gave similar results: 57% ahead and 8.2% liquidated. [backtest, README.md]
- This is a model of the past, not a forecast. It does not show that any real position was safe.

## What the marketing leaves out

Boros presents fixing as simple. Pendle's docs say a trader with a cash-and-carry position can lock in the current rate by opening a short YU position. [S35] Pendle's hedging guide goes further: someone hedging funding they receive only needs to look at the current implied APR, and the page says nothing about collateral, margin or liquidation. [S34] To be fair, the introduction page does say that positions need collateral and can be liquidated, but in a different section from the claim about locking in the rate. [S35]

Our results say the rate is not the deciding number. Collateral is. In the backtest, 1 in 12 short hedges with 1.5 times the initial margin were liquidated before maturity, and some of them were right about funding. [backtest, summary.csv] In the planner, Alex posting the 0.049 ETH minimum on the 13 Dec market is liquidated if the mark rate rises from 4.02% to about 5.3%. [S33, docs/spec.md] A hedger who looks only at the implied APR is choosing a rate without choosing whether the position survives. The fixed rate is only dependable for traders who post well above the minimum and watch their margin.

## Counter-thesis and what would prove us wrong

Our view is that Boros fixes Alex's rate only if the position survives, so the real cost of fixing is the collateral needed to stay in. The strongest case against that view runs as follows.

- **Liquidation is easy to avoid.** At three times the initial margin, fewer than 1 in 100 short positions were liquidated. [backtest, summary.csv] For Alex, posting 0.3 ETH against 10 ETH of notional is cheap, and it pushes the liquidation rate to about 19%. [S33, docs/spec.md] Under this view, we are describing a sizing mistake, not a flaw in Boros.
- **Fixing cost almost nothing.** The average result was close to zero, and on Alex's market it was slightly in the hedger's favour. [backtest] A hedger got certainty without paying much for it.
- **Paper losses go away.** A short YU's paper loss shrinks to zero at maturity. [S3] A trader with enough collateral can ignore swings in the mark rate.

We would be wrong, or at least overstating the problem, if any of these turned out to be true:

1. A rerun with the settings that applied at the time, and the real entrance fee, shows liquidation at 1.5 times the initial margin well below the 8% we found.
2. Boros liquidates part of a position, or adds near-maturity margin relief that our model leaves out, so that hedgers keep most of their position after a rate spike.
3. Over a longer history, the fixed rate keeps beating floating funding by more than fees. Fixing would then be a profit source as well as insurance.
4. Order books for markets like ETHUSDT on Binance get deep enough that a 10 YU order fills at the quoted rate and can be closed early cheaply.

The view would get stronger if real liquidations on Boros clustered in hedging positions, or if rates swung more sharply near maturity than they have so far.

## Is blockchain needed?

Neither payoff requires a blockchain. A central intermediary could keep separate records of who owns the principal and who receives the yield. It could also settle a fixed rate against a floating one. Pendle's smart contracts turn principal and yield into separate tokens. According to Pendle, a buyer can trade the PT separately from the YT or use it as collateral in another protocol that accepts it. [S5, S6] Boros uses the blockchain to settle Alex's swap against posted collateral. Binance still sets the funding rate off-chain. An oracle supplies that rate to Boros, which credits or debits Alex's collateral based on the difference between the fixed and floating rates. [S1, S22, S28] If the oracle reports a different rate from the one Binance applies to Alex's position, the two floating payments no longer cancel.

## Conflicts of interest

<!-- Nathaniel collects these. List anyone holding PENDLE or Pendle/Boros positions, or write "None declared". -->

## Sources

Every [S] number refers to a row in the [source ledger](source_ledger.csv), with its link and the date we opened it.
