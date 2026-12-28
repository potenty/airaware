"""Regional (country) intelligence profile."""
from __future__ import annotations

import json
from functools import lru_cache

import numpy as np
import pandas as pd

from airaware import catalog
from airaware.analytics import panel as panel_mod
from airaware.analytics.engine import Config, all_strategy_ranks, pillars_for_year, run_strategy
from airaware.analytics.explain import explain
from airaware.analytics.overview import WHO_REGION_NAMES, agg_value
from airaware.analytics.scoring import PILLAR_IDS, PILLARS, STRATEGIES
from airaware.analytics.sensitivity import data_uncertainty
from airaware.config import NEIGHBORS_PATH

HEADLINE = ["deficit_total", "people_without", "clean_share_urban", "clean_share_rural", "urban_rural_gap",
            "gap_closed_10y", "population", "rural_pct", "pop_0_14_pct", "poverty_300", "u5_mortality",
            "uhc_index", "electricity_access", "electricity_access_rural", "gdp_pc_ppp", "hap_death_rate"]


def _f(x):
    return None if x is None or pd.isna(x) else float(x)


@lru_cache(maxsize=1)
def neighbors() -> dict[str, list[str]]:
    return json.loads(NEIGHBORS_PATH.read_text())


def value_record(p: pd.DataFrame, iso: str, ind: str) -> dict:
    meta = panel_mod.indicator_meta(ind)
    v = p.loc[iso, ind] if ind in p.columns else np.nan
    yr = p.loc[iso, f"{ind}__year"] if f"{ind}__year" in p.columns else np.nan
    rec = {"indicator": ind, "label": meta["label"], "short": meta["short"], "unit": meta["unit"],
           "evidence": meta["evidence"], "source": meta["source"], "value": _f(v),
           "year": None if pd.isna(yr) else int(yr),
           "low": _f(p.loc[iso, f"{ind}__low"]) if f"{ind}__low" in p.columns else None,
           "high": _f(p.loc[iso, f"{ind}__high"]) if f"{ind}__high" in p.columns else None}
    return rec


def trends(iso: str) -> dict:
    obs = panel_mod.observations()
    o = obs[obs.iso3 == iso]

    def ser(ind):
        d = o[o.indicator == ind].sort_values("year")
        return [{"year": int(r.year), "value": _f(r.value), "low": _f(r.low), "high": _f(r.high)}
                for r in d.itertuples()]

    pop = o[o.indicator == "population"].set_index("year").value
    clean = o[o.indicator == "clean_share_total"].set_index("year")
    pw = []
    for y, r in clean.iterrows():
        if y in pop.index:
            pw.append({"year": int(y), "value": float((100 - r.value) / 100 * pop[y]),
                       "low": None if pd.isna(r.high) else float((100 - r.high) / 100 * pop[y]),
                       "high": None if pd.isna(r.low) else float((100 - r.low) / 100 * pop[y])})
    fuels = {code: ser(f"fuel_{code}_total") for code, _, _ in catalog.FUELS}
    return {
        "clean_total": ser("clean_share_total"), "clean_urban": ser("clean_share_urban"),
        "clean_rural": ser("clean_share_rural"), "people_without": pw, "fuels": fuels,
        "poverty": ser("poverty_300"), "u5_mortality": ser("u5_mortality"), "uhc_index": ser("uhc_index"),
        "electricity_access": ser("electricity_access"),
    }


def summary(p: pd.DataFrame, iso: str, year: int) -> list[str]:
    r = p.loc[iso]
    name = r["name"]
    s: list[str] = []
    if pd.isna(r["deficit_total"]):
        return [f"WHO publishes no clean-cooking estimate for {name} in {year}, so AirAware cannot assess it."]
    interval = ""
    if not pd.isna(r["deficit_total__low"]):
        interval = f" (WHO uncertainty interval {r['deficit_total__low']:.0f}–{r['deficit_total__high']:.0f}%)"
    people = ""
    if not pd.isna(r["people_without"]):
        people = f" — about {_people(r['people_without'])}"
    s.append(f"In {year}, an estimated {r['deficit_total']:.0f}%{interval} of people in {name} did not rely "
             f"primarily on clean cooking fuels{people}.")
    rc = r["who_region_code"]
    if isinstance(rc, str):
        av = agg_value(rc, "clean_share_total", year)
        if av and av["value"] is not None:
            reg_def = 100 - av["value"]
            diff = r["deficit_total"] - reg_def
            if abs(diff) >= 5:
                rel = "higher" if diff > 0 else "lower"
                s.append(f"That is {rel} than the WHO {WHO_REGION_NAMES.get(rc, rc)} regional estimate of "
                         f"{reg_def:.0f}%.")
            else:
                s.append(f"That is close to the WHO {WHO_REGION_NAMES.get(rc, rc)} regional estimate of {reg_def:.0f}%.")
    if not pd.isna(r["rural_people_without"]) and not pd.isna(r["people_without"]) and r["people_without"] > 0:
        share = min(r["rural_people_without"] / r["people_without"], 1.0)
        if share >= 0.6 and not pd.isna(r["urban_rural_gap"]) and r["urban_rural_gap"] >= 15:
            s.append(f"Rural residents account for roughly {share * 100:.0f}% of people without clean cooking, and "
                     f"rural access trails urban access by {r['urban_rural_gap']:.0f} points.")
        elif not pd.isna(r["urban_rural_gap"]):
            s.append(f"The urban–rural gap in clean-cooking access is {r['urban_rural_gap']:.0f} points.")
    if not pd.isna(r["gap_closed_10y"]):
        g = r["gap_closed_10y"]
        if g < 0:
            s.append(f"The deficit has widened over the past decade (WHO modeled series).")
        else:
            s.append(f"Over the past ten years, {g:.0f}% of the earlier deficit was closed.")
    prev = panel_mod.build_panel(year - 10) if year - 10 >= panel_mod.YEAR_MIN else None
    if prev is not None and not pd.isna(prev.loc[iso, "people_without"]) and not pd.isna(r["people_without"]):
        a, b = prev.loc[iso, "people_without"], r["people_without"]
        if a > 0 and (b - a) / a >= 0.05 and r["deficit_total"] < prev.loc[iso, "deficit_total"]:
            s.append(f"Even so, the number of people without clean cooking grew from {_people(a)} to {_people(b)}, "
                     "because the population grew faster than access.")
    cons = []
    if not pd.isna(r["poverty_300"]) and r["poverty_300"] >= 30:
        cons.append("affordability")
    if not pd.isna(r["rural_pct"]) and r["rural_pct"] >= 60 and not pd.isna(r["deficit_rural"]) and r["deficit_rural"] >= 50:
        cons.append("geographic accessibility of rural households")
    if not pd.isna(r["electricity_access"]) and r["electricity_access"] < 50:
        cons.append("limited grid access (constraining electric cooking)")
    if cons:
        s.append("Available indicators suggest intervention planning should consider " + _join(cons) + ".")
    if pd.isna(r["poverty_300"]):
        s.append("No poverty survey falls within the 10-year look-back window, so vulnerability is assessed "
                 "from health indicators only.")
    return s


def _people(x: float) -> str:
    if x >= 1e9:
        return f"{x / 1e9:.1f} billion people"
    if x >= 1e6:
        return f"{x / 1e6:.1f} million people" if x < 1e7 else f"{x / 1e6:.0f} million people"
    if x >= 1e3:
        return f"{x / 1e3:.0f} thousand people"
    return f"{x:.0f} people"


def _join(parts):
    return parts[0] if len(parts) == 1 else ", ".join(parts[:-1]) + " and " + parts[-1]


def profile(iso: str, cfg: Config) -> dict:
    p = panel_mod.build_panel(cfg.year)
    if iso not in p.index:
        raise KeyError(iso)
    r = p.loc[iso]
    ranks = all_strategy_ranks(cfg)
    pil, _ = pillars_for_year(cfg.year)
    explanations = {}
    for sid in STRATEGIES:
        scored = run_strategy(cfg, sid)
        n = int(scored["rank"].notna().sum())
        explanations[sid] = explain(iso, r["name"], sid, scored, ranks, pil, n)
    unc = data_uncertainty(Config(year=cfg.year, strategy="equity", scope=cfg.scope, min_deficit=cfg.min_deficit))
    unc_row = next((c for c in unc["countries"] if c["iso3"] == iso), None)

    def peer(i):
        return {"iso3": i, "name": p.loc[i, "name"], "deficit_total": _f(p.loc[i, "deficit_total"]),
                "deficit_total__low": _f(p.loc[i, "deficit_total__low"]),
                "deficit_total__high": _f(p.loc[i, "deficit_total__high"]),
                "people_without": _f(p.loc[i, "people_without"]),
                "vulnerability": _f(pil.loc[i, "vulnerability"]),
                "equity_rank": _f(ranks.loc[i, "equity"]) if i in ranks.index else None}

    nb = [i for i in neighbors().get(iso, []) if i in p.index]
    region_peers = []
    if isinstance(r["who_region_code"], str):
        same = p[(p.who_region_code == r["who_region_code"]) & p["deficit_total"].notna()]
        region_peers = [peer(i) for i in same.sort_values("deficit_total", ascending=False).index]
    missing = [panel_mod.indicator_meta(ind)["label"] for ind in HEADLINE if pd.isna(p.loc[iso, ind])]
    quality = []
    for ind in HEADLINE:
        rec = value_record(p, iso, ind)
        quality.append({"indicator": ind, "label": rec["label"], "available": rec["value"] is not None,
                        "year": rec["year"], "evidence": rec["evidence"], "source": rec["source"],
                        "interval": rec["low"] is not None,
                        "stale": rec["year"] is not None and rec["year"] < cfg.year and ind != "hap_death_rate"})
    rc = r["who_region_code"]
    return {
        "iso3": iso, "name": r["name"], "year": cfg.year,
        "identification": {"who_region": r["who_region"], "who_region_code": rc, "wb_region": r["wb_region"],
                           "income_level": r["income_level"], "resolution": "Country (national estimates)",
                           "neighbors": [{"iso3": i, "name": p.loc[i, "name"]} for i in nb]},
        "values": {ind: value_record(p, iso, ind) for ind in HEADLINE},
        "fuel_mix": [{"fuel": code, "label": label, "clean": clean, **value_record(p, iso, f"fuel_{code}_total")}
                     for code, label, clean in catalog.FUELS],
        "fuel_mix_rural": [{"fuel": code, "label": label, "clean": clean, **value_record(p, iso, f"fuel_{code}_rural")}
                           for code, label, clean in catalog.FUELS],
        "fuel_mix_urban": [{"fuel": code, "label": label, "clean": clean, **value_record(p, iso, f"fuel_{code}_urban")}
                           for code, label, clean in catalog.FUELS],
        "regional_estimate": agg_value(rc, "clean_share_total", cfg.year) if isinstance(rc, str) else None,
        "trends": trends(iso),
        "pillars": {pid: {"label": PILLARS[pid].label, "value": _f(pil.loc[iso, pid]),
                          "coverage": _f(pil.loc[iso, f"{pid}__coverage"])} for pid in PILLAR_IDS},
        "ranks": {sid: _f(ranks.loc[iso, sid]) for sid in STRATEGIES} if iso in ranks.index else {},
        "eligible_count": {sid: int(ranks[sid].notna().sum()) for sid in STRATEGIES},
        "explanations": explanations,
        "rank_uncertainty": unc_row,
        "neighbors": [peer(i) for i in nb],
        "region_peers": region_peers,
        "summary": summary(p, iso, cfg.year),
        "missing": missing,
        "quality": quality,
        "fuel_note": catalog.VINTAGE_NOTE,
    }
