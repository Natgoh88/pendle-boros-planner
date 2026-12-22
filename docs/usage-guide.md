# Using the Boros rate planner

Owner: Alger. Due Sun 20 Dec. One page, led by screenshots.

Simulated funds only. This is a learning tool for NUS FinTech Society Team 2, Project 2 (Pendle), and is not financial or trading advice. Market figures in the app come from the 13 Dec 2026 snapshot or illustrative presets.

![Boros rate planner showing the top banner, Inputs card with Flat preset selected, and Results card](screenshots/planner-overview.png)

## 1. Open the live link

Open the planner at https://natgoh88.github.io/pendle-boros-planner/ or run `npm run dev` in `planner/` for http://localhost:5173/. Check the top banner to confirm you are using simulated funds for learning only, not financial or trading advice.

## 2. Load the worked example

Click **Load worked example** at the top of **Inputs** to load the baseline setup: `short` side, `10` YU notional, `6%` entry implied APR (`0.06` decimal), `1` ETH collateral, `60` days to maturity at entry (`T`), `59` days remaining (`TRem`), and an `8` hour settlement interval (`h`). Note that `sigmaD` (`0.01` decimal, shown as `1` percentage point per day in the UI) and `fL` (`0`) are assumed values in the starter inputs rather than part of the spec worked example.

These are the made-up numbers from `docs/spec.md`. Check the results against its worked example table: effective fixed rate 5.73%, net locked in 0.09425 ETH, initial margin to open 0.19726 ETH and liquidation at about 34.1%.

To see the real market instead, choose **13 Dec market: Boros ETHUSDT (Binance), 4.02%** from **Choose a saved scenario**. It loads the rates and settings from the 13 Dec 2026 snapshot, the same setup as the research note and `docs/worked-example.md`: 3.85% effective fixed rate, 0.04850 ETH net locked in and liquidation at about 58% with 1 ETH posted.

## 3. Change one input and watch the results

Edit a field in **Inputs** or expand **Market & Fee Parameters** to adjust `rMark`, `TRem`, `h`, `fIM`, `fMM`, `rFloor`, `tFloor`, `sigmaD`, `fT`, `fS`, `E`, or `fL`. Rates are entered as percentages (shown to 2 decimal places in the UI and stored as decimals in code), and collateral amounts are shown to 5 decimal places. Changing an input manually clears the saved scenario dropdown.

## 4. Compare scenarios in the table

Pick a preset from **Choose a saved scenario** (`Flat`, `Funding dries up`, `Funding flips negative`, `Funding spikes`, or `Upward mark-rate shock, 10 percentage points`) to load its inputs and read its description and illustrative funding rate note.

The **Scenario comparison** table below the main grid runs every illustrative preset side by side. The effective fixed rate and net locked in stay the same on every funding row, because the hedge cancels the floating leg. The **Total settlement** column is what changes: it shows what the short YU paid or received over the period. The historical replay and the largest one-day move are marked "data pending" until the backtest numbers are added. On a phone, swipe the table sideways to see every column.

## 5. Read the chart and the liquidation line

Check **Exposure and risk** in **Results** (`Rate sensitivity now`, `Typical daily swing`, `Unrealised P&L`, `Initial margin to open`, `Maintenance margin now`, `Liquidation implied APR`, `Liquidation penalty`, and `Liquidation fee`). Liquidation can happen when net balance (`C + PnL`) falls below maintenance margin (`MM`), which moves with the mark rate and floors rather than using a fixed MM shortcut. The liquidation fee shows "Not included" because Boros doesn't publish its rate.

The **Cumulative P&L by scenario** chart shows a placeholder until its data series are connected. If an input is blank or doesn't make sense, a message appears under that field.

## 6. Where the formulas and limits are

All formulas, conventions (365 day year, 8,760 hour year, UTC timestamps, pure engine functions), and worked-example workings are in `docs/spec.md`. Limitations and hedger assumptions for Alex (long 10 ETH spot and short 10 ETH of the ETHUSDT perp on Binance while shorting 10 YU-ETHUSDT-Binance) are in `docs/limitations.md` and the **Limitations** section on the page, including `fL` remaining `TODO` from the 13 Dec 2026 snapshot. The links at the bottom of the page open the formulas, the worked example, this guide, the limitations, the research note and the snapshot.