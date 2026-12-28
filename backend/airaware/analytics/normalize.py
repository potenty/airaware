"""Indicator normalisation.

All normalised values are in [0, 1] and oriented so that **1 = greater priority
concern** for the pillar they feed (direction is applied here, once).

Two methods, chosen per indicator and documented in SPECS:
  fixed    – min-max against natural bounds (e.g. 0–100 for percentages). The
             score of a country does not depend on which other countries are in
             the data, which keeps results stable across scopes and years.
  ref      – min-max against the 2nd–98th percentile of the *global reference set*
             (every country with a value that year), values clipped to [0, 1].
             Used where there is no natural bound (mortality, log income, people).
Missing values stay NaN. They are never converted to 0.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd


@dataclass(frozen=True)
class NormSpec:
    column: str
    method: str  # "fixed" | "ref"
    direction: int  # +1: higher raw value = more concern; -1: lower raw value = more concern
    lo: float | None = None
    hi: float | None = None
    transform: str | None = None  # "log10"


def minmax(x: pd.Series, lo: float, hi: float) -> pd.Series:
    if not np.isfinite(lo) or not np.isfinite(hi) or hi <= lo:
        # degenerate reference set: every available value is equally placed
        return x.where(x.isna(), 0.5)
    return ((x - lo) / (hi - lo)).clip(0, 1)


def reference_bounds(x: pd.Series, q_lo: float = 0.02, q_hi: float = 0.98) -> tuple[float, float]:
    v = x.dropna()
    if v.empty:
        return float("nan"), float("nan")
    return float(v.quantile(q_lo)), float(v.quantile(q_hi))


def normalize(x: pd.Series, spec: NormSpec, reference: pd.Series | None = None) -> tuple[pd.Series, dict]:
    """Normalise `x`. `reference` (default x) defines bounds for method='ref'.

    Returns the normalised series and the bounds actually used (for display).
    """
    x = x.astype(float)
    ref = (reference if reference is not None else x).astype(float)
    zero = pd.Series(False, index=x.index)
    if spec.transform == "log10":
        # a true zero (e.g. nobody without clean cooking) is the lowest possible value,
        # not a missing one: it is placed at the bottom of the scale below.
        zero = x == 0
        x = np.log10(x.where(x > 0))
        ref = np.log10(ref.where(ref > 0))
    if spec.method == "fixed":
        lo, hi = float(spec.lo), float(spec.hi)
    elif spec.method == "ref":
        lo, hi = reference_bounds(ref)
    else:  # pragma: no cover - guarded by SPECS
        raise ValueError(spec.method)
    n = minmax(x, lo, hi)
    n = n.mask(zero, 0.0)
    if spec.direction < 0:
        n = 1 - n
    return n, {"lo": lo, "hi": hi, "method": spec.method, "direction": spec.direction,
               "transform": spec.transform}
