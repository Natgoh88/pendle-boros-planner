# Saved scenarios

Two sets of six presets are kept in this directory. Existing filenames remain the illustrative worked examples; `snapshot-` filenames use the 13 Dec market settings. No engine or UI implementation is changed here.

Expected answers are independent of the engine. The draft calculation sheet is `docs/scenario-calculations.csv`: open it in Excel or Google Sheets to inspect the numeric inputs, formulas and reference answers. It was calculated from `docs/spec.md` and checked against `docs/calculation-sheet.xlsx` where matching cells exist. New illustrative settlement calculations are in the CSV, not claimed as existing Excel cells.

## Boros settlement references

Amounts are ETH, before fees, conditional on holding to maturity. These are **Boros-only** payments, not the combined Binance-plus-Boros hedge return. CSV row numbers count the header as row 1.

| Scenario                                              | Worked-example file           | Settlement    | Snapshot-based file                    | Settlement    | CSV rows |
| ----------------------------------------------------- | ----------------------------- | ------------- | -------------------------------------- | ------------- | -------- |
| Flat funding                                          | `flat.json`                   | 0             | `snapshot-flat.json`                   | 0             | 2, 7     |
| Funding at 0%                                         | `funding-dries-up.json`       | 0.0986301370  | `snapshot-funding-dries-up.json`       | 0.0506630137  | 3, 8     |
| Funding at -5%                                        | `funding-flips-negative.json` | 0.1808219178  | `snapshot-funding-flips-negative.json` | 0.1136767123  | 4, 9     |
| Funding at 30%                                        | `funding-spikes.json`         | -0.3945205479 | `snapshot-funding-spikes.json`         | -0.3274191781 | 5, 10    |
| Mark shock, with separate constant-funding assumption | `rate-shock.json`             | 0             | `snapshot-rate-shock.json`             | 0.0032767123  | 6, 11    |

For short YU:

```text
totalSettlement = N * (rFix - rFloat) * T / 365
```

The worked examples use `rFix=0.06`, `T=60` and 180 eight-hour settlements. Snapshot-based examples use `rFix=0.0402`, assumed `T=46` and 138 eight-hour settlements. Flat funding equals the fixed rate in its own set. Other funding presets use the same hypothetical 0%, -5% and 30% rates across both sets.

### Mark shock is not a funding path

A change in the mark rate does not determine the floating funding payments. To make a settlement reference possible, each shock file explicitly supplies a separate hypothetical constant funding rate:

- Worked example: `rFloat=0.06`, giving zero gross settlement over the full 60 days.
- Snapshot-based: `rFloat=0.0376`, the captured funding rate assumed constant over all 46 days, giving 0.0032767123 ETH. This is a projection, not observed future funding.

Both shock files also retain their point-in-time margin checks:

| Set            | Mark shock      | Days remaining | Unrealised PnL | Maintenance margin | Net balance  |
| -------------- | --------------- | -------------- | -------------- | ------------------ | ------------ |
| Worked example | 6% to 16%       | 59             | -0.1616438356  | 0.2560438356       | 0.8383561644 |
| Snapshot-based | 4.02% to 14.02% | 45             | -0.1232876712  | 0.0760536986       | 0.8767123288 |

Here `C=1 ETH` is the current balance. `netBalance = C + unrealisedPnl`. Do not add the projected full-term settlement to this point-in-time balance or infer past settlements and fees. Both balances exceed maintenance margin at these marks only. This does not prove survival along a funding or mark path. Equality with MM is not liquidatable under the spec. The 10-percentage-point shock is assumed, not the largest historical one-day move in #56.

### Largest 24-hour rise

`rate-shock-largest-rise.json` and `snapshot-rate-shock-largest-rise.json` repeat the two mark shocks with +11.15 points instead of +10. That is the largest 24-hour increase in the Binance ETHUSDT markets, from `analysis/mark-move-findings.md`. It ended one hour before that market matured. With at least 7 days left the largest was +3.61 points, so these files are stress tests.

| Set            | Mark shock      | Days remaining | Unrealised PnL | Maintenance margin | Net balance  | CSV row |
| -------------- | --------------- | -------------- | -------------- | ------------------ | ------------ | ------- |
| Worked example | 6% to 17.15%    | 59             | -0.1802328767  | 0.2744469863       | 0.8197671233 | 12      |
| Snapshot-based | 4.02% to 15.17% | 45             | -0.1374657534  | 0.0822920548       | 0.8625342466 | 13      |

Settlement, liquidation rate and penalty are the same as in the 10-point files, because none of them depends on the mark rate. These two rows were computed from `docs/spec.md` by the project lead with Claude Code, not by Chengye or the engine, and Chengye hasn't checked them yet. They are not in `docs/calculation-sheet.xlsx`.

### Daily range, liquidation rate and penalty

These are in the CSV and in `docs/calculation-sheet.xlsx` (**Worked example** B87:B94, **Snapshot 13 Dec** B58:B67). They are not in the JSON `expected` blocks yet, because `scenarios.test.js` has no mapping for them and would fail. Kabir can add the mapping first.

| Rows                                     | Days remaining | dailyRange (ETH) | liquidationRate (decimal) | Penalty low, 25% (ETH) | Penalty high, 50% (ETH) |
| ---------------------------------------- | -------------- | ---------------- | ------------------------- | ---------------------- | ----------------------- |
| Worked example, funding presets (2 to 5) | 60             | blank            | 0.3358458961              | 0.1366386728           | 0.2732773456            |
| Worked example, mark shock (6)           | 59             | blank            | 0.3410271697              | 0.1364342259           | 0.2728684518            |
| Snapshot, funding presets (7 to 10)      | 46             | 0.0008821918     | 0.5789432367              | 0.0802589802           | 0.1605179604            |
| Snapshot, mark shock (11)                | 45             | 0.0008630137     | 0.5911882716              | 0.0801748478           | 0.1603496956            |

- Files without `TRem` are at entry, so `TRem = T`. All rows use `C=1 ETH`.
- The liquidation rate and penalty do not depend on the funding preset or the current mark rate, so they repeat within a set.
- The worked example has no `sigmaD`, so its `dailyRange` is blank, not zero. The snapshot rows read the displayed ±0.07% as `0.0007` a day. That reading is not verified.
- The penalty excludes the protocol liquidation fee, because `fL` is unknown.

## Inputs and provenance

### Worked examples

- `exampleSet: "worked-example"`, `dataKind: "illustrative"`, `asOf: null`.
- The illustrative 6% fixed rate, 60-day term, factors, floors and fees come from `docs/spec.md` and workbook **Inputs** and **Worked example** tabs. They are not observed market figures.
- The four funding presets retain `effectiveFixedRate=0.05733575`, or about 5.73%, using the assumed 0.00027 ETH entrance fee. This is Alex's combined hedge rate, not a Boros-only return. See each file's assumptions.

### Snapshot-based examples

- `exampleSet: "snapshot"`, `dataKind: "illustrative"`, dated `asOf`. These remain hypothetical scenarios using observed settings, not historical trades.
- Observed provenance: `planner/public/data/snapshot-2026-12-13.json`, market 251, Binance ETHUSDT. Market figures were captured at **2026-12-13 14:32 UTC**, settings at **14:35 UTC**. Timestamps have minute precision; `:00` seconds are representational only. Inputs were manually transcribed from screenshots, not an API export. Displayed implied APR is not a guaranteed executable entry quote.
- Workbook **Snapshot 13 Dec**: C16:C34 supplies inputs, B52:B55 the four funding settlements, B40 the shock file's separately assumed constant-funding settlement, and B46:B48 its margin checks.
- `N=10` and `C=1 ETH` are assumed. `T=46` comes from the rounded UI day count and is a modelling assumption, not verified exact expiry. Shock `TRem=45` is also assumed.
- Entrance fee `E` and liquidation fee `fL` were not captured. They are absent, **not zero**. No `effectiveFixedRate` or return after all fees is supplied. The old example fee is not silently carried into this set.

## Integration and verification

- All twelve JSON files stay at the directory root so the existing `*.json` fixture-test import includes both sets. Original filenames remain compatible with existing imports. A UI selector for both sets is Alger's work and is not added here.
- Inputs use decimal rates, days, hours and ETH. A scalar `rFloat` means constant funding at every settlement; the fixture tests expand it to a path.
- `expected` is a partial answer set, not a complete engine response. `maintenanceMargin` and `netBalance` are descriptive output labels.
- ETH references are rounded once to 10 decimal places. The existing fixture tests compare to four decimal places. Display collateral to five decimal places and rates as percentages to two decimal places.
- Never default unknown snapshot fees to zero or present a rate after all fees from that set. Any missing-fee handling in engine tests or UI belongs to Kabir or Alger.
- The Excel workbook is committed at `docs/calculation-sheet.xlsx`, exported from the Google Sheet linked in `docs/calculation-sheet.md`. The CSV holds the draft reference calculations in a form that can be reviewed in a PR.
- Completion requires Chengye's check of the independent sheet and assumptions, plus Kabir's fixture tests passing for both sets. Simulated funds only, not a recommendation to trade.
