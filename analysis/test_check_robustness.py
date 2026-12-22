import pytest

from check_robustness import summarize


def test_summary_uses_only_available_net_carry_and_calculated_replays():
    rows = [
        {"net_carry_apr": "0.1", "survival_status_1_5x": "calculated_model", "liquidated_1_5x": "True"},
        {"net_carry_apr": "-0.1", "survival_status_1_5x": "calculated_model", "liquidated_1_5x": "False"},
        {"net_carry_apr": "", "survival_status_1_5x": "not_run", "liquidated_1_5x": ""},
    ]
    result = summarize(rows)
    assert result["net_windows"] == 2
    assert result["positive"] == 1
    assert result["positive_share"] == 0.5
    assert result["mean_net_carry_apr"] == 0
    assert result["replays"] == 2
    assert result["liquidations"] == 1
    assert result["liquidation_share"] == 0.5
    assert result["not_calculated"] == 1


def test_summary_refuses_empty_denominators():
    with pytest.raises(ValueError, match="no net-carry or 1.5x replay results"):
        summarize([])
