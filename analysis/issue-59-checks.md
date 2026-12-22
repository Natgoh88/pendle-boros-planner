# Issue #59 check notes

Draft for Tasty to review. These checks use the locked project spec, not verified
historical contract rules. The calculation sheet was neither read nor changed.

## Boundary rule

Liquidation requires `equity < maintenance_margin`. Equality survives, matching
[the spec](../docs/spec.md) and merged PR #110. The notebook now tests entry equity
at MM and 0.00000001 collateral units either side. No rounding is applied before
the liquidation comparison.

## Engine comparison

`engine_crosscheck.py` runs before notebook export and in pytest. It independently
replays synthetic positions using the planner's public settlement, fee, margin and
unrealised-PnL functions. The 11 cases cover both sides, positive/negative marks,
rate and time floors, changing cash, maturity closure and the three boundary cases.
The boundary cases also have hand-calculated expected liquidation times, so they
cannot pass merely because both implementations make the same mistake.

The run produced 239 hourly checks. Initial margin, posted collateral, cash, PnL,
equity and MM agree within 0.00005 collateral units and the tighter floating-point
check (`rel_tol=1e-11`, `abs_tol=1e-12`). The largest absolute difference was
8.326672684688674e-17. Every first-breach timestamp agrees. Node was v24.18.0;
the project targets Node 22. The manifest records the actual version and hashes
of both implementations.

There is no public current-mark liquidation predicate. The comparison therefore
applies the spec's strict `<` to engine-derived equity and MM. It does not test the
engine's liquidation-rate solver, every historical replay, exact contract rounding
or the omitted near-expiry margin branch. Agreement between implementations does
not establish that the shared model matches the historical protocol. At expiry,
both replays close the position with zero PnL and MM. This closure convention is
checked for consistency, but it is not a call to engine functions at zero time,
which those functions reject.

## Inventory is still provisional

`markets.csv` now has 227 explicit `pending` flags, 33 `false` flags and no blanks.
Every pending row has a review reason plus entry-window status counts in the
existing `exclusion_reason` column. Definitive exclusions are unchanged. The
notebook accepts legacy blanks as pending for compatibility.

This does **not** finalise the universe. Complete launch-to-expiry settlement
history remains unverified. A passing 14-, 30- or 60-day window is not enough.
Tasty needs evidence for that history, or Nathaniel's approval of a documented
change to the universe policy, before marking these markets `true`. Keep #59 open
until the reviewer accepts the remaining work or explicitly separates it out.

## Export comparison

After rerunning the notebook, `entry_results.csv`, `summary.csv` and `backtest.png`
are byte-for-byte identical to their versions on main at commit `4611473`.
The README, manifest and notebook outputs changed to record the checks and inputs.
The strict tie fix changed no exported historical-scenario outcome.

For Renee, filter `entry_results.csv` to short YU, market names containing
`BINANCE-ETHUSDT-` and nonblank `net_carry_apr`. There are 36 windows across 15
markets: 24 have positive net carry, mean net carry APR is 1.06%, and 5 of 36
liquidate at 1.5x entry IM. These remain conditional constant-settings results,
not realised historical profit. The entry horizons overlap.

## Recheck locally

From `analysis/`, with dependencies installed and Node on PATH:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

This passed 40 pytest tests, including a runner for 52 synthetic notebook checks
and five checks of the separate [lifetime-history probe](lifetime-history-probe.md).
It needs no raw archives or plotting dependencies. Open `backtest.ipynb` with the
project Python kernel and Run All to check the complete notebook and regenerate
exports. That run requires the local raw archives and saved metadata, runs 59
notebook checks including exhibit checks, then performs the engine comparison.
Do not commit the raw inputs.

The analysis CI job does not explicitly pin a Node version. Nathaniel should add
Node 22 setup there for a repeatable engine check; this draft does not edit his CI
configuration. The pytest path does not import matplotlib.
