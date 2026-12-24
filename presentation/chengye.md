Chengye (Tasty Salmon), Developer, data and checking

## Data and backtest: did fixing pay?

- Downloaded the Boros history and replayed it hour by hour. That gave 446 short positions across 220 markets, opened 60, 30 or 14 days before maturity. Separately built the calculation sheet from the spec, so there were numbers to check Kabir's engine against that didn't come from the engine. [backtest, docs/calculation-sheet.xlsx]
- Fixing beat floating after fees in 54% of the positions, by 0.42 points a year on average. With 1.5x the initial margin, 8.1% were liquidated before maturity. With 3x, it was 0.9%. [backtest, summary.csv]
- Limit: the history has gaps. Of the 260 markets, 187 had missing prices for the 60-day test, so only 38 could be used. Surprise: the largest 24-hour rise on Binance ETHUSDT was 11.15 points, and it ended an hour before that market matured. [backtest, README.md, analysis/mark-move-findings.md]

Visual: `research/exhibit/backtest.png`
