"""WHO single-zone kitchen model. Passing these is a software check, not scientific validation."""
import math

from airaware.analytics import kitchen as k


def test_steady_state_matches_closed_form():
    # Burning all day: the concentration settles at q / (alpha * V).
    c = k.curve(1.0, False, 30, 15, 24)
    assert math.isclose(c[-1], 1000 / (15 / 60 * 30), rel_tol=1e-6)


def test_daily_mean_matches_periodic_steady_state():
    r = k.simulate(1.75, False, 30, 15, 4)
    expected = 1750 / (15 / 60 * 30) * (4 * 60) / 1440
    assert math.isclose(r["mean24"], expected, rel_tol=0.02)


def test_chimney_uses_who_mean_fraction():
    a = k.simulate(2.0, False, 30, 15, 4)["mean24"]
    b = k.simulate(2.0, True, 30, 15, 4)["mean24"]
    assert math.isclose(b / a, 0.25, rel_tol=0.01)


def test_more_ventilation_and_bigger_room_lower_the_mean():
    base = k.simulate(1.75, False, 30, 15, 4)["mean24"]
    assert k.simulate(1.75, False, 30, 45, 4)["mean24"] < base
    assert k.simulate(1.75, False, 60, 15, 4)["mean24"] < base


def test_reproduces_who_tables_within_stated_tolerance():
    # WHO's full method (Review 3) was not readable; our reading of Table R1.1 lands within
    # 15 points of WHO's published shares. The gap is disclosed on the page.
    for row in k.reproduction(n=20000):
        assert abs(row["ours_10"] - row["who_10"]) <= 15, row
        assert abs(row["ours_35"] - row["who_35"]) <= 15, row


def test_rejects_out_of_range():
    import pytest
    with pytest.raises(ValueError):
        k.simulate(-1, False, 30, 15, 4)
