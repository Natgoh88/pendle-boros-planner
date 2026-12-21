"""Run notebook calculations without raw archives, plus a separate engine check."""

import json
import sys
import types
from pathlib import Path

import pytest

from engine_crosscheck import check_replays

NOTEBOOK = Path(__file__).with_name("backtest.ipynb")


@pytest.fixture
def notebook(monkeypatch):
    module = types.ModuleType("_backtest_checks")
    monkeypatch.setitem(sys.modules, module.__name__, module)
    namespace = vars(module)
    cells = {cell["id"]: "".join(cell["source"])
             for cell in json.loads(NOTEBOOK.read_text(encoding="utf-8"))["cells"]}
    for cell_id in (
        "calculation-functions-1", "calculation-functions-2", "calculation-functions-3",
        "notebook-checks-1", "notebook-checks-2", "notebook-checks-3",
    ):
        # Trusted, version-controlled notebook source, selected by fixed cell IDs.
        exec(compile(cells[cell_id], f"{NOTEBOOK}#{cell_id}", "exec"), namespace)  # noqa: S102
    return namespace, cells


def test_notebook_calculation_checks(notebook):
    namespace, cells = notebook
    # The checked-in runner invokes only the synthetic tests loaded above.
    exec(compile(cells["notebook-checks-run"], str(NOTEBOOK), "exec"), namespace)  # noqa: S102
    assert namespace["_checks_passed"] == 52  # Seven exhibit checks run in the full notebook.


def test_synthetic_engine_crosscheck(notebook):
    namespace, _ = notebook
    report = check_replays(*(namespace[name] for name in ("replay", "Window", "Fees", "Margin")))
    assert report["synthetic_cases"] == 11
    assert report["hourly_checks"] > 100
    assert report["agreement_decimal_places"] == 4
    assert report["first_breach_timestamps_agree"]
    assert report["boundary_cases_match_hand_calculation"]
    assert report["max_absolute_difference"] < 1e-12


@pytest.mark.parametrize("flag", ["", "pending"])
def test_unapproved_inventory_stays_pending(notebook, flag):
    namespace, _ = notebook
    inventory, quotes, settlements, metadata = namespace["inputs"]()
    inventory[0]["included"] = flag
    entries, _ = namespace["evaluate_inventory"](
        inventory, quotes, settlements, metadata, notional=10,
    )
    assert all(row["universe_status"] == "pending" for row in entries)
    assert not any(row["eligible_for_final_summary"] for row in entries)


def test_unknown_inventory_flag_is_rejected(notebook):
    namespace, _ = notebook
    inventory, quotes, settlements, metadata = namespace["inputs"]()
    inventory[0]["included"] = "maybe"
    with pytest.raises(ValueError, match="invalid included flag"):
        namespace["evaluate_inventory"](
            inventory, quotes, settlements, metadata, notional=10,
        )
