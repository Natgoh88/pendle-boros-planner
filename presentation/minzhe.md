Lim Minzhe — Research Part A (Boros)

## Part A: What a principal token buyer locks in

- Pendle separates a yield-bearing asset into a Principal Token (PT) and a Yield Token (YT). A PT buyer purchases the principal at a discount and locks in a return in the accounting asset, assuming full redemption at maturity. [S5, S6]

- On 13 Dec 2026 at 14:00 UTC, PT-wstETH traded at approximately 0.97414 stETH. Redeeming for one stETH worth of wstETH on 30 Dec 2027 would generate a 2.65% holding-period return, equivalent to an annualised yield of 2.54%, close to Pendle's reported 2.53%. [S14, S18, S19]

- A fixed yield does not guarantee a positive dollar return. Even if the PT redeems in full, a decline in the USD value of stETH can outweigh the 2.65% gain. Selling before maturity or impairment of the underlying asset can also reduce the realised return. [S7, S8, S31]

Visual: `research/diagram/mechanics.drawio.png` (Pendle mechanics, left panel)