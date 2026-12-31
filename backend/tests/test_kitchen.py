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


def test_stove_presets_follow_johnson_equations():
    st = {s["id"]: s for s in k.stove_presets()}
    # Eq. 2 at Table 1 means: 5.2 g/kg / 18 MJ/kg x 0.294 MJ/min = 84.9 mg/min
    assert math.isclose(st["chulha"]["pm25_mg_min"], 84.9, abs_tol=0.1)
    assert st["lpg"]["pm25_mg_min"] < 1 and all(s["evidence"] == "derived" for s in st.values())


def test_reproduces_johnson_table2():
    # Our run of the paper's own inputs lands within 20% of its published medians,
    # and within 5 points of its share meeting 35 ug/m3.
    for row in k.johnson_reproduction():
        assert abs(row["ours_median"] - row["paper_median"]) <= 0.2 * row["paper_median"] + 1, row
        assert abs(row["ours_35"] - row["paper_35"]) <= 5, row


def test_stove_spread_orders_stoves_and_is_wider_than_kitchens_alone():
    ch = k.stove_spread("chulha", False)
    lpg = k.stove_spread("lpg", False)
    assert lpg["p90"] < ch["p10"]
    assert ch["p10"] < ch["median"] < ch["p90"]
    # the chimney (WHO mean fraction 25%) lowers the whole spread
    assert k.stove_spread("chulha", True)["median"] < ch["median"]
    fixed = k.simulate(84.9, False, 30, 15, 4.5)["kitchens"]
    assert (ch["p90"] - ch["p10"]) > (fixed["p90"] - fixed["p10"]) * 0.9


def test_unknown_stove_rejected():
    import pytest
    with pytest.raises(ValueError):
        k.simulate(1, False, 30, 15, 4, stove="nope")
