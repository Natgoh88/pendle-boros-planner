# Worked example: Alex fixes a funding rate

Owner: Renee (story), numbers from the 13 Dec snapshot and the formulas in docs/spec.md. Simulated funds only. Not financial advice.

## 1. Who Alex is

Alex owns 10 ETH and has also shorted 10 ETH of the ETHUSDT perp on Binance. If ETH goes up, the spot gains and the short loses about the same, so Alex doesn't care much about the price.

What Alex earns is funding, a small payment between perp traders every 8 hours. On 13 Dec 2026 it was running at 3.76% a year. The worry is that it falls, or turns negative so that Alex has to pay.

## 2. What Alex does on Boros

1. Alex finds the ETHUSDT Binance market that matures on 29 January 2027, about 46 days away. The quoted fixed rate is 4.02% a year.
2. Alex shorts 10 YU, to match the 10 ETH perp. This means paying out the floating funding and receiving the fixed 4.02%.
3. Alex posts collateral. The minimum is about 0.049 ETH, but Alex posts 1 ETH to be safe.
4. Every 8 hours Boros compares the two rates and adds or takes the difference from the collateral.

## 3. What Alex ends up with

The fees for the whole period are about 0.0022 ETH. Amounts below are in ETH, over 46 days.

| Average funding | Binance pays Alex | Boros pays Alex | Total after Boros fees |
| --- | --- | --- | --- |
| Stays at 4.02% | 0.0507 | 0.0000 | 0.0485 |
| Falls to 0% | 0.0000 | 0.0507 | 0.0485 |
| Turns negative, -5% | -0.0630 | 0.1137 | 0.0485 |
| Spikes to 30% | 0.3781 | -0.3274 | 0.0485 |

The total is the same every time. That is 3.85% a year on 10 ETH, a bit less than 4.02% because of fees.

The last row shows the catch. Without Boros, Alex would have made 0.3781 ETH. Alex also has to pay 0.3274 ETH out of the Boros collateral while the gain sits on Binance.

## 4. What if the rate jumps the next day?

Say the Boros mark rate jumps by 10 points, from 4.02% to 14.02%, with 45 days left. This is a stress test and not a forecast. Alex's short YU is now down about 0.1233 ETH on paper, and Boros needs at least 0.0761 ETH left in the account.

| Alex posted | Left after the loss | Result |
| --- | --- | --- |
| 1 ETH | 0.8767 | Safe. Liquidation is at about 59% |
| 0.3 ETH | 0.1767 | Safe, but closer. Liquidation is at about 20% |
| 0.049 ETH (the minimum) | Below zero | Liquidated. It only took a rise to about 5.4% |

Once liquidated, Alex pays a penalty and has no hedge, even if funding later falls just as Alex feared.

## 5. The takeaway

Boros can fix Alex's rate, but only if Alex posts enough collateral to stay in until maturity.

## Where the numbers come from

- Rates, fees and margin settings: `planner/public/data/snapshot-2026-12-13.json`, taken 13 Dec 2026, 14:32 to 14:35 UTC.
- Entrance fee: 0.00027 ETH, the Boros docs example [S2], because the snapshot did not record it.
- Days to maturity: 46, the rounded number Boros shows.
- The table assumes Binance pays the same rate Boros reads and Alex holds to maturity. Perp trading fees are left out. The jump in section 4 ignores one day of fees and settlements.
- To follow along in the planner, keep **13 Dec market** selected, which is how it opens. The **If funding changes** tab shows section 3. It uses the 3.76% funding estimate where this table uses 4.02%, and the total is the same. For section 4, press **+10 pts** under **Stress test** and set the days left to 45.
- For the minimum collateral, press **Minimum**. The exact amount is 0.04915 ETH, so typing 0.049 is just too low.
- **Spec example** in the planner uses the made-up 6% and 60 days from docs/spec.md, so its numbers are different.
