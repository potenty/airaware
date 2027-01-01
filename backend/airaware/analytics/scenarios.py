"""Allocation runs, strategy comparison, overlooked countries and scenario comparison.

All outputs are hypothetical: they depend on user-chosen strategies, weights,
scope and resource units.
"""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
import pandas as pd

from airaware.analytics import panel as panel_mod
from airaware.analytics.allocation import AllocationParams, allocate
from airaware.analytics.engine import Config, all_strategy_ranks, pillars_for_year, run_strategy
from airaware.analytics.explain import explain
from airaware.analytics.scoring import PILLAR_IDS, STRATEGIES


@dataclass(frozen=True)
class Scenario:
    name: str = "Scenario"
    config: Config = field(default_factory=Config)
    params: AllocationParams = field(default_factory=AllocationParams)


def vulnerability_quartiles(year: int) -> list[float]:
    """Quartile cut-points of the vulnerability pillar across all countries with a deficit ≥ 10%.

    Fixed per year (not per scenario) so that scenarios are compared on one scale.
    """
    p = panel_mod.build_panel(year)
    pil, _ = pillars_for_year(year)
    v = pil.loc[p.index[p["deficit_total"] >= 10], "vulnerability"].dropna()
    return [float(v.quantile(q)) for q in (0.25, 0.5, 0.75)]


def _quartile(x: float, cuts: list[float]) -> int | None:
    if x is None or not np.isfinite(x):
        return None
    return int(np.searchsorted(cuts, x, side="right")) + 1  # 1..4, 4 = most vulnerable


def _f(x) -> float | None:
    return None if x is None or (isinstance(x, float) and not np.isfinite(x)) or pd.isna(x) else float(x)


def run_scenario(sc: Scenario, explain_rows: bool = True) -> dict:
    cfg, prm = sc.config, sc.params
    p = panel_mod.build_panel(cfg.year)
    scored = run_strategy(cfg)
    res = allocate(scored, p["people_without"], prm)
    ranks = all_strategy_ranks(cfg) if explain_rows else None
    pil, _ = pillars_for_year(cfg.year)
    cuts = vulnerability_quartiles(cfg.year)
    n_elig = int(scored["rank"].notna().sum())
    rows = []
    for iso in res["selected"]:
        r = scored.loc[iso]
        units = float(res["units"][iso])
        # Need-based rules size a share from people without clean cooking. With no estimate of that number the
        # split cannot size this country: it is flagged (and shown as "not sized"), never silently a real zero.
        need_missing = prm.rule != "equal" and _f(p.loc[iso, "people_without"]) is None
        row = {
            "iso3": iso, "name": p.loc[iso, "name"], "rank": int(r["rank"]), "score": _f(r["score"]),
            "score_low": _f(r["score_low"]), "score_high": _f(r["score_high"]), "complete": bool(r["complete"]),
            "units": units, "unit_share": units / prm.units if prm.units else 0.0, "need_missing": need_missing,
            "people_without": _f(p.loc[iso, "people_without"]),
            "deficit_total": _f(p.loc[iso, "deficit_total"]),
            "deficit_total__low": _f(p.loc[iso, "deficit_total__low"]),
            "deficit_total__high": _f(p.loc[iso, "deficit_total__high"]),
            "who_region": p.loc[iso, "who_region"], "income_level": p.loc[iso, "income_level"],
            "pillars": {pid: _f(pil.loc[iso, pid]) for pid in PILLAR_IDS},
            "vulnerability_quartile": _quartile(_f(pil.loc[iso, "vulnerability"]), cuts),
            "potential_reach": None if res["reach"] is None else _f(res["reach"][iso]),
        }
        if explain_rows:
            row["explanation"] = explain(iso, row["name"], cfg.strategy, scored, ranks, pil, n_elig)
            row["ranks"] = {sid: _f(ranks.loc[iso, sid]) for sid in STRATEGIES}
        rows.append(row)

    # first excluded candidates: why not selected
    excluded = []
    for iso in res["candidates"][len(res["selected"]):len(res["selected"]) + 10]:
        excluded.append({"iso3": iso, "name": p.loc[iso, "name"], "rank": int(scored.loc[iso, "rank"]),
                         "score": _f(scored.loc[iso, "score"]),
                         "people_without": _f(p.loc[iso, "people_without"]),
                         "reason": f"ranked {int(scored.loc[iso, 'rank'])}, below the cut-off of "
                                   f"{prm.max_countries} countries"})
    scope_mask = scored["in_scope"]
    scope_people = float(p.loc[scope_mask, "people_without"].sum())
    sel = res["selected"]
    sel_people = float(p.loc[sel, "people_without"].sum()) if sel else 0.0
    w_def = p.loc[sel, ["deficit_total", "people_without"]].dropna()
    quartile_counts = {str(q): sum(1 for r in rows if r["vulnerability_quartile"] == q) for q in (1, 2, 3, 4)}
    quartile_counts["unknown"] = sum(1 for r in rows if r["vulnerability_quartile"] is None)
    units_q4 = sum(r["units"] for r in rows if r["vulnerability_quartile"] == 4)
    by_region: dict[str, dict] = {}
    for r in rows:
        k = r["who_region"] or "Not classified"
        d = by_region.setdefault(k, {"countries": 0, "units": 0.0, "people_without": 0.0})
        d["countries"] += 1
        d["units"] += r["units"]
        d["people_without"] += r["people_without"] or 0
    by_income: dict[str, int] = {}
    for r in rows:
        by_income[r["income_level"] or "Not classified"] = by_income.get(r["income_level"] or "Not classified", 0) + 1
    summary = {
        "selected": len(sel),
        "eligible": n_elig,
        "units": prm.units,
        "units_allocated": float(res["units"].sum()),
        "units_unallocated": res["unallocated"],
        "people_without_selected": sel_people,
        "people_without_scope": scope_people,
        "share_of_scope_need": sel_people / scope_people if scope_people else None,
        "popweighted_deficit": float(np.average(w_def.deficit_total, weights=w_def.people_without))
        if len(w_def) and w_def.people_without.sum() > 0 else None,
        "mean_vulnerability": _f(pil.loc[sel, "vulnerability"].mean()) if sel else None,
        "mean_feasibility": _f(pil.loc[sel, "feasibility"].mean()) if sel else None,
        "mean_access": _f(pil.loc[sel, "access"].mean()) if sel else None,
        "vulnerability_quartiles": quartile_counts,
        "vulnerability_cuts": cuts,
        "share_selected_most_vulnerable": quartile_counts["4"] / len(sel) if sel else None,
        "share_units_most_vulnerable": units_q4 / prm.units if prm.units else None,
        "incomplete_data": sum(1 for r in rows if not r["complete"]),
        "not_sized": [r["name"] for r in rows if r["need_missing"]],
        "by_region": by_region,
        "by_income": by_income,
        "potential_reach": None if res["reach"] is None else float(res["reach"].sum()),
    }
    return {
        "name": sc.name, "strategy": cfg.strategy, "strategy_label": STRATEGIES[cfg.strategy].label,
        "weights": scored.attrs["weights"], "year": cfg.year, "scope": cfg.scope.label(),
        "params": {"units": prm.units, "max_countries": prm.max_countries, "rule": prm.rule,
                   "people_per_unit": prm.people_per_unit},
        "min_deficit": cfg.min_deficit, "missing_rule": cfg.missing_rule,
        "allocations": rows, "excluded_next": excluded, "summary": summary,
        "evidence": "hypothetical",
    }


def compare_strategies(cfg: Config, k: int = 15) -> dict:
    """Top-k selection under each strategy, rank table, overlooked countries."""
    p = panel_mod.build_panel(cfg.year)
    ranks = all_strategy_ranks(cfg)
    pil, _ = pillars_for_year(cfg.year)
    eligible = ranks.dropna(how="all")
    selections = {sid: list(ranks[sid].dropna().sort_values().index[:k]) for sid in STRATEGIES}
    union = sorted(set().union(*selections.values()), key=lambda i: ranks.loc[i, "equity"] if
                   not np.isnan(ranks.loc[i, "equity"]) else 1e9)
    table = []
    for iso in union:
        table.append({"iso3": iso, "name": p.loc[iso, "name"],
                      "ranks": {sid: _f(ranks.loc[iso, sid]) for sid in STRATEGIES},
                      "selected_by": [sid for sid in STRATEGIES if iso in selections[sid]],
                      "people_without": _f(p.loc[iso, "people_without"]),
                      "deficit_total": _f(p.loc[iso, "deficit_total"]),
                      "pillars": {pid: _f(pil.loc[iso, pid]) for pid in PILLAR_IDS},
                      "who_region": p.loc[iso, "who_region"]})
    overlap = {a: {b: len(set(selections[a]) & set(selections[b])) for b in STRATEGIES} for a in STRATEGIES}
    over = overlooked(cfg, k, ranks)
    return {"k": k, "year": cfg.year, "eligible": int(len(eligible)), "selections": selections,
            "table": table, "overlap": overlap, "overlooked": over}


def overlooked(cfg: Config, k: int = 15, ranks: pd.DataFrame | None = None) -> list[dict]:
    """Countries in the equity-first top k that neither feasibility-first nor population-first selects.

    These are the countries a conventional allocation (easiest or largest first) would pass over
    despite high exposure, vulnerability and access disadvantage.
    """
    p = panel_mod.build_panel(cfg.year)
    ranks = all_strategy_ranks(cfg) if ranks is None else ranks
    pil, _ = pillars_for_year(cfg.year)
    eq_cfg = Config(year=cfg.year, strategy="equity", scope=cfg.scope, min_deficit=cfg.min_deficit,
                    missing_rule=cfg.missing_rule)
    scored = run_strategy(eq_cfg)
    n_elig = int(scored["rank"].notna().sum())
    out = []
    for iso in ranks["equity"].dropna().sort_values().index[:k]:
        rf, rp = ranks.loc[iso, "feasibility"], ranks.loc[iso, "population"]
        if (np.isnan(rf) or rf > k) and (np.isnan(rp) or rp > k):
            out.append({
                "iso3": iso, "name": p.loc[iso, "name"],
                "ranks": {sid: _f(ranks.loc[iso, sid]) for sid in STRATEGIES},
                "people_without": _f(p.loc[iso, "people_without"]),
                "deficit_total": _f(p.loc[iso, "deficit_total"]),
                "pillars": {pid: _f(pil.loc[iso, pid]) for pid in PILLAR_IDS},
                "explanation": explain(iso, p.loc[iso, "name"], "equity", scored, ranks, pil, n_elig),
            })
    return out


def _names(rows: list[dict]) -> list[str]:
    return [r["name"] for r in rows]


def compare_scenarios(scenarios: list[Scenario]) -> dict:
    runs = [run_scenario(s) for s in scenarios]
    if len(runs) < 2:
        return {"scenarios": runs, "pairs": []}
    pairs = []
    for i in range(1, len(runs)):
        pairs.append(_pair(runs[0], runs[i]))
    return {"scenarios": runs, "pairs": pairs}


def _pct(x: float | None) -> str:
    return "n/a" if x is None else f"{x * 100:.0f}%"


def _people(x: float | None) -> str:
    if x is None:
        return "n/a"
    if x >= 1e9:
        return f"{x / 1e9:.2f} billion"
    if x >= 1e6:
        return f"{x / 1e6:.0f} million"
    return f"{x / 1e3:.0f} thousand"


def _pair(a: dict, b: dict) -> dict:
    sa = {r["iso3"]: r for r in a["allocations"]}
    sb = {r["iso3"]: r for r in b["allocations"]}
    only_a = [sa[i] for i in sa if i not in sb]
    only_b = [sb[i] for i in sb if i not in sa]
    both = [i for i in sa if i in sb]
    A, B = a["summary"], b["summary"]
    sentences = []
    if not only_a and not only_b:
        sentences.append(f"Both scenarios select the same {len(both)} countries; they differ only in how units are split.")
    else:
        if only_b:
            sentences.append(f"“{b['name']}” selects {len(only_b)} countr{'y' if len(only_b) == 1 else 'ies'} that "
                             f"“{a['name']}” does not: {', '.join(_names(only_b)[:6])}"
                             f"{'…' if len(only_b) > 6 else ''}.")
        if only_a:
            sentences.append(f"It drops {len(only_a)}: {', '.join(_names(only_a)[:6])}{'…' if len(only_a) > 6 else ''}.")
    qa, qb = A["share_selected_most_vulnerable"], B["share_selected_most_vulnerable"]
    if qa is not None and qb is not None and abs(qb - qa) >= 0.05:
        d = "raises" if qb > qa else "lowers"
        sentences.append(f"This {d} the share of selected countries in the most vulnerable quartile from "
                         f"{_pct(qa)} to {_pct(qb)}.")
    pa, pb = A["people_without_selected"], B["people_without_selected"]
    if pa and pb and abs(pb - pa) / max(pa, pb) >= 0.05:
        if pb < pa:
            sentences.append(f"The selected countries together contain fewer people without clean cooking "
                             f"({_people(pb)} vs {_people(pa)}) — a trade-off in potential population reach.")
        else:
            sentences.append(f"The selected countries together contain more people without clean cooking "
                             f"({_people(pb)} vs {_people(pa)}).")
    fa, fb = A["mean_feasibility"], B["mean_feasibility"]
    if fa is not None and fb is not None and abs(fb - fa) >= 0.05:
        if fb < fa:
            sentences.append(f"Average implementation-readiness (proxy) among selected countries is lower "
                             f"({fb:.2f} vs {fa:.2f}), so implementation may be more challenging.")
        else:
            sentences.append(f"Average implementation-readiness (proxy) among selected countries is higher "
                             f"({fb:.2f} vs {fa:.2f}).")
    ia, ib = A["incomplete_data"], B["incomplete_data"]
    if ib > ia:
        sentences.append(f"{ib} selected countr{'y has' if ib == 1 else 'ies have'} incomplete data in "
                         f"“{b['name']}” (vs {ia}); their scores carry wider missing-data ranges.")
    jac = len(both) / len(set(sa) | set(sb)) if (sa or sb) else 1.0
    rank_moves = []
    for iso in set(sa) | set(sb):
        ra = sa.get(iso, {}).get("rank")
        rb = sb.get(iso, {}).get("rank")
        rank_moves.append({"iso3": iso, "name": (sa.get(iso) or sb.get(iso))["name"], "rank_a": ra, "rank_b": rb,
                           "units_a": sa.get(iso, {}).get("units", 0.0), "units_b": sb.get(iso, {}).get("units", 0.0)})
    return {"a": a["name"], "b": b["name"], "only_a": _names(only_a), "only_b": _names(only_b),
            "only_a_iso": [r["iso3"] for r in only_a], "only_b_iso": [r["iso3"] for r in only_b],
            "both": both, "jaccard": jac, "moves": rank_moves, "sentences": sentences,
            "text": " ".join(sentences)}


DISAGREEMENT_CUTOFFS = (10, 15, 20)  # fixed before computing; 15 is the headline because the page already shows top-15 lists


def feasibility_vs_equity(cfg: Config) -> dict:
    """How many countries feasibility-first and equity-first both put in their top N, at three fixed cutoffs.

    Not a test against a baseline: both strategies are defensible, and the figure shows they reach different people.
    """
    p = panel_mod.build_panel(cfg.year)
    ranks = all_strategy_ranks(cfg)
    order = {s: list(ranks[s].dropna().sort_values().index) for s in ("feasibility", "equity")}
    out = []
    for n in DISAGREEMENT_CUTOFFS:
        f, e = set(order["feasibility"][:n]), set(order["equity"][:n])
        both = f & e
        out.append({"n": n, "both": len(both), "only_feasibility": len(f - e), "only_equity": len(e - f),
                    "both_countries": sorted(p.loc[list(both), "name"].tolist())})
    first = lambda s: [{"iso3": i, "name": str(p.loc[i, "name"])} for i in order[s][:3]]
    m = min(len(order["feasibility"]), len(order["equity"]))
    first_shared = next((n for n in range(1, m + 1) if set(order["feasibility"][:n]) & set(order["equity"][:n])), None)
    return {"year": cfg.year, "eligible": int(ranks.dropna(how="all").shape[0]), "headline_n": 15,
            "cutoffs": out, "first_shared_n": first_shared, "first_three": {"feasibility": first("feasibility"), "equity": first("equity")},
            "evidence": "derived",
            "cutoff_rule": "Cutoffs 10, 15 and 20 were fixed before computing; 15 is the headline because the page already compares top-15 lists."}
