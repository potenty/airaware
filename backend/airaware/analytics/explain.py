"""Data-driven explanations of rankings.

Every sentence is assembled from computed quantities; when a quantity is missing
the sentence is omitted or states that the data are missing. No sentence makes
a claim about health outcomes.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from airaware.analytics.scoring import PILLARS, STRATEGIES

PILLAR_PHRASE = {
    "exposure": "reliance on polluting cooking fuels",
    "reach": "the number of people without clean cooking",
    "vulnerability": "socioeconomic and health vulnerability",
    "access": "access disadvantage (slow progress and rurality)",
    "feasibility": "implementation-readiness proxies",
}
IND_LABEL = {
    "deficit_total": "clean-cooking deficit", "people_without": "people without clean cooking",
    "poverty_300": "poverty headcount", "u5_mortality": "under-5 mortality", "uhc_index": "health-service coverage",
    "gap_closed_10y": "10-year pace of progress", "rural_pct": "rural share", "electricity_access": "electricity access",
    "clean_share_urban": "urban clean-fuel use", "log_gdp_pc": "GDP per capita",
}


def level_phrase(pct: float | None) -> str | None:
    if pct is None or not np.isfinite(pct):
        return None
    if pct >= 80:
        return "among the highest fifth"
    if pct >= 60:
        return "above the median"
    if pct > 40:
        return "near the median"
    if pct > 20:
        return "below the median"
    return "among the lowest fifth"


def pillar_percentiles(pool: pd.DataFrame, iso: str) -> dict[str, float | None]:
    out = {}
    for pid in PILLARS:
        v = pool[pid].dropna()
        x = pool.loc[iso, pid] if iso in pool.index else np.nan
        out[pid] = None if (v.empty or not np.isfinite(x)) else float((v < x).mean() * 100)
    return out


def missing_indicators(pillar_normals: pd.DataFrame, iso: str) -> list[dict]:
    out = []
    for pid, p in PILLARS.items():
        for spec in p.specs:
            col = f"n__{spec.column}"
            if col in pillar_normals and np.isnan(pillar_normals.loc[iso, col]):
                out.append({"pillar": pid, "indicator": spec.column, "label": IND_LABEL.get(spec.column, spec.column)})
    return out


def explain(iso: str, name: str, strategy: str, scored: pd.DataFrame, ranks: pd.DataFrame,
            pillar_normals: pd.DataFrame, n_eligible: int) -> dict:
    """Structured explanation for one country under one strategy.

    `scored`: run_strategy output for `strategy`; `ranks`: all_strategy_ranks output.
    """
    s = STRATEGIES[strategy]
    row = scored.loc[iso]
    pool = scored[scored["rank"].notna()]
    pct = pillar_percentiles(pool, iso) if iso in pool.index else pillar_percentiles(scored, iso)
    weights = scored.attrs.get("weights", s.weights)
    contribs = sorted(
        ((pid, float(row.get(f"contrib__{pid}", np.nan))) for pid in weights),
        key=lambda t: -np.nan_to_num(t[1], nan=-1))
    sentences: list[str] = []
    r = row["rank"]
    if np.isnan(r):
        sentences.append(f"{name} is not ranked under the {s.label.lower()} strategy: {row['reason']}.")
    else:
        sentences.append(f"{name} ranks {int(r)} of {n_eligible} eligible countries under the "
                         f"{s.label.lower()} strategy.")
    # drivers: pillars in the strategy that are notably high (concern-oriented percentiles)
    high = [pid for pid in weights if pct.get(pid) is not None and pct[pid] >= 60]
    low = [pid for pid in weights if pct.get(pid) is not None and pct[pid] <= 40]
    if high:
        parts = [f"{PILLAR_PHRASE[p]} ({level_phrase(pct[p])})" for p in high]
        sentences.append("Its score is driven by " + _join(parts) + ", relative to other eligible countries.")
    if low and len(weights) > 1:
        parts = [f"{PILLAR_PHRASE[p]} ({level_phrase(pct[p])})" for p in low]
        sentences.append("It scores lower on " + _join(parts) + ".")
    if not high and not low:
        mid = [f"{PILLAR_PHRASE[p]} ({level_phrase(pct[p])})" for p in weights if pct.get(p) is not None]
        if mid:
            sentences.append("Relative to other eligible countries it sits in the middle on " + _join(mid) + ".")
    # context: the pillars this strategy ignores, if they would tell a different story
    ignored = [p for p in PILLARS if p not in weights and pct.get(p) is not None and pct[p] >= 80]
    if ignored and len(weights) <= 3:
        sentences.append("This strategy does not consider " + _join(
            [f"{PILLAR_PHRASE[p]}, where it is {level_phrase(pct[p])}" for p in ignored]) + ".")
    # comparison with other strategies
    if iso in ranks.index:
        rr = ranks.loc[iso]
        others = [(sid, rr[sid]) for sid in STRATEGIES if sid != strategy and not np.isnan(rr[sid])]
        if others and not np.isnan(r):
            best = min(others, key=lambda t: t[1])
            worst = max(others, key=lambda t: t[1])
            if worst[1] - r >= 10:
                sentences.append(f"Its position is less favourable under the {STRATEGIES[worst[0]].label.lower()} "
                                 f"strategy (rank {int(worst[1])}).")
            if r - best[1] >= 10:
                sentences.append(f"It ranks higher under the {STRATEGIES[best[0]].label.lower()} strategy "
                                 f"(rank {int(best[1])}).")
    miss = missing_indicators(pillar_normals, iso)
    miss_in_strategy = [m for m in miss if m["pillar"] in weights]
    if row.get("missing_pillars"):
        sentences.append("No data for: " + _join([PILLARS[p].label.lower() for p in row["missing_pillars"]])
                         + ". Its score uses the remaining pillars with weights rescaled; the possible range is "
                         f"{row['score_low']:.2f}–{row['score_high']:.2f}.")
    elif miss_in_strategy:
        sentences.append("Partially missing: " + _join([m["label"] for m in miss_in_strategy])
                         + " (the pillar uses the indicators that are available).")
    return {
        "iso3": iso, "strategy": strategy, "rank": None if np.isnan(r) else int(r),
        "score": None if np.isnan(row["score"]) else round(float(row["score"]), 4),
        "score_low": None if np.isnan(row["score_low"]) else round(float(row["score_low"]), 4),
        "score_high": None if np.isnan(row["score_high"]) else round(float(row["score_high"]), 4),
        "contributions": [{"pillar": pid, "weight": round(weights[pid], 4),
                           "value": None if np.isnan(row.get(pid, np.nan)) else round(float(row[pid]), 4),
                           "contribution": None if np.isnan(c) else round(c, 4),
                           "percentile": None if pct.get(pid) is None else round(pct[pid], 1)}
                          for pid, c in contribs],
        "missing_indicators": miss,
        "sentences": sentences,
        "text": " ".join(sentences),
    }


def _join(parts: list[str]) -> str:
    if len(parts) <= 1:
        return "".join(parts)
    return ", ".join(parts[:-1]) + " and " + parts[-1]
