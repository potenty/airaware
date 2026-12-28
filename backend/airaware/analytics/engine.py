"""Engine: scope, eligibility and strategy rankings for a configuration."""
from __future__ import annotations

from dataclasses import dataclass, field
from functools import lru_cache

import numpy as np
import pandas as pd

from airaware.analytics import panel as panel_mod
from airaware.analytics.scoring import PILLAR_IDS, STRATEGIES, compute_pillars, rank, strategy_scores

SCOPE_TYPES = ("all", "who_region", "wb_region", "income_level", "countries")


@dataclass(frozen=True)
class Scope:
    type: str = "all"
    values: tuple[str, ...] = ()

    def label(self) -> str:
        if self.type == "all" or not self.values:
            return "All countries"
        return ", ".join(self.values)


@dataclass(frozen=True)
class Config:
    year: int = 2024
    strategy: str = "equity"
    weights: tuple[tuple[str, float], ...] = ()  # only used by weighted strategies
    scope: Scope = field(default_factory=Scope)
    min_deficit: float = 10.0  # % without clean cooking for a country to be eligible
    missing_rule: str = "renormalize"  # | "exclude"

    def weights_dict(self) -> dict[str, float] | None:
        return dict(self.weights) if self.weights else None


def in_scope(p: pd.DataFrame, scope: Scope) -> pd.Series:
    if scope.type == "all" or not scope.values:
        return pd.Series(True, index=p.index)
    if scope.type == "countries":
        return pd.Series(p.index.isin(scope.values), index=p.index)
    if scope.type not in SCOPE_TYPES:
        raise ValueError(f"unknown scope type {scope.type}")
    return p[scope.type].isin(scope.values).fillna(False)


@lru_cache(maxsize=32)
def pillars_for_year(year: int) -> tuple[pd.DataFrame, dict]:
    p = panel_mod.build_panel(year)
    # the reference set is every country with data that year (scope-independent)
    return compute_pillars(p, p)


def eligibility(p: pd.DataFrame, cfg: Config) -> pd.DataFrame:
    scope = in_scope(p, cfg.scope)
    has_deficit = p["deficit_total"].notna()
    meets = p["deficit_total"] >= cfg.min_deficit
    reason = pd.Series("eligible", index=p.index)
    reason[~meets & has_deficit] = f"deficit below {cfg.min_deficit:g}%"
    reason[~has_deficit] = "no WHO clean-cooking estimate"
    reason[~scope] = "outside scope"
    return pd.DataFrame({"in_scope": scope, "eligible": scope & has_deficit & meets, "reason": reason})


def run_strategy(cfg: Config, strategy: str | None = None) -> pd.DataFrame:
    """Scores + ranks for one strategy. Index iso3; includes ineligible rows (rank NaN)."""
    sid = strategy or cfg.strategy
    p = panel_mod.build_panel(cfg.year)
    pil, _ = pillars_for_year(cfg.year)
    el = eligibility(p, cfg)
    sc = strategy_scores(p, pil, sid, cfg.weights_dict() if sid == cfg.strategy else None)
    weights = sc.attrs["weights"]
    sc["rank"] = rank(sc, el["eligible"], cfg.missing_rule, tiebreak=p["people_without"])
    if cfg.missing_rule == "exclude":
        el = el.copy()
        el.loc[el.eligible & ~sc["complete"], "reason"] = "excluded: incomplete data"
    sc = sc.join(el).join(pil[PILLAR_IDS + [f"{x}__coverage" for x in PILLAR_IDS]])
    sc.attrs["weights"] = weights
    sc.attrs["strategy"] = sid
    return sc


def all_strategy_ranks(cfg: Config) -> pd.DataFrame:
    """Rank of every country under every strategy (the configured strategy uses cfg weights)."""
    out = {}
    for sid in STRATEGIES:
        r = run_strategy(cfg, sid)
        out[sid] = r["rank"]
    return pd.DataFrame(out)


def percentile_in_reference(values: pd.Series, x: float) -> float | None:
    v = values.dropna()
    if v.empty or x is None or not np.isfinite(x):
        return None
    return float((v < x).mean() * 100)
