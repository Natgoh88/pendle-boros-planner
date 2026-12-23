from decimal import Decimal

import largest_mark_move
from largest_mark_move import HOUR, extremes, scan_market


def records(values):
    return [{"timestamp": i * HOUR, "markApr": value} for i, value in enumerate(values)]


def test_percentage_point_changes_and_negative_rates():
    rows = records([-0.05] + [0.0] * 23 + [0.05, -0.10])
    pairs, counts, _ = scan_market("market", rows)
    result = extremes(pairs)
    assert counts["complete_pairs"] == 2
    assert result["largest_increase"]["change"] == Decimal("0.10")
    assert result["largest_decrease"]["change"] == Decimal("-0.10")
    assert result["largest_absolute"]["tie_count"] == 2


def test_missing_intermediate_hour_excludes_complete_but_not_endpoint_pair():
    rows = records([0.0] * 24 + [0.2])
    rows.pop(12)
    pairs, counts, _ = scan_market("market", rows)
    assert counts["endpoint_pairs"] == 1
    assert counts["complete_pairs"] == 0
    assert pairs[0]["valid_hourly_snapshots"] == 24
    assert not pairs[0]["complete"]


def test_duplicate_endpoint_is_not_silently_selected():
    rows = records([0.0] * 24 + [0.2])
    rows.append(dict(rows[0]))
    pairs, counts, _ = scan_market("market", rows)
    assert not pairs
    assert counts["duplicate_timestamps"] == 1


def test_invalid_and_off_hour_values_are_reported_not_interpolated():
    rows = records([0.0] * 25)
    rows[12]["markApr"] = float("nan")
    rows.append({"timestamp": 123, "markApr": 0.1})
    pairs, counts, _ = scan_market("market", rows)
    assert counts["invalid_mark_records"] == 1
    assert counts["invalid_or_off_hour_timestamps"] == 1
    assert len(pairs) == 1 and not pairs[0]["complete"]


def test_ties_are_deterministic_and_do_not_mix_markets():
    a, _, _ = scan_market("a", records([0.0] * 24 + [0.1]))
    b, _, _ = scan_market("b", records([0.0] * 24 + [0.1]))
    result = extremes(b + a)["largest_absolute"]
    assert result["market"] == "a"
    assert result["tie_count"] == 2


def test_archive_summary_counts_clean_market(monkeypatch, tmp_path):
    path = tmp_path / "market-data.zip"
    path.write_bytes(b"test archive")
    monkeypatch.setattr(largest_mark_move, "read_archive", lambda _: {"clean": records([0.0] * 24 + [0.1])})
    report = largest_mark_move.scan_archive(path)
    assert report["markets_in_archive"] == 1
    assert report["quality_totals"]["invalid_or_off_hour_timestamps"] == 0
    assert report["complete_window_extremes"]["largest_increase"]["change_percentage_points"] == "10.0"


def test_binance_ethusdt_group_ignores_bigger_moves_elsewhere(monkeypatch, tmp_path):
    path = tmp_path / "market-data.zip"
    path.write_bytes(b"test archive")
    monkeypatch.setattr(largest_mark_move, "read_archive", lambda _: {
        "1-BINANCE-ETHUSDT-26SEP2025": records([0.0] * 24 + [0.1]),
        "2-OKX-ETHUSDT-26SEP2025": records([0.0] * 24 + [0.5]),
        "3-BINANCE-BTCUSDT-26SEP2025": records([0.0] * 24 + [0.9]),
    })
    report = largest_mark_move.scan_archive(path)
    group = report["binance_ethusdt"]
    assert group["markets"] == 1
    assert group["complete_pairs"] == 1
    increase = group["complete_window_extremes"]["largest_increase"]
    assert increase["market"] == "1-BINANCE-ETHUSDT-26SEP2025"
    assert increase["change_percentage_points"] == "10.0"
    assert report["complete_window_extremes"]["largest_increase"]["change_percentage_points"] == "90.0"
