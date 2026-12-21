"""Synthetic checks of observed-span diagnostics, not protocol assumptions."""

from probe_lifetime_history import span_probe


def history():
    quotes = [{"timestamp": t, "midApr": .1, "markApr": .1} for t in range(0, 86400, 3600)]
    payments = [{"timestamp": t + 30, "settlementApr": 0} for t in (28800, 57600, 86400)]
    return quotes, payments


def test_delayed_final_payment_and_zero_aprs_are_retained():
    result = span_probe(*history(), 86400, 28800)
    assert result["span_check"] == "no_detected_defect_under_assumptions"
    assert result["expected_settlement_slots"] == 3
    assert result["missing_settlement_slots"] == 0
    assert result["last_nominal_settlement_matches_expiry"]


def test_missing_and_duplicate_payments_are_separate_defects():
    quotes, payments = history()
    payments[1] = dict(payments[0])
    result = span_probe(quotes, payments, 86400, 28800)
    assert result["span_check"] == "needs_review"
    assert result["missing_settlement_slots"] == 1
    assert result["duplicate_settlement_slots"] == 1


def test_missing_hourly_quote_is_reported():
    quotes, payments = history()
    del quotes[1]
    result = span_probe(quotes, payments, 86400, 28800)
    assert result["missing_hourly_quotes"] == 1
    assert result["span_check"] == "needs_review"


def test_first_observation_is_not_assumed_to_be_a_launch_certificate():
    quotes, payments = history()
    result = span_probe(quotes[8:], payments, 86400, 28800)
    assert result["observed_span_days"] == 2 / 3
    assert "strict_lifetime_certified" not in result


def test_earlier_initial_event_prevents_skipping_first_hour_payment():
    quotes = [{"timestamp": t, "midApr": .1, "markApr": .1} for t in range(3600, 86400, 3600)]
    # Initial event at 00:45, then the 01:00 payment is missing.
    payments = [{"timestamp": 2700, "settlementApr": 0}] + [
        {"timestamp": t + 30, "settlementApr": .1} for t in range(7200, 86401, 3600)
    ]
    result = span_probe(quotes, payments, 86400, 3600)
    assert result["expected_settlement_slots"] == 24
    assert result["missing_settlement_slots"] == 1
    assert result["first_missing_settlement_slots_utc"] == ["1970-01-01T01:00:00+00:00"]
