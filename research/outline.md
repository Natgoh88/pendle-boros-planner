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

- **Market: PT-wstETH (stETH)**
- Protocol: Lido Finance
- Asset category: ETH liquid staking
- Network: Ethereum (Chain ID 1)
- Accounting asset: stETH
- **Maturity: 30 December 2027, 00:00 UTC**
- Total TVL: USD 3,398,677.90
- PT price (USD): 1,401.236446
- stETH price (USD): 1,438.516136
- PT price (stETH): 0.974084622
- **Implied APY: 2.495204%**
- Underlying APY: 3.398813%
- Independently calculated APY: approximately 2.5086%
- **Market data retrieved: 2026-12-08T04:07:45.097417Z**
- **Price data retrieved: 2026-12-08T04:25:38.994060Z**
- Market address: 0x34280882267ffa6383b363e278b027be083bbe3b
- PT address: 0xb253eff1104802b97ac7e3ac9fdd73aece295a2c
- Source: Pendle official Markets and Asset Prices APIs
- Selection methodology: rank Ethereum ETH liquid staking
  and restaking markets maturing after 31 December 2026
  by total market TVL.
- Highest eligible TVL ranking: pending final verification.

Market data will be refreshed on 13 December 2026 for
the official team snapshot. Annualisation assumes a
365-day year and all timestamps are recorded in UTC.

## Part B: Boros (Renee)

**Thesis in one sentence:**

**What it means to fix a funding rate**
-

**Costs and exposures outside the fixed rate**
-

**Hedger persona** (decided):
- Alex, a basis trader: long 10 ETH spot, short 10 ETH of the ETHUSDT perp on Binance, collecting funding. Worried funding will fall, so shorts YU on Boros to fix it. The note, the planner and the backtest all use Alex.

**Running example market** (name, venue, maturity, implied APR, date and time pulled):
- Decided: YU-ETHUSDT-Binance, the maturity closest to 60 days out on 13 Dec. Fallback if not listed: the ETH market with the most open interest.
- TODO Tasty: confirm it is listed, add maturity and numbers from the 13 Dec snapshot

## Open questions for Nathaniel
-
