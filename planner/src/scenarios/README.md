# Saved scenarios

Owner: Tasty. One JSON file per scenario. Expected values come from the calculation sheet, never from the engine, so the fixture tests are a real check.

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
