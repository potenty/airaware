"""Unit tests on synthetic fixtures (never displayed as real data)."""
import numpy as np
import pandas as pd
import pytest

from airaware.analytics.normalize import NormSpec, normalize, minmax
from airaware.analytics.scoring import composite, normalise_weights, rank


def test_fixed_minmax_and_direction():
    x = pd.Series([0, 50, 100, np.nan], index=list("abcd"))
    n, b = normalize(x, NormSpec("x", "fixed", +1, 0, 100))
    assert n.tolist()[:3] == [0.0, 0.5, 1.0] and np.isnan(n["d"])
    inv, _ = normalize(x, NormSpec("x", "fixed", -1, 0, 100))
    assert inv.tolist()[:3] == [1.0, 0.5, 0.0]
    assert b["lo"] == 0 and b["hi"] == 100


def test_missing_is_never_zero():
    x = pd.Series([np.nan, np.nan, 10.0])
    n, _ = normalize(x, NormSpec("x", "fixed", +1, 0, 100))
    assert n.isna().sum() == 2


def test_log_zero_maps_to_bottom_not_missing():
    x = pd.Series([0.0, 10.0, 1000.0, np.nan])
    n, _ = normalize(x, NormSpec("x", "ref", +1, transform="log10"))
    assert n[0] == 0.0 and np.isnan(n[3]) and n[2] == 1.0


def test_reference_bounds_clip_outliers():
    x = pd.Series(list(range(100)) + [10_000.0])
    n, b = normalize(x, NormSpec("x", "ref", +1))
    assert n.max() == 1.0 and n.min() == 0.0 and b["hi"] < 10_000


def test_degenerate_reference():
    out = minmax(pd.Series([3.0, np.nan]), 3.0, 3.0)
    assert out[0] == 0.5 and np.isnan(out[1])


def test_weights_normalised_and_validated():
    assert normalise_weights({"exposure": 2, "reach": 2}) == {"exposure": 0.5, "reach": 0.5}
    with pytest.raises(ValueError):
        normalise_weights({"exposure": 0})


def test_composite_renormalises_missing_and_reports_bounds():
    pil = pd.DataFrame({"exposure": [0.8, 0.8], "vulnerability": [0.6, np.nan]}, index=["full", "gap"])
    c = composite(pil, {"exposure": 0.5, "vulnerability": 0.5})
    assert c.loc["full", "score"] == pytest.approx(0.7)
    # renormalised: the missing pillar neither counts as zero nor as average
    assert c.loc["gap", "score"] == pytest.approx(0.8)
    assert c.loc["gap", "score_low"] == pytest.approx(0.4)
    assert c.loc["gap", "score_high"] == pytest.approx(0.9)
    assert not c.loc["gap", "complete"] and c.loc["full", "complete"]
    assert c.loc["gap", "missing_pillars"] == ["vulnerability"]


def test_contributions_sum_to_score():
    rng = np.random.default_rng(1)
    pil = pd.DataFrame(rng.random((20, 3)), columns=["exposure", "vulnerability", "access"])
    pil.iloc[3, 1] = np.nan
    c = composite(pil, {"exposure": 0.3, "vulnerability": 0.5, "access": 0.2})
    s = c[[x for x in c.columns if x.startswith("contrib__")]].sum(axis=1)
    np.testing.assert_allclose(s, c["score"])


def test_missing_data_does_not_automatically_disadvantage():
    """A country missing a pillar ranks by what is known, not as if the pillar were zero."""
    pil = pd.DataFrame({"exposure": [0.9, 0.5], "vulnerability": [np.nan, 0.5]}, index=["unmonitored", "monitored"])
    c = composite(pil, {"exposure": 0.5, "vulnerability": 0.5})
    c["rank_value"] = c["score"]
    r = rank(c, pd.Series(True, index=c.index))
    assert r["unmonitored"] == 1


def test_rank_is_deterministic_with_ties():
    c = pd.DataFrame({"rank_value": [0.5, 0.5, 0.5, 0.2], "complete": True}, index=["ccc", "aaa", "bbb", "zzz"])
    r1 = rank(c, pd.Series(True, index=c.index))
    r2 = rank(c.sample(frac=1, random_state=3), pd.Series(True, index=c.index))
    assert r1.to_dict() == r2.reindex(r1.index).to_dict()
    assert r1["aaa"] == 1 and r1["zzz"] == 4


def test_rank_respects_eligibility_and_exclude_rule():
    c = pd.DataFrame({"rank_value": [0.9, 0.8, 0.7], "complete": [False, True, True]}, index=list("abc"))
    el = pd.Series([True, True, False], index=list("abc"))
    r = rank(c, el)
    assert r["a"] == 1 and np.isnan(r["c"])
    r = rank(c, el, missing_rule="exclude")
    assert np.isnan(r["a"]) and r["b"] == 1


def test_weight_increase_raises_rank_of_country_strong_on_that_pillar():
    pil = pd.DataFrame({"exposure": [0.9, 0.6], "vulnerability": [0.2, 0.9]}, index=["exp", "vul"])
    def top(w):
        c = composite(pil, w)
        c["rank_value"] = c["score"]
        return rank(c, pd.Series(True, index=c.index)).idxmin()
    assert top({"exposure": 0.8, "vulnerability": 0.2}) == "exp"
    assert top({"exposure": 0.2, "vulnerability": 0.8}) == "vul"
