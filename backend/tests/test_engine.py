"""Analytical behaviour on the real processed data (software checks, not scientific validation)."""
import numpy as np

from airaware.analytics import engine, scenarios, sensitivity
from airaware.analytics.allocation import AllocationParams
from airaware.analytics.engine import Config, Scope


def test_strategies_produce_different_rankings():
    r = engine.all_strategy_ranks(Config())
    tops = {s: set(r[s].dropna().sort_values().index[:10]) for s in r.columns}
    assert len({frozenset(v) for v in tops.values()}) == len(tops)


def test_ranking_reproducible():
    a = engine.run_strategy(Config(strategy="balanced"))["rank"]
    engine.pillars_for_year.cache_clear()
    b = engine.run_strategy(Config(strategy="balanced"))["rank"]
    assert a.equals(b)


def test_weight_change_moves_rankings():
    a = engine.run_strategy(Config(strategy="balanced", weights=(("reach", 1.0),)))["rank"]
    b = engine.run_strategy(Config(strategy="balanced", weights=(("feasibility", 1.0),)))["rank"]
    assert a.dropna().sort_values().index[0] != b.dropna().sort_values().index[0]


def test_scope_filter():
    r = engine.run_strategy(Config(scope=Scope("who_region", ("Africa",))))
    from airaware.analytics.panel import build_panel
    p = build_panel(2024)
    assert set(p.loc[r["rank"].dropna().index, "who_region"]) == {"Africa"}


def test_eligibility_threshold():
    r = engine.run_strategy(Config(min_deficit=50))
    from airaware.analytics.panel import build_panel
    p = build_panel(2024)
    assert (p.loc[r["rank"].dropna().index, "deficit_total"] >= 50).all()


def test_allocation_respects_budget_and_k():
    out = scenarios.run_scenario(scenarios.Scenario("t", Config(), AllocationParams(units=500, max_countries=7)))
    assert out["summary"]["selected"] == 7
    assert abs(sum(a["units"] for a in out["allocations"]) + out["summary"]["units_unallocated"] - 500) < 1e-6


def test_equity_first_includes_countries_conventional_strategies_overlook():
    over = scenarios.overlooked(Config(), 15)
    assert len(over) > 0
    for o in over:
        assert o["ranks"]["equity"] <= 15
        assert (o["ranks"]["feasibility"] is None or o["ranks"]["feasibility"] > 15)


def test_identical_scenarios_compare_equal():
    s = scenarios.Scenario("a", Config())
    c = scenarios.compare_scenarios([s, scenarios.Scenario("b", Config())])
    assert c["pairs"][0]["jaccard"] == 1.0 and not c["pairs"][0]["only_a"]


def test_sensitivity_seeded():
    a = sensitivity.weight_perturbation(Config(), samples=100)
    b = sensitivity.weight_perturbation(Config(), samples=100)
    assert a == b
    for c in a["countries"]:
        assert c["p05"] <= c["p50"] <= c["p95"]


def test_explanations_reference_actual_rank():
    over = scenarios.overlooked(Config(), 15)
    e = over[0]["explanation"]
    assert f"ranks {e['rank']} of" in e["text"]
