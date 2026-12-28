"""Allocation of hypothetical resource units.

No comparable cost data exist for clean-cooking interventions across countries,
so AirAware does not allocate money. It allocates abstract **resource units**
(e.g. "programme slots", or any unit a user defines). Everything returned here
has evidence class "hypothetical".

Algorithm
  1. Rank eligible countries under the chosen strategy (engine.run_strategy).
  2. Select the top K (`max_countries`).
  3. Split `units` among the selected countries by `rule`:
       equal         – the same number of units each
       need          – proportional to people without clean cooking
       priority_need – proportional to score × people without clean cooking
  4. Optional reach assumption: if the user states `people_per_unit`, each
     country's allocation is capped at the units needed to cover everyone
     without clean cooking there, and the excess is redistributed (water-filling)
     to uncapped selected countries. Unused units are reported, never hidden.

Potential reach is shown **only** when the user supplies `people_per_unit`; it is
an arithmetic consequence of that assumption, not an estimate of real uptake.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

RULES = ("equal", "need", "priority_need")


@dataclass(frozen=True)
class AllocationParams:
    units: float = 1000.0
    max_countries: int = 15
    rule: str = "need"
    people_per_unit: float | None = None


def split_units(weights: pd.Series, units: float, caps: pd.Series | None = None) -> tuple[pd.Series, float]:
    """Split `units` proportionally to `weights`, respecting per-item `caps`.

    Returns (allocation, unallocated). Deterministic; sum(allocation) + unallocated == units.
    """
    w = weights.astype(float).clip(lower=0).fillna(0)
    alloc = pd.Series(0.0, index=w.index)
    if len(w) == 0 or units <= 0:
        return alloc, float(max(units, 0))
    if w.sum() <= 0:
        w = pd.Series(1.0, index=w.index)
    remaining = float(units)
    active = pd.Series(True, index=w.index)
    caps = None if caps is None else caps.astype(float).reindex(w.index)
    for _ in range(len(w) + 1):
        if remaining <= 1e-9 or not active.any():
            break
        ws = w[active]
        if ws.sum() <= 0:
            ws = pd.Series(1.0, index=ws.index)
        share = remaining * ws / ws.sum()
        if caps is None:
            alloc[share.index] += share
            remaining = 0.0
            break
        room = (caps[share.index] - alloc[share.index]).clip(lower=0)
        take = np.minimum(share, room)
        alloc[share.index] += take
        remaining -= float(take.sum())
        active[share.index[(room - take) <= 1e-9]] = False
    return alloc, max(remaining, 0.0)


def allocate(ranked: pd.DataFrame, people_without: pd.Series, params: AllocationParams) -> dict:
    """`ranked` must contain columns rank, score. Returns the selection and the split."""
    if params.rule not in RULES:
        raise ValueError(f"rule must be one of {RULES}")
    if params.max_countries < 1:
        raise ValueError("max_countries must be ≥ 1")
    if params.units < 0:
        raise ValueError("units must be ≥ 0")
    cand = ranked[ranked["rank"].notna()].sort_values("rank")
    sel = cand.head(int(params.max_countries))
    need = people_without.reindex(sel.index)
    if params.rule == "equal":
        w = pd.Series(1.0, index=sel.index)
    elif params.rule == "need":
        w = need.fillna(0)
    else:
        w = sel["score"].fillna(0) * need.fillna(0)
    caps = None
    if params.people_per_unit:
        caps = need / float(params.people_per_unit)
    alloc, unallocated = split_units(w, params.units, caps)
    reach = None
    if params.people_per_unit:
        reach = (alloc * float(params.people_per_unit)).clip(upper=need)
    return {
        "selected": list(sel.index),
        "units": alloc,
        "unallocated": unallocated,
        "reach": reach,
        "candidates": list(cand.index),
    }
