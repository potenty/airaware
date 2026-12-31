"""Pillars, strategies and explainable priority scores.

PILLARS group indicators that measure the same concept. Within a pillar the
normalised indicators are *averaged*, so adding a correlated indicator to a
pillar never increases that pillar's influence (the guard against double
counting). Across pillars, user-visible weights apply.

A priority score is a decision-support indicator in [0, 1]. It is **not** a
prediction of disease prevented or a measure of suffering.

Missing data
  * A pillar is computed from whichever of its indicators are available, and its
    `coverage` (share of its indicators present) is reported.
  * A pillar with no indicators is missing. The composite is then computed over
    the available pillars with weights renormalised ("renormalize", default), so
    a poorly monitored country is not pushed down by its missing data.
  * `score_low` / `score_high` give the composite if every missing pillar were at
    the minimum (0) / maximum (1) — the full range missing data could imply.
  * missing_rule="exclude" instead removes incomplete countries from the ranking.
"""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
import pandas as pd

from airaware.analytics.normalize import NormSpec, normalize


@dataclass(frozen=True)
class Pillar:
    id: str
    label: str
    question: str
    specs: tuple[NormSpec, ...]
    rationale: str


PILLARS: dict[str, Pillar] = {p.id: p for p in [
    Pillar(
        "exposure", "Exposure & clean-cooking deficit",
        "How many people, proportionally, still cook with polluting fuels?",
        (NormSpec("deficit_total", "fixed", +1, 0, 100),),
        "Primary reliance on polluting fuels is the best available population-level proxy for household "
        "air-pollution exposure. It is a proxy: it does not measure indoor PM2.5.",
    ),
    Pillar(
        "reach", "Population potentially reached",
        "How many people lack clean cooking in absolute terms?",
        (NormSpec("people_without", "ref", +1, transform="log10"),),
        "Absolute numbers matter for population-level benefit. Log scale so that very large countries do "
        "not compress all others to zero.",
    ),
    Pillar(
        "vulnerability", "Socioeconomic & health vulnerability",
        "How limited are people's resources and access to care?",
        (NormSpec("poverty_300", "fixed", +1, 0, 100),
         NormSpec("u5_mortality", "ref", +1, transform="log10"),
         NormSpec("uhc_index", "fixed", -1, 0, 100)),
        "Poverty limits the ability to pay for clean fuels; under-5 mortality marks child health vulnerability; "
        "low health-service coverage means less care when illness occurs. These are correlated, so they are "
        "averaged within one pillar rather than weighted separately.",
    ),
    Pillar(
        "access", "Access disadvantage (underserved)",
        "Is progress reaching people, and are they geographically hard to reach?",
        (NormSpec("gap_closed_10y", "ref", -1),
         NormSpec("rural_pct", "fixed", +1, 0, 100)),
        "A low share of the clean-cooking gap closed over ten years suggests existing efforts are not reaching "
        "people. A high rural share indicates dispersed, harder-to-serve populations. No global dataset of "
        "programme coverage exists, so coverage itself is not measured.",
    ),
    Pillar(
        "feasibility", "Implementation readiness (proxy)",
        "How much existing infrastructure and market capacity could an intervention build on?",
        (NormSpec("electricity_access", "fixed", +1, 0, 100),
         NormSpec("clean_share_urban", "fixed", +1, 0, 100),
         NormSpec("log_gdp_pc", "ref", +1)),
        "Higher grid access enables e-cooking; urban clean-fuel use indicates working LPG/electric supply chains; "
        "income indicates affordability. These are readiness proxies — **not** intervention cost data, which "
        "are not available on a comparable basis.",
    ),
]}

PILLAR_IDS = list(PILLARS)


@dataclass(frozen=True)
class Strategy:
    id: str
    label: str
    summary: str
    kind: str  # "single" | "weighted"
    weights: dict[str, float] = field(default_factory=dict)
    rank_column: str | None = None  # single-indicator strategies rank on a raw column


STRATEGIES: dict[str, Strategy] = {s.id: s for s in [
    Strategy("population", "Population-first",
             "Ranks by the absolute number of people without clean cooking.",
             "single", {"reach": 1.0}, "people_without"),
    Strategy("exposure", "Exposure-first",
             "Ranks by the share of the population without clean cooking.",
             "single", {"exposure": 1.0}, "deficit_total"),
    Strategy("feasibility", "Feasibility-first",
             "Ranks eligible countries by implementation-readiness proxies (grid access, urban clean-fuel "
             "markets, income).",
             "single", {"feasibility": 1.0}, None),
    Strategy("equity", "Equity-first",
             "Combines exposure with vulnerability and access disadvantage; ignores feasibility and size.",
             "weighted", {"exposure": 0.35, "vulnerability": 0.40, "access": 0.25}),
    Strategy("balanced", "Balanced",
             "User-adjustable weights across all five pillars (equal by default).",
             "weighted", {p: 0.2 for p in PILLAR_IDS}),
]}

ILLUSTRATIVE_WEIGHTS_NOTE = (
    "Default weights are illustrative choices that express each strategy's intent, not validated values. "
    "A programme sets its own; the sensitivity tools show how far rankings move when the weights change."
)


def compute_pillars(panel: pd.DataFrame, reference: pd.DataFrame | None = None) -> tuple[pd.DataFrame, dict]:
    """Return per-country pillar scores, indicator normals, and coverage.

    `reference` is the global set used for 'ref' bounds (defaults to `panel`).
    Columns: <pillar>, <pillar>__coverage, n__<indicator>.
    """
    reference = panel if reference is None else reference
    out = pd.DataFrame(index=panel.index)
    bounds = {}
    for pid, pillar in PILLARS.items():
        normals = []
        for spec in pillar.specs:
            n, b = normalize(panel[spec.column], spec, reference[spec.column])
            out[f"n__{spec.column}"] = n
            bounds[spec.column] = b
            normals.append(n)
        mat = pd.concat(normals, axis=1)
        out[pid] = mat.mean(axis=1, skipna=True)  # NaN when all missing
        out[f"{pid}__coverage"] = mat.notna().mean(axis=1)
    return out, bounds


def normalise_weights(weights: dict[str, float]) -> dict[str, float]:
    w = {k: float(v) for k, v in weights.items() if k in PILLARS and float(v) > 0}
    total = sum(w.values())
    if total <= 0:
        raise ValueError("at least one pillar weight must be positive")
    return {k: v / total for k, v in w.items()}


def composite(pillars: pd.DataFrame, weights: dict[str, float]) -> pd.DataFrame:
    """Weighted composite with renormalisation over available pillars and missing-data bounds."""
    w = normalise_weights(weights)
    cols = list(w)
    vals = pillars[cols]
    wv = pd.Series(w)
    avail = vals.notna()
    w_avail = avail.mul(wv, axis=1)
    w_sum = w_avail.sum(axis=1)
    contrib_abs = vals.fillna(0).mul(wv, axis=1)  # w_p * s_p (0 contribution where missing)
    score = contrib_abs.sum(axis=1) / w_sum.replace(0, np.nan)
    out = pd.DataFrame(index=pillars.index)
    out["score"] = score
    out["score_low"] = contrib_abs.sum(axis=1)  # missing pillars at 0
    out["score_high"] = contrib_abs.sum(axis=1) + (1 - w_sum)  # missing pillars at 1
    out["weight_coverage"] = w_sum
    out["complete"] = w_sum >= 1 - 1e-9
    for c in cols:
        # contribution to the renormalised score; sums to `score`
        out[f"contrib__{c}"] = contrib_abs[c] / w_sum.replace(0, np.nan)
    out["missing_pillars"] = [
        [c for c in cols if not avail.loc[i, c]] for i in pillars.index
    ]
    return out


def strategy_scores(panel: pd.DataFrame, pillars: pd.DataFrame, strategy: str,
                    weights: dict[str, float] | None = None) -> pd.DataFrame:
    """Score every country under `strategy`. Higher `score` = higher priority."""
    s = STRATEGIES[strategy]
    w = dict(s.weights)
    if weights and s.kind == "weighted":
        w = weights
    res = composite(pillars, w)
    if s.rank_column:
        # single-indicator strategies rank on the raw quantity (normalisation is monotone,
        # so this only matters for ties and readability)
        res["rank_value"] = panel[s.rank_column]
    else:
        res["rank_value"] = res["score"]
    res.attrs["weights"] = normalise_weights(w)
    return res


def rank(scores: pd.DataFrame, eligible: pd.Series, missing_rule: str = "renormalize",
         tiebreak: pd.Series | None = None) -> pd.Series:
    """Dense ordinal ranks (1 = top) for eligible countries; NaN otherwise.

    Ties are broken deterministically by `tiebreak` (descending) then ISO3, so the
    same inputs always produce the same ranking.
    """
    mask = eligible & scores["rank_value"].notna()
    if missing_rule == "exclude":
        mask &= scores["complete"]
    d = pd.DataFrame({"v": scores["rank_value"][mask]})
    d["t"] = (tiebreak if tiebreak is not None else pd.Series(0.0, index=scores.index))[mask].fillna(-np.inf)
    d["iso"] = d.index
    d = d.sort_values(["v", "t", "iso"], ascending=[False, False, True])
    r = pd.Series(np.arange(1, len(d) + 1, dtype=float), index=d.index)
    return r.reindex(scores.index)


HOW_IT_WORKS_COUNTRIES = ("COD", "UGA", "HTI", "NGA", "BGD", "PAK")  # chosen to span the range; fixed, not result-picked
HOW_IT_WORKS_STRATEGIES = ("equity", "exposure")


def how_it_works(panel: pd.DataFrame) -> dict:
    """Real pillar values for six countries, ranked among themselves under two of the five strategies.

    Feeds the home-page schematic. Ranks are within these six only, not the global ranking."""
    pil, _ = compute_pillars(panel)
    sig = ("exposure", "vulnerability", "access")
    rows = []
    for iso in HOW_IT_WORKS_COUNTRIES:
        v = {s: float(pil.loc[iso, s]) for s in sig}
        rows.append({"iso3": iso, "name": str(panel.loc[iso, "name"]), "v": v})
    strategies = {}
    for sid in HOW_IT_WORKS_STRATEGIES:
        w = normalise_weights(STRATEGIES[sid].weights)
        w = {s: w.get(s, 0.0) for s in sig}
        order = sorted(rows, key=lambda r: -sum(w[s] * r["v"][s] for s in sig))
        strategies[sid] = {"label": STRATEGIES[sid].label, "weights": w,
                           "rank": {r["iso3"]: i for i, r in enumerate(order)}}
    return {"evidence": "derived", "countries": rows, "strategies": strategies,
            "note": "Ranks are among these six countries only. Equity-first and Exposure-first are two of AirAware's five strategies."}
