# Analysis: Boros backtest

Owner: Chengye. Full method is in the notebook and the team plan.

| File | What it is |
| --- | --- |
| `download.py` | Gets the Boros exports into `data/raw/` (not committed) and checks them |
| `boros_data.py` | Loads any Boros export shape into pandas |
| `test_*.py` | Tests, run in CI |
| `backtest.ipynb` | The backtest, section by section |
| `markets.csv` | Every market considered, and why any were left out |
| `independent_check.py` | Recalculates the short side without the notebook's code and compares every position |
| `rerun-2026-12-25.md` | The latest full rerun from a new download, and what matched |

```bash
pip install -r requirements.txt
python download.py
python download.py --check
python -m pytest -q
jupyter lab backtest.ipynb
python independent_check.py
```

Before committing the notebook, restart and run all, so the saved outputs match the code.
