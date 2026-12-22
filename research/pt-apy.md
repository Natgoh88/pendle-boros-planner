# Appendix to Part A. Checking the PT-wstETH implied APY

This example uses the Ethereum PT-wstETH (stETH) market maturing on 30 December 2027 at 00:00 UTC. We recovered the historical observations on 15 December 2026. The source IDs refer to the [source ledger](source_ledger.csv). [S14, S18, S19]

## Inputs

| Observation | Value | Source |
| --- | ---: | --- |
| Pendle observation (UTC) | 13 Dec 2026, 14:00:00 | [S18] |
| DefiLlama observation (UTC) | 13 Dec 2026, 13:59:41 | [S19] |
| Total market TVL | USD 3,459,356.99 | [S18] |
| PT price | USD 1,440.58 | [S18] |
| YT price | USD 38.08 | [S18] |
| stETH reference price | USD 1,478.83 | [S19] |
| Time to maturity | 381.41667 days | [S14, S18] |
| Underlying APY | 2.31% | [S18] |
| Pendle implied APY | 2.53% | [S18] |

Prices in the table are rounded for display. The [market snapshot](data/pt_snapshot_2026-12-13.csv) contains the full PT and YT prices and the reported implied APY. The stETH reference price came from a separate request. [S18, S19]

## 1. Estimate the return in stETH

Divide the PT price in dollars by the dollar price of stETH to get the entry price $P$ in stETH per PT. The original calculation used prices before rounding. The steps below use the resulting five-decimal price, so they can be repeated without the original stETH quote. [S18, S19]

$$
P = \frac{P_{\mathrm{PT,USD}}}{P_{\mathrm{stETH,USD}}} \approx 0.97414
$$

Assume the buyer holds to maturity, redeems for one stETH worth of assets and incurs no costs. The gain is 0.02586 stETH. Divide that gain by the purchase price to obtain the holding-period return. [S5, S18, S19]

$$
R = \frac{1-P}{P} \approx \frac{0.02586}{0.97414} \approx 2.65\%
$$

## 2. Convert the holding-period return to APY

The observation falls 381 days and 10 hours before maturity. For $T$ days remaining, use Pendle's 365-day convention. [S9, S14, S18]

$$
\mathrm{APY} = (1+R)^{365/T}-1
= (1/P)^{365/T}-1
\approx (1/0.97414)^{365/381.41667}-1
\approx 2.54\%
$$

The original [market calculation](outline.md) recorded a difference of 1.04 basis points above Pendle's rate using unrounded prices. The saved snapshot omits the full-precision stETH quote, so the exact gap cannot be verified from that file alone. The two prices came from different providers and were observed 19 seconds apart. These observations cannot tell us how much of the gap came from timing. [S18, S19]

## 3. Cross-check with Pendle's PT and YT prices

Pendle's glossary gives a second way to calculate implied APY. This check uses both token prices from the same observation. It tests the arithmetic using Pendle's own inputs. [S6, S18]

$$
\mathrm{APY}_{\mathrm{PT,YT}} =
\left(1+\frac{P_{\mathrm{YT,USD}}}{P_{\mathrm{PT,USD}}}\right)^{365/T}-1
\approx 2.53\%
$$

To reproduce the comparison, use the unrounded values in the snapshot. Subtract the reported implied APY from the calculated APY, both expressed as decimals, and multiply by 10,000 to get basis points. [S6, S18]

~~~python
import csv

with open("research/data/pt_snapshot_2026-12-13.csv", newline="") as f:
    data = dict(csv.reader(f))

days = 381 + 10 / 24
pt = float(data["ptPrice"])
yt = float(data["ytPrice"])
reported = float(data["impliedApy"])
calculated = (1 + yt / pt) ** (365 / days) - 1
print(f"Calculated APY {calculated:.2%}")
print(f"Difference {(calculated - reported) * 10_000:.2f} basis points")
~~~

Run this from the repository root. The calculated APY is about 0.03 basis points below Pendle's reported rate. Both round to 2.53%. This agreement checks the quoted rate. A buyer's realised return still depends on the execution price, costs and successful redemption. [S5, S9, S10, S18]