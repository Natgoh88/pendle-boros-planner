# Saved scenarios

Owner: Chengye. One JSON file per scenario. Expected values come from the calculation sheet or the spec's worked example, never from the engine, so the fixture tests are a real check.

| File                          | Purpose                                               |
| ----------------------------- | ----------------------------------------------------- |
| `flat.json`                   | Constant underlying APR of 6%                         |
| `funding-dries-up.json`       | Constant underlying APR of 0%                         |
| `funding-flips-negative.json` | Constant underlying APR of -5%                        |
| `funding-spikes.json`         | Constant underlying APR of 30%                        |
| `rate-shock.json`             | Mark APR rises from 6% to 16%, with 59 days remaining |

### Integration contract

- Import the JSON files directly. No UI or engine implementation is included here.
- `inputs` contains decimal rates, days and collateral amounts, following the spec. A scalar `rFloat` means that rate stays constant at every settlement.
- `asOf: null` means there is no dated market snapshot. `dataKind: "illustrative"` identifies example inputs, not observed market data. Show an illustrative-data label instead of a snapshot date.
- `expected` is a partial set of reference answers at the precision published in the cited source, not a complete engine response. Read `source` and `assumptions` alongside it. Other answers need independent calculation-sheet verification.
- `effectiveFixedRate` describes Alex's combined funding hedge held to maturity under the spec's assumptions. It is not the return on the Boros position alone, and does not prove survival.
- The mark shock is a separate kind of preset. It does not supply an underlying funding path. Its `maintenanceMargin` and `netBalance` reference values are descriptive output fields, not engine function names.


## Example shape

The example below illustrates the original format. Its timestamp and sheet row are examples, not provenance for the draft presets.

```json
{
  "name": "Funding dries up",
  "description": "Funding drops to 0% for the whole period.",
  "asOf": "2026-12-13T08:00:00Z",
  "inputs": {
    "side": "short",
    "N": 10,
    "rFix": 0.06,
    "rFloat": 0,
    "T": 60,
    "h": 8,
    "C": 1,
    "fIM": 1.5,
    "fMM": 0.99,
    "rFloor": 0.08,
    "tFloor": 7,
    "fT": 0.0005,
    "fS": 0.002,
    "E": 0.00027
  },
  "expected": {
    "totalSettlement": 0.09863,
    "effectiveFixedRate": 0.0573
  },
  "source": "Calc sheet tab 'Scenarios', row 3"
}
```
