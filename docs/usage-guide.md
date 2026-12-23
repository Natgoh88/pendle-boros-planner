# Using the Boros rate planner

Owner: Alger. One page, led by screenshots.

Simulated funds only. This is a learning tool for NUS FinTech Society Team 2, Project 2 (Pendle), and is not financial or trading advice. Market figures in the app come from the 13 Dec 2026 snapshot unless you switch to the spec example.

![Boros rate planner: market strip, your position, the answer and the risk gauge](screenshots/planner-overview.png)

## 1. Open the live link

Open the planner at https://natgoh88.github.io/pendle-boros-planner/ or run `npm run dev` in `planner/` for http://localhost:5173/. The bar at the top confirms you are using simulated funds.

## 2. Read the market strip

The strip under the title shows the market (ETHUSDT on Binance, Boros market 251), its fixed rate (4.02%), the funding rate now (3.76%), the maturity (29 Jan 2027, 46 days) and how often it settles. Hover or tap any dotted-underlined term for a one-line definition.

The switch on the right picks the data:

- **13 Dec market** (default): the real rates and settings from the snapshot. This matches the research note and `docs/worked-example.md`.
- **Spec example**: the made-up 6% and 60-day inputs from `docs/spec.md`. Use it to check the planner against the spec's worked example: 5.73% effective fixed rate, 0.09425 ETH net and 0.19726 ETH initial margin to open.

## 3. Set your position

In **Your position**, choose **Short YU** (lock in the fixed rate, which is what Alex does) or **Long YU**, set the size in YU, and set your collateral. Collateral is the choice that decides your liquidation risk, so it has quick picks: the minimum to open, 2× and 5× the minimum, and 1 ETH.

Everything else lives under **Market assumptions**, filled in from the selected market. Change those only to test other conditions. Rates are typed as percentages. If a value is blank or doesn't make sense, a message appears under that field.

## 4. Read the answer

The answer card says, in one sentence, what you lock in and how far the market has to move before you could be liquidated. On the 13 Dec market with 1 ETH posted: 3.85% a year after fees, about 0.04850 ETH by maturity, and, if only the Boros rate moves, liquidation at 57.89%. Funding payments and fees can bring that point closer over time, which the **Over time** tab shows. Pick **Minimum** collateral and the liquidation point drops to about 5.28%, and the figure turns red.

The gauge shows the rate now against the liquidation point. **How this is calculated** shows every step with your numbers, and **All figures** lists every output with its unit. The liquidation fee shows "Not included" because Boros doesn't publish its rate.

## 5. Explore the tabs

Under the answer, three tabs dig into the position. A red badge on a tab means something in it would be liquidated.

- **Stress test:** drag the Boros mark rate or use the quick buttons (+10 points, −5 points, to the liquidation point), and drag the days left to maturity. It shows the paper loss, your balance after the move, the margin Boros would require, and whether the position survives. It's a what-if, not a forecast.
- **Over time:** how far your balance stays above the liquidation level after each settlement, for three funding paths. Zero is the liquidation line, and the day a path drops below it is marked. Try 0.1 ETH of collateral: with no rate move at all, a 30% funding spike drains the collateral through settlements until it is liquidated around day 11.
- **If funding changes:** what happens to Alex's income if funding dries up, turns negative, stays where it is or spikes. It shows the result without Boros, what the Boros leg pays, and the total with Boros, which stays the same in every row.

**Spec scenarios** further down lists the saved reference cases from `docs/spec.md`. They don't change with your inputs.

## 6. Share a scenario

Every input, the market and the open tab are saved in the page address. Click **Copy link to this scenario** in the answer card to share exactly what you are looking at. On a phone, a bar at the bottom keeps the locked-in rate and the liquidation point in view while you scroll, and tapping it jumps back to the answer.

## Where the formulas and limits are

All formulas and conventions (365-day year, 8,760-hour year, UTC timestamps, pure engine functions) are in `docs/spec.md`. The limitations are in `docs/limitations.md` and in **What the planner leaves out** at the bottom of the page. The links in the top bar and the footer open the formulas, the worked example, this guide, the limitations, the research note and the 13 Dec snapshot.
