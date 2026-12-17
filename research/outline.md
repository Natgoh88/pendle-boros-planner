# Research outline

Due Sun 6 Dec (M1). Bullets are fine. Keep each part to about half a page.

## Part A: Principal tokens (Minzhe)

**Thesis:** Pendle Principal Tokens (PTs) allow buyers to lock in a predetermined implied yield in the accounting asset, conditional on successful redemption at maturity, without eliminating underlying asset and protocol risks.

**What a PT buyer locks in**
-
- Pendle separates yield-bearing assets into Principal Tokens (PT) and Yield Tokens (YT), enabling principal and future yield to be traded independently. [S5, S6]
- PT buyers purchase future principal at a discount, similar to a zero-coupon bond. [S5, S7]
- The purchase price, expected redemption value and remaining maturity determine the implied APY. [S9]
- The fixed return is denominated in the accounting asset, not necessarily in USD.


**What that outcome depends on (assumptions)**
-
- The PT is held until maturity rather than sold at prevailing market prices.
- The underlying asset supports the expected redemption value without principal impairment. [S8]
- Pendle and the underlying yield-generating protocol remain operational.
- Quoted implied APY excludes transaction costs and slippage. [S9, S10]

**Risks that remain**
-
- Underlying asset risk: negative yield, depegging, slashing and potential principal impairment. [S8, S11]
- Smart contract risk: vulnerabilities in Pendle or its underlying protocols.
- Interest rate and liquidity risk: changes in implied yields affect early-exit prices. [S7, S11, S12]
- Opportunity cost: alternative yields may exceed the fixed yield after purchase. [S13]
- Execution costs: fees and slippage reduce realised returns.
- Market risk: a positive return in the accounting asset does not guarantee a positive USD return.

**Running example market** (name, maturity, PT price, implied APY, date and time pulled):

- **Market:** PT-wstETH (stETH)
- Protocol: Lido Finance
- Asset category: ETH liquid staking
- Network: Ethereum (Chain ID 1)
- Accounting asset: stETH
- **Maturity:** 30 December 2027, 00:00 UTC
- Total market TVL: USD 3,459,356.99
- PT price (USD): 1,440.58
- stETH price (USD): 1,478.83
- PT price (stETH): 0.97414
- **Reported implied APY:** 2.53%
- Underlying APY: 2.31%
- Independently calculated APY: 2.54%
- APY discrepancy: 1.04 basis points
- Market observation: 2026-12-13T14:00:00Z
- stETH price observation: 2026-12-13T13:59:41Z
- Historical data retrieval date: 15 December 2026
- Market address: 0x34280882267ffa6383b363e278b027be083bbe3b
- PT address: 0xb253eff1104802b97ac7e3ac9fdd73aece295a2c
- Sources: Pendle Historical Market Data API and
  DefiLlama Historical Token Prices API. [S18, S19]

**Market selection justification**

- Retrieved Pendle market listings through the official Markets API.
- Restricted the sample to Ethereum markets maturing
  after 31 December 2026.
- Ranked markets by total market TVL (totalTvl),
  rather than pool liquidity.
- wstETH ranked 19th overall, with approximately USD
  3.23 million in TVL in the verification dataset.
- The 18 higher-ranked markets were USD-related yield
  products or other non-qualifying assets, rather than
  ETH liquid staking or restaking tokens.
- Therefore, wstETH ranked first among qualifying
  markets in the retrieved dataset. [S17]

  **Supporting datasets**
- [Ethereum market TVL ranking](data/ethereum_market_ranking.csv)
- [Historical PT market data for 13 December](data/pt_history_2026-12-13.csv)
- [Selected PT historical snapshot](data/pt_snapshot_2026-12-13.csv)

**Data conventions and limitations**

- The TVL ranking was verified using the latest retrieved
  market listings, separately from the historical snapshot.
- The historical PT observation is from 14:00 UTC on
  13 December, 32 minutes before the team's Boros snapshot.
- Historical observations were recovered on 15 December.
- Annualisation uses a 365-day year.
- Rates and USD values are displayed to 2 decimal places,
  while token-denominated amounts are displayed to 5 decimal
  places.
- Calculations retain full numerical precision.

## Part B: Boros (Renee)

**Thesis in one sentence:** Shorting YU lets Alex swap changing Binance funding for a fixed rate, but Alex only ends up with that rate after fees, and only if the position survives to maturity and Binance pays the same funding rate Boros reads.

**What it means to fix a funding rate**
- 1 YU is the floating funding on 1 unit of collateral, here 1 ETH. [S15]
- Short YU pays the floating rate and receives the fixed rate set at entry. [S1]
- Alex collects funding on the Binance short and pays it out on Boros. The two roughly cancel, which leaves the fixed rate.
- On 13 Dec 2026 the quoted rate was 4.02% a year. With about 46 days left, that is about 3.85% after Boros fees. [S2, 13 Dec snapshot, docs/spec.md]
- The fix is in ETH, not USD. It covers 10 ETH of notional and ends at maturity.

**Costs and exposures outside the fixed rate**
- Fees: taker, settlement and entrance fees all come out of the fixed rate. [S2]
- Liquidation: if the mark rate rises, the short YU loses value and can be closed before maturity. Alex is then back on floating funding. [S3, S20]
- Auto-deleveraging: in extreme cases even a healthy position can be closed, and it may share bad debt. [S20]
- Funding mismatch: the hedge only cancels if Binance pays what Boros reads. Binance can also change how often it pays. [S21]
- Two margin accounts: an ETH price spike can liquidate the Binance short while the Boros side is fine.
- Liquidity: hedging needs a deep enough YU order book to avoid slippage. [S23]
- Rollover: after maturity Alex has to take whatever rate the market offers.
- Contract and admin risk: the contracts can be upgraded or paused, and liquidations rely on accounts Pendle approves. [S22]

**Hedger persona** (decided):
- Alex is a basis trader: long 10 ETH spot and short 10 ETH of the ETHUSDT perp on Binance. The two sides roughly cancel ETH price moves, so the income is the funding.
- Alex is worried funding will fall or turn negative. When it is negative, shorts pay longs. [S21]
- Alex shorts 10 YU-ETHUSDT-Binance to match the 10 ETH perp.
- The cost of being wrong: if funding spikes, Alex gives up the extra income.
- The note, the planner and the backtest all use Alex.

**Running example market** (name, venue, maturity, implied APR, date and time pulled):
- **Market:** YU-ETHUSDT-Binance, displayed as ETHUSDT on Boros, market ID 251.
- **Venue:** Binance. Collateral: ETH.
- **Maturity displayed:** 29 January 2027.
- **Implied APR:** 4.02%, a displayed quote rather than a guaranteed execution rate.
- **Captured:** 13 December 2026 at 14:32 UTC (22:32 Singapore time), recorded to the minute.
- **Selection:** Of the two listed Binance ETHUSDT maturities, 25 December 2026 and 29 January 2027, the latter was closest to 60 days from 13 December 2026. No fallback was needed.
- **Source for these observations:** [Boros market 251](https://boros.pendle.finance/markets/251), Pendle/Boros's own market data, preserved in the [13 Dec snapshot](../planner/public/data/snapshot-2026-12-13.json) (`market` and `marketObservation`) and [market-page screenshot](../planner/public/data/evidence/2026-12-13/market-2232-SGT.png).

## Open questions for Nathaniel
-
