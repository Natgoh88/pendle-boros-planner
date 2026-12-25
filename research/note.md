# Pendle principal tokens and Boros fixed funding: what do you actually lock in?

NUS FinTech Society, Team 2. Nathaniel Goh (lead), Minzhe Lim, Renee, Kabir Basu, Alger Yu, Chengye.

Minzhe wrote Part A and the blockchain section. Renee wrote Part B and the backtest analysis. Chengye collected the data and ran the backtest. Kabir and Alger built the planner. Nathaniel edited the note.

Data as of 13 Dec 2026 unless stated. Simulated funds only. Not financial advice.

<!--
Headings below are placeholders until the club confirms its report headings.
Keep each section concise. Every number needs a ledger id like [S12] or a calc sheet / notebook reference like [Calc: row 8] or [Backtest: cell 14].
-->

## Summary

Both products deliver a fixed rate, and both attach conditions to it. A buyer of our example PT earns about 2.54% a year in stETH, provided they hold to maturity and are redeemed in full. [S14, S18, S19] On Boros, the fixed rate quoted for a short YU on 13 Dec 2026 was 4.02% a year, or 3.85% after fees, and it lasts only as long as the position avoids liquidation. [S2, S33]

We tested how often that last condition fails by simulating 446 short positions on past Boros markets. Fixing beat floating in 54% of them, and the average gain across the full set was 0.42 points a year, which is close to break-even. With 1.5 times the initial margin posted, 8.1% were liquidated before maturity. At three times, the figure was 0.9%. [backtest, summary.csv] Pendle's hedging guide tells a trader who receives funding to look only at the current implied rate, and does not mention collateral or liquidation. [S34] On our numbers, whether the fixed rate lasts depends heavily on how much collateral the hedger posts.

**Key figures, 13 Dec 2026**

| | Pendle PT-wstETH | Boros short YU (ETHUSDT, Binance) |
| --- | --- | --- |
| Fixed rate | 2.54% APY, our estimate. Pendle reported 2.53% | 4.02% APR quoted, 3.85% after Boros fees |
| Paid in | stETH | ETH |
| Time to maturity | About 381 days | About 46 days |
| Main risk to the rate | Redemption below one stETH worth of wstETH | Liquidation before maturity |
| Sources | [S8, S14, S18, S19] | [S2, S3, S33, docs/spec.md] |

## Part A: What a principal token buyer locks in

### How PTs work

A principal token (PT) is a claim on the principal of a yield-bearing asset, sold at a discount. Our example is **PT-wstETH (stETH)**. The asset in brackets is the unit Pendle uses to measure principal, so a buyer who holds one PT to maturity should receive **one stETH worth of wstETH**. How many wstETH tokens that comes to depends on how much stETH each one represents on the day. [S5, S6, S14]

The unit matters because wstETH is a wrapped form of Lido's stETH, and each token represents more stETH as staking rewards accrue. Anyone holding wstETH outright collects that growth. A PT buyer gives it up, and is paid for doing so through the discount. [S5, S6, S31]

Pendle creates PTs by wrapping the yield-bearing asset in a standardised yield token (SY), which the holder can then split in two. The PT carries the claim on principal. The yield token (YT) receives the yield up to maturity. The two trade separately, so a PT buyer never has to own a YT. [S5, S6] Most of what we know about these mechanics comes from Pendle's own documentation, and we have not verified it independently.

![Pendle PT and Boros funding rate mechanics](diagram/mechanics.drawio.png)

*Figure 1. How a PT separates principal from yield, and how Boros exchanges fixed for floating funding. [S1, S3, S5, S6, S8, S15, S22, S28]*

### What is fixed, and in what units

A PT pays no coupon. The buyer's return is the gap between the purchase price and the redemption value. Assuming full redemption, the price sets the gross return in the accounting asset, and the time left to maturity turns that into an annual rate. [S5, S7, S9]

#### Running example: PT-wstETH

At 14:00 UTC on 13 Dec 2026, one PT in the Ethereum market maturing on 30 Dec 2027 cost about **0.97414 stETH**. We pulled that historical quote on 15 Dec. Redeemed in full, the PT earns **0.02586 stETH**, a **2.65% return** over roughly 381 days. [S14, S18, S19]

Annualised, that is an **annual percentage yield (APY) of 2.54%**, against the **2.53%** Pendle reported. Our figure uses a separate stETH price from DefiLlama. The [APY appendix](pt-apy.md) sets out the calculation, explains why the two estimates can differ, and shows how to check Pendle's figure against the saved market data. [S6, S9, S18, S19]

### Assumptions behind the fixed outcome

The 2.54% assumes the buyer trades at the quoted price, holds to maturity and is redeemed in full. A large order could push the price up and shrink the discount. Swap fees and gas also come off the return. [S5, S9, S10]

Full redemption depends on what backs the PT. Pendle records the highest exchange rate the yield-bearing asset has reached, which it calls the watermark. If each wstETH represents less stETH at maturity than it did at that peak, the PT can redeem for less than one stETH worth. [S8]

The discount gives the buyer some room. In our example, break-even is 0.97414 stETH per PT before costs. A redemption value slightly under one stETH trims the gain, but anything below break-even is a loss in stETH, even for a buyer who waited until maturity. [S8, S18, S19]

### Risks that remain

**Depeg.** Redemption is measured in stETH, and stETH can trade below ETH. A buyer who thinks in dollars is also exposed to the price of ETH. Ours paid USD 1,440.58. If the proceeds sell for less than that, the buyer has lost dollars while earning stETH. [S18, S19, S31]

**Smart contracts.** The buyer relies on two protocols for the whole term. A bug in Pendle could block redemption, and a failure in Lido's contracts could damage the asset behind the PT. [S10, S31]

**Selling early.** Before maturity, the exit price is whatever the market will pay. If new buyers want a higher yield for the remaining term, the PT is worth less to them. Thin liquidity makes a large sale more expensive still. [S7, S11, S12]

**Yield and points.** Buying a PT is also a view on staking yields. The underlying APY in our snapshot was 2.31%, but that figure looks backwards. If rewards rise far enough, holding wstETH would have been the better trade. Where a programme awards points to YT holders, the PT buyer misses out on those too. [S5, S6, S13, S18]

**Rollover.** The discount covers one term. To stay fixed after that, the buyer has to purchase a PT with a later maturity at the rate then available, which could be lower. [S5, S32]

**Looped PT collateral.** Some lenders accept PTs as collateral, so a buyer can borrow against the position, buy more PT and repeat. Higher borrowing costs can eat the discount. If the lender's price oracle marks the collateral down far enough, the position can be liquidated before maturity. A buyer who uses only their own money avoids this risk. [S10, S11]

## Part B: What fixing a funding rate on Boros means

### How a Boros position works

A perp is a futures contract with no expiry. Its traders pay each other funding, which keeps the price close to spot. [S21] Boros is a market in that funding rate. Its unit is the YU, and one YU-ETHUSDT-Binance pays the floating funding on 1 ETH of the Binance ETHUSDT perp until maturity. [S15]

Long YU pays a fixed rate and receives floating. Short YU does the reverse. The fixed rate is the implied APR at entry. [S1]

Our example is Alex, who holds 10 ETH and is short 10 ETH of the ETHUSDT perp on Binance. The two sides roughly cancel on price, which leaves the funding as income. Funding changes all the time and can turn negative, at which point Alex is the one paying. [S21] To fix the rate, Alex shorts 10 YU, the same size as the perp.

Binance markets on Boros settle every 8 hours, in step with Binance funding. The difference between the fixed and floating rates is added to or taken from Alex's collateral. [S1] Alex collects floating funding on Binance, pays it away on Boros, and keeps the fixed rate.

### What is fixed

At 14:32 UTC on 13 Dec 2026, our market quoted 4.02% a year with about 46 days to maturity. [S33] On 10 ETH, that is about 0.0507 ETH over the term.

Fees come out of that. Alex pays a taker fee to open, a settlement fee each period and a one-time entrance fee. [S2] They total about 0.0022 ETH and leave about 0.0485 ETH, or 3.85% a year. Our snapshot did not capture the entrance fee, so we used the 0.00027 ETH example in the Boros docs. [S2, docs/spec.md]

If the position survives to maturity, Alex earns that amount whether funding falls to zero, turns negative or spikes. The protection costs Alex the upside. If funding averages 30%, Alex still keeps 3.85% and gives up the rest.

The rate is fixed in ETH, so its dollar value still moves. It covers 10 ETH of notional and no more. It also ends on 29 Jan 2027, after which Alex has to take whatever the market offers.

### Costs and exposures outside the rate

**Liquidation.** This is the largest risk. Boros values the position at the mark rate, an average of recent trades. [S16] When the mark rises, a short YU shows a paper loss and its maintenance margin goes up at the same time. Once collateral plus unrealised P&L falls below that margin, the position can be closed. Alex then pays a penalty and a protocol fee, and is back on floating funding. [S2, S3]

Collateral sets the distance to that point. The minimum to open our example is about 0.049 ETH. With only that posted, a rise in the mark from 4.02% to about 5.3% is enough. With 0.3 ETH the mark has to reach about 19%, and with 1 ETH about 58%. [docs/spec.md formula, 13 Dec snapshot inputs]

Alex can also be right about funding and still lose the hedge, because the mark rate and the settlement payments move separately. [S1] If the position does reach maturity, the paper loss shrinks to zero. [S3]

**Cash in the wrong account.** Gains and losses land in different places. If funding averaged 30% over the 46 days, Alex would collect about 0.378 ETH on Binance and pay out about 0.327 ETH from the Boros collateral. The net result is fine, but a trader who posted 0.3 ETH would have to top up along the way. The problem runs in the other direction too, since a jump in the ETH price can liquidate the Binance short while the Boros side is healthy.

**Funding mismatch.** The hedge cancels only if Binance pays Alex the same rate that Boros reads, on the same size. Binance pays every 8 hours by default but can change the interval. [S21] If Alex trims the perp and forgets the YU, the excess YU is an outright bet on funding.

**Liquidity.** The 4.02% is only a quote. On 13 Dec our market showed 143.5 ETH of open interest and no trading in the previous 24 hours. [S33] A 10 YU order might not fill in full at that rate, and an early exit could be expensive. Blockworks, which is independent of Pendle, also says hedging works only if the order book is liquid enough. [S23]

**Forced closing and contract risk.** In extreme cases Boros can close a healthy position to cover a failing one, and losses can be shared. [S20] The contracts can be upgraded or paused, and liquidations are carried out by accounts that Pendle approves. [S22] The 3.85% includes no allowance for any of this.

Alex does exchange a floating rate for a fixed one. We read the 3.85% as the return if nothing goes wrong before 29 Jan. As in Part A, most of what we know about the mechanics comes from Pendle's own documentation, and we have not verified it independently.

## PT vs Boros compared

| | Pendle PT | Boros short YU |
| --- | --- | --- |
| What is fixed | The yield implied by the purchase discount, if the PT is redeemed in full at maturity. [S5, S8, S9] | The funding rate quoted at entry (implied APR), before fees, if the position is held to maturity and not liquidated. [S1, S2, S3] |
| Units it's fixed in | The market's accounting asset, not USD. In our example, stETH. [S5, S14] | The market's collateral asset, not USD. In our example, ETH. [S1, S15] |
| How cash flows arrive | One redemption at maturity, with no yield payments before then. [S5, S7] | A payment every 8 hours on Binance markets, added to or taken from collateral, until maturity. [S1] |
| Collateral and margin | Paid for upfront. No margin on an unleveraged holding. [S5, S7] | Initial margin to open, then a maintenance margin that rises with the mark rate. [S3] |
| Can you be liquidated | Not on an unleveraged holding. It becomes possible if the PT is pledged against a loan. [S5, S11] | Yes, once collateral plus unrealised P&L falls below maintenance margin. A penalty and a fee come on top. [S2, S3] |
| Exiting early | Sell at the market price, which depends on the implied yield and liquidity, less fees and slippage. [S7, S9, S10] | Close at the current market rate, at a gain or a loss, and pay another taker fee on a market order. [S1, S2] |
| Who it's for | Holders who want a known return in the accounting asset and accept the asset and protocol risk. [S5, S7, S8] | Traders who collect floating funding, want a steadier rate and can watch their margin, as Alex can. [S1, S3] |

The two rates are not directly comparable. The PT figure is an APY, which includes compounding, while the Boros figure is a simple yearly rate. [S9, docs/spec.md] The terms differ as well, at about 381 days and 46 days.

## Did fixing pay? Backtest on Boros history

![Boros fixed versus realised funding and modelled survival](exhibit/backtest.png)

*Figure 2. Fixed rate at entry against realised funding for each window, with modelled liquidations marked. Simulated positions only. [backtest]*

Suppose a trader like Alex had shorted 10 YU on past Boros markets and held to maturity. Would the fixed rate have beaten the funding they gave up? By a small margin, yes. Across 446 entry windows in 220 markets, the short side finished ahead after fees 54% of the time, and the average gain was 0.42 points a year. [backtest, summary.csv] So fixing roughly broke even. We would treat it as insurance and would not count on it for extra return.

The average hides a wide range. Entries made 60 days before maturity were steady, with 63% finishing ahead and the worst 3.73 points behind. The worst 14-day entry finished 66 points behind. The five worst 14-day entries were all in crude oil markets on Hyperliquid, where the short locked in a rate between -61% and -110% and funding then came in less negative. On ETHUSDT at Binance, which is Alex's market, 24 of 36 windows finished ahead and the average gain was 1.06 points a year. [backtest, entry_results.csv]

Reaching maturity was the bigger concern. With collateral of 1.5 times the initial margin, 36 of the 446 short positions (8.1%) were liquidated first. That fell to 2.5% at twice the margin and 0.9% at three times. [backtest, summary.csv] On Alex's market, 5 of the 36 windows were liquidated at 1.5 times and none at twice. [backtest, entry_results.csv] Of the 36 liquidations across all markets at 1.5 times, 7 were positions where the fixed rate would have beaten floating by maturity. They were right about funding and lost the hedge anyway. [backtest, entry_results.csv]

### Method in brief

We replayed the 220 Boros markets with usable data that matured by 30 Nov 2026, using hourly mark rates and the recorded settlement payments. Each test position is 10 YU, opened at the recorded mid rate 60, 30 or 14 days before maturity, with 1.5, 2 or 3 times the initial margin as collateral. Fees come from Boros's settings, and margin follows docs/spec.md. A position counts as liquidated if collateral plus unrealised P&L falls below maintenance margin at any hourly check. We also ran the long side as a separate comparison. The full method is in analysis/backtest.ipynb and research/exhibit/README.md.

### Caveats

- The results are provisional. We applied today's fee and margin settings to past markets and assumed an entrance fee of zero.
- Entries fill at the mid rate with no slippage. In a thin market, a real 10 YU order could get a worse rate.
- Windows overlap, and the 60-, 30- and 14-day entries on one market are not independent, so 446 overstates how much separate evidence we have.
- Gains assume the position was held to maturity, even where the model liquidated it. Liquidation penalties and the perp side of Alex's trade are left out.
- The model checks margin once an hour, allows no top-ups and closes positions in full. It also omits an extra margin rule that Boros applies near maturity.
- We dropped windows with missing data and counted none of them as survivors. A stricter check on 169 markets with no detected gaps gave similar results, with 57% ahead and 8.2% liquidated. [backtest, README.md]
- This is a model of the past and not a forecast. It does not show that any real position was safe.

## What the marketing leaves out

Boros presents fixing as simple. Pendle's docs say a trader with a cash-and-carry position can lock in the current rate by opening a short YU position. [S35] The hedging guide goes further. It says someone hedging funding they receive only needs to look at the current implied APR, and the page says nothing about collateral, margin or liquidation. [S34] In fairness, the introduction page does say that positions need collateral and can be liquidated, though in a different section from the claim about locking in the rate. [S35]

Our results point to collateral as the number to watch. In the backtest, 1 in 12 short hedges with 1.5 times the initial margin were liquidated before maturity, including some that were right about funding. [backtest, summary.csv] In the planner, if Alex posts only the 0.049 ETH minimum on the 13 Dec market, a rise in the mark rate from 4.02% to about 5.3% is enough to liquidate the position. [S33, docs/spec.md] A hedger who looks only at the implied APR has picked a rate without checking whether the position can survive to earn it. We would rely on the fixed rate only with collateral well above the minimum and someone watching the margin.

## Counter-thesis and what would prove us wrong

Our view is that Boros fixes Alex's rate only if the position survives, so the real cost of fixing is the collateral needed to stay in. A reader could fairly push back on three grounds.

- **Liquidation is easy to avoid.** At three times the initial margin, fewer than 1 in 100 short positions were liquidated. [backtest, summary.csv] For Alex, 0.3 ETH against 10 ETH of notional is cheap, and it moves the liquidation rate out to about 19%. [S33, docs/spec.md] On this reading, we have described a sizing mistake and Boros is not at fault.
- **Fixing cost almost nothing.** The average result was close to zero, and on Alex's market it slightly favoured the hedger. [backtest] That is cheap certainty.
- **Paper losses go away.** A short YU's paper loss shrinks to zero at maturity. [S3] A trader with enough collateral can ignore swings in the mark rate.

Any of the following would show that we are wrong, or at least overstating the problem:

1. A rerun with the settings that applied at the time, and the real entrance fee, puts liquidation at 1.5 times the initial margin well below the 8% we found.
2. Boros liquidates part of a position, or eases margin near maturity in a way our model leaves out, so that hedgers keep most of their position after a rate spike.
3. Over a longer history, the fixed rate keeps beating floating funding by more than fees. Fixing would then be a source of profit as well as insurance.
4. Order books in markets like ETHUSDT on Binance become deep enough for a 10 YU order to fill at the quoted rate and close early at low cost.

We would hold the view more firmly if real liquidations on Boros clustered in hedging positions, or if rates swung more sharply near maturity than they have so far.

## Is blockchain needed?

Neither payoff requires a blockchain. A central intermediary could keep separate records of who owns the principal and who receives the yield, and could settle a fixed rate against a floating one. What Pendle's smart contracts add is separate tokens for principal and yield. According to Pendle, a buyer can trade the PT apart from the YT, or use it as collateral in another protocol that accepts it. [S5, S6]

Boros uses the blockchain to settle Alex's swap against posted collateral. Binance still sets the funding rate off-chain. An oracle supplies that rate to Boros, which credits or debits Alex's collateral with the difference between fixed and floating. [S1, S22, S28] If the oracle reports a different rate from the one Binance applies to Alex's position, the two floating payments no longer cancel.

## Conflicts of interest

None declared. As of 25 Dec 2026, no one on the team holds PENDLE.

## Sources

Every [S] number refers to a row in the [source ledger](source_ledger.csv), with its link and the date we opened it.
