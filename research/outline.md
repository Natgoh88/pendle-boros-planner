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
- Rule (decided): the ETH liquid staking or restaking PT on Ethereum, e.g. wstETH or weETH, with the largest TVL that matures after 31 Dec 2026.
- TODO Minzhe: market name, numbers and time pulled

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
