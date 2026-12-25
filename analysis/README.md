# Analysis: Boros backtest

Owner: Chengye. Full method is in the notebook and the team plan.

| File | What it is |
| --- | --- |
| `download.py` | Gets the Boros exports into `data/raw/` (not committed) and checks them |
| `boros_data.py` | Loads any Boros export shape into pandas |
| `test_boros_data.py` | Tests for the loader, run in CI |
| `backtest.ipynb` | The backtest, section by section |
| `markets.csv` | Every market considered, and why any were left out |

```bash
pip install -r requirements.txt
python download.py --check
python -m pytest -q
jupyter lab backtest.ipynb
```

Before committing the notebook, restart and run all, so the saved outputs match the code.
