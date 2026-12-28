import numpy as np
import pandas as pd
import pytest

from airaware.analytics.allocation import AllocationParams, allocate, split_units


def _ranked(n=6):
    idx = [f"c{i}" for i in range(n)]
    return pd.DataFrame({"rank": np.arange(1, n + 1, dtype=float), "score": np.linspace(1, 0.5, n)}, index=idx)


def test_split_sums_to_units():
    a, rest = split_units(pd.Series([1, 2, 3.0]), 600)
    assert a.sum() == pytest.approx(600) and rest == 0
    assert a.tolist() == pytest.approx([100, 200, 300])


def test_caps_respected_and_excess_redistributed():
    a, rest = split_units(pd.Series([1, 1, 1.0], index=list("abc")), 300, caps=pd.Series([10, 500, 500.0], index=list("abc")))
    assert a["a"] == pytest.approx(10)
    assert a.sum() == pytest.approx(300) and rest == pytest.approx(0)
    assert (a <= pd.Series([10, 500, 500.0], index=list("abc")) + 1e-9).all()


def test_unallocated_reported_when_all_capped():
    a, rest = split_units(pd.Series([1, 1.0]), 100, caps=pd.Series([10, 20.0]))
    assert a.sum() == pytest.approx(30) and rest == pytest.approx(70)


def test_max_countries_and_equal_rule():
    res = allocate(_ranked(), pd.Series(1e6, index=_ranked().index), AllocationParams(units=90, max_countries=3, rule="equal"))
    assert res["selected"] == ["c0", "c1", "c2"]
    assert res["units"].tolist() == pytest.approx([30, 30, 30])


def test_need_rule_proportional():
    need = pd.Series([3e6, 1e6, 0, 0, 0, 0], index=_ranked().index)
    res = allocate(_ranked(), need, AllocationParams(units=400, max_countries=2, rule="need"))
    assert res["units"]["c0"] == pytest.approx(300)


def test_reach_capped_at_need():
    need = pd.Series([1000.0] * 6, index=_ranked().index)
    res = allocate(_ranked(), need, AllocationParams(units=1000, max_countries=2, rule="equal", people_per_unit=100))
    assert (res["reach"] <= 1000 + 1e-9).all()
    assert res["units"].sum() == pytest.approx(20) and res["unallocated"] == pytest.approx(980)


def test_ineligible_never_selected():
    r = _ranked()
    r.loc["c0", "rank"] = np.nan
    res = allocate(r, pd.Series(1.0, index=r.index), AllocationParams(units=10, max_countries=2))
    assert "c0" not in res["selected"]


def test_invalid_params():
    with pytest.raises(ValueError):
        allocate(_ranked(), pd.Series(1.0, index=_ranked().index), AllocationParams(rule="magic"))
    with pytest.raises(ValueError):
        allocate(_ranked(), pd.Series(1.0, index=_ranked().index), AllocationParams(max_countries=0))
