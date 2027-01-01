"""A selected country with no count of people without clean cooking is flagged, never silently sized at zero."""
from airaware.analytics import scenarios
from airaware.analytics.allocation import AllocationParams
from airaware.analytics.engine import Config


def _run(rule):
    sc = scenarios.Scenario("t", Config(strategy="feasibility"), AllocationParams(1000, 15, rule, None))
    return scenarios.run_scenario(sc)


def test_missing_need_is_flagged_not_sized():
    r = _run("priority_need")
    flagged = [a for a in r["allocations"] if a["need_missing"]]
    assert all(a["people_without"] is None for a in flagged)
    assert [a["name"] for a in flagged] == r["summary"]["not_sized"]
    assert all(a["people_without"] is not None for a in r["allocations"] if not a["need_missing"])


def test_equal_split_never_flags():
    r = _run("equal")
    assert r["summary"]["not_sized"] == []
