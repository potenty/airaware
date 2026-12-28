"""Sensitivity analysis for priority rankings.

Three independent checks, all seeded and therefore reproducible:

1. Weight perturbation — weights are resampled from a Dirichlet distribution
   centred on the chosen weights (concentration κ; larger κ = smaller
   perturbations). For each country: 5th/50th/95th percentile rank and the
   probability of staying in the top K.
2. Data uncertainty — the exposure deficit (and people without clean cooking)
   are set to the lower and upper bounds of WHO's published uncertainty intervals, all
   countries at once, and the ranking is recomputed. This shows whether the
   ranking is robust to WHO's own model uncertainty (it is not a full
   propagation: bounds are not jointly sampled).
3. One-at-a-time — each pillar weight is halved and increased by 50%, others
   rescaled, and the rank change is recorded.

Single-pillar strategies have no weights to perturb; only check 2 applies.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from airaware.analytics import panel as panel_mod
from airaware.analytics.engine import Config, eligibility, pillars_for_year, run_strategy
from airaware.analytics.scoring import STRATEGIES, compute_pillars, normalise_weights, rank, strategy_scores


def _ranks_matrix(vals: np.ndarray, avail: np.ndarray, W: np.ndarray, tiebreak: np.ndarray) -> np.ndarray:
    """vals/avail: (n, P); W: (S, P) rows summing to 1. Returns ranks (S, n), 1 = top."""
    num = np.nan_to_num(vals) @ W.T  # (n, S)
    den = avail.astype(float) @ W.T
    with np.errstate(invalid="ignore", divide="ignore"):
        score = num / den
    score = np.where(den > 0, score, -np.inf).T  # (S, n)
    # lexsort: primary score desc, secondary tiebreak desc
    order = np.lexsort((-np.broadcast_to(tiebreak, score.shape), -score), axis=1)
    ranks = np.empty_like(order)
    S, n = score.shape
    ranks[np.arange(S)[:, None], order] = np.arange(1, n + 1)
    return ranks


def weight_perturbation(cfg: Config, top_k: int = 15, samples: int = 500, concentration: float = 40.0,
                        seed: int = 20240601) -> dict:
    s = STRATEGIES[cfg.strategy]
    if s.kind != "weighted":
        return {"applicable": False, "reason": f"{s.label} ranks on a single pillar; there are no weights to perturb."}
    base = run_strategy(cfg)
    w = base.attrs["weights"]
    pids = list(w)
    elig = base[base["rank"].notna()]
    pil, _ = pillars_for_year(cfg.year)
    vals = pil.loc[elig.index, pids].to_numpy(dtype=float)
    avail = ~np.isnan(vals)
    p = panel_mod.build_panel(cfg.year)
    tb = p.loc[elig.index, "people_without"].fillna(-1).to_numpy(dtype=float)
    rng = np.random.default_rng(seed)
    W = rng.dirichlet(np.array([w[k] for k in pids]) * concentration, size=samples)
    R = _ranks_matrix(vals, avail, W, tb)
    k = min(top_k, len(elig))
    out = []
    for j, iso in enumerate(elig.index):
        r = R[:, j]
        out.append({
            "iso3": iso, "rank": int(elig.loc[iso, "rank"]),
            "p05": int(np.percentile(r, 5)), "p50": int(np.percentile(r, 50)), "p95": int(np.percentile(r, 95)),
            "p_top_k": round(float((r <= k).mean()), 3),
        })
    out.sort(key=lambda x: x["rank"])
    return {"applicable": True, "samples": samples, "concentration": concentration, "seed": seed,
            "top_k": k, "weights": w, "countries": out}


def data_uncertainty(cfg: Config) -> dict:
    p = panel_mod.build_panel(cfg.year)
    base = run_strategy(cfg)
    el = eligibility(p, cfg)
    res = {}
    for bound in ("low", "high"):
        q = p.copy()
        for col in ("deficit_total", "people_without"):
            q[col] = q[f"{col}__{bound}"].where(q[f"{col}__{bound}"].notna(), q[col])
        pil, _ = compute_pillars(q, q)
        sc = strategy_scores(q, pil, cfg.strategy, cfg.weights_dict())
        res[bound] = rank(sc, el["eligible"], cfg.missing_rule, tiebreak=q["people_without"])
    out = []
    for iso in base.index[base["rank"].notna()]:
        r0 = int(base.loc[iso, "rank"])
        lo, hi = res["low"].get(iso), res["high"].get(iso)
        vals = [r for r in (r0, lo, hi) if r is not None and not np.isnan(r)]
        out.append({"iso3": iso, "rank": r0,
                    "rank_at_low_deficit": None if lo is None or np.isnan(lo) else int(lo),
                    "rank_at_high_deficit": None if hi is None or np.isnan(hi) else int(hi),
                    "best": int(min(vals)), "worst": int(max(vals))})
    out.sort(key=lambda x: x["rank"])
    return {"method": "WHO uncertainty-interval bounds applied to all countries simultaneously", "countries": out}


def one_at_a_time(cfg: Config, focus: list[str] | None = None, top_k: int = 15) -> dict:
    s = STRATEGIES[cfg.strategy]
    if s.kind != "weighted":
        return {"applicable": False, "reason": f"{s.label} ranks on a single pillar."}
    base = run_strategy(cfg)
    w = base.attrs["weights"]
    focus = focus or list(base.sort_values("rank").index[:top_k])
    rows = []
    for pid in w:
        for factor in (0.5, 1.5):
            w2 = dict(w)
            w2[pid] = w[pid] * factor
            w2 = normalise_weights(w2)
            cfg2 = Config(year=cfg.year, strategy=cfg.strategy, weights=tuple(sorted(w2.items())),
                          scope=cfg.scope, min_deficit=cfg.min_deficit, missing_rule=cfg.missing_rule)
            r = run_strategy(cfg2)["rank"]
            for iso in focus:
                if np.isnan(base.loc[iso, "rank"]):
                    continue
                rows.append({"iso3": iso, "pillar": pid, "factor": factor,
                             "rank": int(base.loc[iso, "rank"]), "new_rank": int(r[iso])})
    return {"applicable": True, "weights": w, "changes": rows}
