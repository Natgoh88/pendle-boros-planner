Kabir, Developer, engine

## The engine: the maths behind the planner

- Built the 21 functions behind the planner (`planner/src/engine/`), covering fees, the effective fixed rate, a long's break-even funding, net value locked in, P&L, margin and liquidation, plus input checks that tell the user what to fix. 419 tests cover them, with expected numbers from the spec's worked example or Chengye's sheet, not from running the code.
- Example: Alex shorts 10 YU at 6% and the mark rate jumps to 16% with 59 days left. The paper loss is 0.16164 ETH and maintenance margin rises to 0.25604 ETH. With 1 ETH posted Alex is safe, but with 0.3 ETH the position is liquidated. [S3, docs/spec.md]
- Surprise: maintenance margin moves with the mark rate. If we had kept it fixed at 0.12802 ETH, the 0.3 ETH position would look safe, with 0.13836 ETH left. So the engine recalculates margin at every rate it tests.

Visual: `presentation/kabir-functionscreenshot.png`