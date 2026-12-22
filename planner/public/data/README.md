# Data used by the planner

Owner: Tasty. Files here are served with the site.

- `snapshot-2026-12-13.json`: our market's implied APR, fee rates and margin factors, with the exact time pulled.
- `replay-<market>-<start>-<end>.json`: the historical replay path for scenario 5.

The rate history on the chart is in `planner/src/data/history-251.json`. It comes from the Boros public API and stops at the snapshot time.

Every file states its source and the time it was pulled.
