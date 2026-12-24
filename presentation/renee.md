Renee, Research Part B (Boros)

## Part B: What fixing a funding rate on Boros means

- Shorting YU on Boros swaps Alex's changing Binance funding for a fixed rate. The floating payments roughly cancel, as long as Binance pays the same rate Boros reads. [S1]
- On 13 Dec 2026 the quoted rate was 4.02% a year. For 10 YU with about 46 days left, Alex keeps about 3.85% a year after Boros fees. [S2, S33]
- The rate is fixed but the position can still be liquidated. With the minimum collateral, a rise in the mark rate from 4.02% to about 5.3% is enough, and with 0.3 ETH it takes about 19%. In the backtest, 1 in 12 hedges with 1.5x the initial margin were liquidated before maturity. [S3, S33, backtest]

Visual: `presentation/renee-liquidation.svg`
