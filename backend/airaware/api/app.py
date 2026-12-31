"""AirAware HTTP API.

All analytical computation happens in `airaware.analytics`; this module only
validates requests and serialises results.

    uvicorn airaware.api.app:app --port 8000
"""
from __future__ import annotations

import json
import math
from typing import Any, Literal

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field, field_validator

from airaware import catalog, chemistry
from airaware.analytics import alerts as alerts_mod
from airaware.analytics import dots as dots_mod
from airaware.analytics import vintage as vintage_mod
from airaware.analytics import off_track as off_track_mod
from airaware.analytics import languages as languages_mod
from airaware.analytics import engine, overview, panel, profile, scenarios, sensitivity, vulnerability
from airaware.analytics.allocation import RULES, AllocationParams
from airaware.analytics.engine import Config, Scope
from airaware.analytics.explain import explain
from airaware.analytics.scoring import ILLUSTRATIVE_WEIGHTS_NOTE, PILLAR_IDS, PILLARS, STRATEGIES
from airaware.config import BOUNDARIES_PATH, MANIFEST_PATH, QUALITY_PATH

app = FastAPI(title="AirAware API", version="0.1.0")
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET", "POST"], allow_headers=["*"])


def clean(o: Any) -> Any:
    """Make numpy/pandas values JSON-safe; NaN/inf become null (missing stays missing)."""
    if isinstance(o, dict):
        return {str(k): clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [clean(v) for v in o]
    if isinstance(o, (np.integer,)):
        return int(o)
    if isinstance(o, (float, np.floating)):
        return None if not math.isfinite(float(o)) else float(o)
    if isinstance(o, np.bool_):
        return bool(o)
    if o is pd.NA or o is pd.NaT:
        return None
    return o


def ok(payload: Any) -> JSONResponse:
    return JSONResponse(clean(payload))


# --------------------------------------------------------------------------- models
class ScopeIn(BaseModel):
    type: Literal["all", "who_region", "wb_region", "income_level", "countries"] = "all"
    values: list[str] = []


class ConfigIn(BaseModel):
    year: int = Field(2024, ge=panel.YEAR_MIN + 0, le=panel.YEAR_MAX)
    strategy: Literal["population", "exposure", "feasibility", "equity", "balanced"] = "equity"
    weights: dict[str, float] | None = None
    scope: ScopeIn = ScopeIn()
    min_deficit: float = Field(10.0, ge=0, le=100)
    missing_rule: Literal["renormalize", "exclude"] = "renormalize"

    @field_validator("weights")
    @classmethod
    def _w(cls, v):
        if v is None:
            return v
        bad = set(v) - set(PILLAR_IDS)
        if bad:
            raise ValueError(f"unknown pillars {bad}")
        if any(x < 0 for x in v.values()) or sum(v.values()) <= 0:
            raise ValueError("weights must be non-negative with a positive sum")
        return v

    def to_config(self) -> Config:
        w = tuple(sorted(self.weights.items())) if self.weights else ()
        return Config(year=self.year, strategy=self.strategy, weights=w,
                      scope=Scope(self.scope.type, tuple(self.scope.values)),
                      min_deficit=self.min_deficit, missing_rule=self.missing_rule)


class AllocationIn(BaseModel):
    units: float = Field(1000, ge=0, le=1e9)
    max_countries: int = Field(15, ge=1, le=100)
    rule: Literal["equal", "need", "priority_need"] = "need"
    people_per_unit: float | None = Field(None, gt=0, le=1e9)

    def to_params(self) -> AllocationParams:
        return AllocationParams(self.units, self.max_countries, self.rule, self.people_per_unit)


class ScenarioIn(BaseModel):
    name: str = Field("Scenario", max_length=60)
    config: ConfigIn = ConfigIn()
    allocation: AllocationIn = AllocationIn()

    def to_scenario(self) -> scenarios.Scenario:
        return scenarios.Scenario(self.name, self.config.to_config(), self.allocation.to_params())


class CompareIn(BaseModel):
    scenarios: list[ScenarioIn] = Field(..., min_length=2, max_length=4)


# --------------------------------------------------------------------------- metadata
@app.get("/api/health")
def health():
    """Liveness plus a deploy check: are the committed processed data files present in this bundle?"""
    from airaware.config import PROCESSED_DIR
    files = {p: (PROCESSED_DIR / p).is_file() for p in PROCESSED_FILES}
    files.update({f"analysis/off_track/results/{p}": (off_track_mod.DIR / "results" / p).is_file()
                  for p in ("summary.json", "projections.csv")})
    return JSONResponse({"ok": all(files.values()), "processed": files}, status_code=200 if all(files.values()) else 503)


PROCESSED_FILES = ("observations.parquet", "countries.parquet", "aggregates.parquet", "boundaries.geojson",
                   "neighbors.json", "manifest.json", "quality.json", "vintage.json")


@app.get("/api/meta")
def meta():
    m = json.loads(MANIFEST_PATH.read_text())
    retrieved = sorted(v["retrieved_at"] for v in m["raw_files"].values())
    return ok({
        "built_at": m["built_at"], "retrieved_earliest": retrieved[0], "retrieved_latest": retrieved[-1],
        "years": {"min": panel.YEAR_MIN, "max": panel.YEAR_MAX, "default": panel.YEAR_MAX},
        "vintage": vintage_mod.clean_fuel_vintage(),
        "sources": catalog.sources_as_dicts(),
        "raw_files": m["raw_files"], "transformations": m["transformations"],
        "boundary_notes": m["boundary_notes"],
        "indicators": {i: panel.indicator_meta(i) for i in panel.all_indicator_ids()},
        "pillars": [{"id": p.id, "label": p.label, "question": p.question, "rationale": p.rationale,
                     "indicators": [{"column": s.column, "method": s.method, "direction": s.direction,
                                     "lo": s.lo, "hi": s.hi, "transform": s.transform} for s in p.specs]}
                    for p in PILLARS.values()],
        "strategies": [{"id": s.id, "label": s.label, "summary": s.summary, "kind": s.kind,
                        "weights": s.weights, "rank_column": s.rank_column} for s in STRATEGIES.values()],
        "weights_note": ILLUSTRATIVE_WEIGHTS_NOTE,
        "lookback": {"who_hhe": 0, "default_wb": panel.DEFAULT_LOOKBACK_WB, **{k: v for k, v in panel.LOOKBACK.items()}},
        "unavailable": [panel.INTERVENTION_COVERAGE_STATUS,
                        {"id": "intervention_cost", "label": "Intervention cost data", "available": False,
                         "reason": "No comparable, openly licensed cross-country cost dataset. AirAware allocates "
                                   "hypothetical resource units instead of money."},
                        {"id": "subnational", "label": "Subnational estimates", "available": False,
                         "reason": "WHO and the World Bank publish these series nationally, the level at which "
                                   "clean-cooking targets are set. Subnational survey data (DHS, MICS) are the next "
                                   "data step on the roadmap; until then all results are country-level."}],
        "allocation_rules": list(RULES),
        "alert_rules": alerts_mod.RULES,
    })


@app.get("/api/countries")
def countries():
    c = panel.countries()
    p = panel.build_panel(panel.YEAR_MAX)
    out = []
    for r in c.itertuples():
        out.append({"iso3": r.iso3, "name": r.name, "who_region": r.who_region, "wb_region": r.wb_region,
                    "income_level": r.income_level, "has_estimate": bool(pd.notna(p.loc[r.iso3, "deficit_total"])),
                    "lon": r.lon, "lat": r.lat})
    return ok(sorted(out, key=lambda x: x["name"]))


@app.get("/api/boundaries")
def boundaries():
    return Response(BOUNDARIES_PATH.read_bytes(), media_type="application/geo+json",
                    headers={"Cache-Control": "public, max-age=86400"})


@app.get("/api/quality")
def quality():
    q = json.loads(QUALITY_PATH.read_text())
    for row in q["indicators"]:
        try:
            row.update({k: v for k, v in panel.indicator_meta(row["indicator"]).items()
                        if k in ("label", "unit", "evidence", "source")})
        except KeyError:
            pass
    q["missingness_diagnostic"] = missingness_diagnostic()
    return ok(q)


def missingness_diagnostic(year: int = panel.YEAR_MAX) -> dict:
    """Do incomplete-data countries rank systematically differently? (Analytical validation.)"""
    out = {}
    for sid in ("equity", "balanced"):
        r = engine.run_strategy(Config(year=year, strategy=sid))
        e = r[r["rank"].notna()]
        n = len(e)
        pct = 1 - (e["rank"] - 1) / max(n - 1, 1)
        comp, inc = pct[e["complete"]], pct[~e["complete"]]
        out[sid] = {"eligible": n, "complete": int(len(comp)), "incomplete": int(len(inc)),
                    "mean_rank_pct_complete": float(comp.mean()) if len(comp) else None,
                    "mean_rank_pct_incomplete": float(inc.mean()) if len(inc) else None}
    p = panel.build_panel(year)
    pil, _ = engine.pillars_for_year(year)
    elig = p.index[p["deficit_total"] >= 10]
    corr = pil.loc[elig, PILLAR_IDS].corr().round(3)
    return {"by_strategy": out, "pillar_correlation": corr.to_dict(), "correlation_universe": int(len(elig)),
            "note": "Rank percentile: 1 = top of the ranking. Pillar correlations are computed over eligible "
                    "countries (deficit ≥ 10%)."}


# --------------------------------------------------------------------------- data
@app.get("/api/overview")
def get_overview(year: int = Query(panel.YEAR_MAX, ge=panel.YEAR_MIN, le=panel.YEAR_MAX)):
    return ok({**overview.overview(year), "vintage": vintage_mod.clean_fuel_vintage()})


LAYER_PCT_BREAKS = [5, 20, 40, 60, 80, 95]


def _breaks(v: pd.Series, unit: str, kind: str) -> list[float]:
    v = v.dropna()
    if v.empty:
        return []
    if kind in ("pillar", "score"):
        return [0.15, 0.3, 0.45, 0.6, 0.75]
    if "%" in unit and v.min() >= 0 and v.max() <= 100:
        return LAYER_PCT_BREAKS
    qs = np.unique(np.quantile(v, [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6]))
    return [float(f"{q:.2g}") for q in qs]


@app.get("/api/off-track")
def off_track_route():
    return ok(off_track_mod.off_track())


@app.get("/api/how-it-works")
def how_it_works_route():
    from airaware.analytics import scoring as _sc
    return ok(_sc.how_it_works(panel.build_panel(panel.YEAR_MAX)))


@app.get("/api/lookup/{iso3}")
def lookup(iso3: str):
    """Plain-language country card for the public look-up: WHO values as published, plus the off-track group."""
    iso3 = iso3.upper()
    p = panel.build_panel(panel.YEAR_MAX)
    if iso3 not in p.index:
        raise HTTPException(404, "Unknown country")
    r = p.loc[iso3]
    num = lambda v: None if v is None or (isinstance(v, float) and math.isnan(v)) else float(v)
    prof = profile.profile(iso3, Config(year=panel.YEAR_MAX))
    series = prof.get("trends", {}).get("clean_total", [])
    fuels = [f for f in prof.get("fuel_mix", []) if not f.get("clean") and f.get("value") is not None]
    top = max(fuels, key=lambda f: f["value"]) if fuels else None
    return ok({
        "iso3": iso3, "name": str(r["name"]), "year": panel.YEAR_MAX, "income_level": r.get("income_level"),
        "clean": {"value": num(r.get("clean_share_total")), "low": num(r.get("clean_share_total__low")), "high": num(r.get("clean_share_total__high")), "evidence": "modeled"},
        "people_without": {"value": num(r.get("people_without")), "evidence": "derived"},
        "series": series,
        "top_polluting_fuel": ({"label": top["short"], "value": top["value"], "low": top.get("low"), "high": top.get("high"), "year": top.get("year"), "evidence": "modeled"} if top else None),
        "status": off_track_mod.country_status(iso3),
    })


@app.get("/api/kitchen")
def kitchen_route(emission: float = Query(1.75), vented: bool = Query(False), volume: float = Query(30.0),
                  aer: float = Query(15.0), burn: float = Query(4.0), stove: str | None = Query(None)):
    """One simulated kitchen (WHO single-zone model). Hypothetical: a model, not a measurement of any home."""
    from airaware.analytics import kitchen as _k
    try:
        r = _k.simulate(emission, vented, volume, aer, burn, stove=stove)
    except ValueError as e:
        raise HTTPException(422, str(e))
    r["reproduction"] = _kitchen_reproduction()
    return ok(r)


_REPRO: list | None = None


def _kitchen_reproduction():
    global _REPRO
    if _REPRO is None:
        from airaware.analytics import kitchen as _k
        _REPRO = {"who": _k.reproduction(), "johnson": _k.johnson_reproduction()}
    return _REPRO


@app.get("/api/languages")
def languages_route(year: int = Query(2024)):
    return ok(languages_mod.ranking(year))


@app.get("/api/dots")
def get_dots(year: int = Query(panel.YEAR_MAX, ge=panel.YEAR_MIN, le=panel.YEAR_MAX)):
    """One dot per 100,000 people without clean cooking, placed inside national borders (visual unit)."""
    return ok(dots_mod.dots(year))


@app.get("/api/chemistry")
def get_chemistry():
    """Sourced, descriptive emissions reference for polluting fuels. Not used in any score."""
    return ok(chemistry.payload())


@app.get("/api/layer")
def layer(indicator: str = "deficit_total", year: int = Query(panel.YEAR_MAX, ge=panel.YEAR_MIN, le=panel.YEAR_MAX),
          min_deficit: float = 10.0):
    p = panel.build_panel(year)
    kind = "indicator"
    if indicator.startswith("pillar:"):
        pid = indicator.split(":", 1)[1]
        if pid not in PILLARS:
            raise HTTPException(404, f"unknown pillar {pid}")
        pil, _ = engine.pillars_for_year(year)
        values, low, high, years = pil[pid], None, None, None
        meta = {"label": PILLARS[pid].label, "short": PILLARS[pid].label, "unit": "index (0–1)",
                "evidence": "derived", "source": "AirAware (derived)", "higher_is": "worse",
                "description": PILLARS[pid].question + " " + PILLARS[pid].rationale}
        if pid == "feasibility":
            meta["higher_is"] = "better"
        kind = "pillar"
    elif indicator.startswith("score:"):
        sid = indicator.split(":", 1)[1]
        if sid not in STRATEGIES:
            raise HTTPException(404, f"unknown strategy {sid}")
        r = engine.run_strategy(Config(year=year, strategy=sid, min_deficit=min_deficit))
        values = r["score"].where(r["eligible"])
        low, high, years = r["score_low"].where(r["eligible"]), r["score_high"].where(r["eligible"]), None
        meta = {"label": f"{STRATEGIES[sid].label} priority score", "short": f"{STRATEGIES[sid].label} score",
                "unit": "index (0–1)", "evidence": "derived", "source": "AirAware (derived)", "higher_is": "worse",
                "description": STRATEGIES[sid].summary + f" Shown for countries with a deficit ≥ {min_deficit:g}%. "
                               "A decision-support indicator — not a measure of disease burden."}
        kind = "score"
        rank_s = r["rank"]
    else:
        if indicator not in p.columns:
            raise HTTPException(404, f"unknown indicator {indicator}")
        meta = panel.indicator_meta(indicator)
        values = p[indicator]
        low = p.get(f"{indicator}__low")
        high = p.get(f"{indicator}__high")
        years = p.get(f"{indicator}__year")
    rows = []
    for iso in p.index:
        v = values.get(iso)
        rec = {"iso3": iso, "name": p.loc[iso, "name"], "value": v}
        if low is not None:
            rec["low"] = low.get(iso)
            rec["high"] = high.get(iso)
        if years is not None:
            rec["year"] = years.get(iso)
        if kind == "score":
            rec["rank"] = rank_s.get(iso)
        rows.append(rec)
    return ok({"indicator": indicator, "year": year, "kind": kind, "meta": meta,
               "breaks": _breaks(values, meta.get("unit", ""), kind),
               "domain": [float(values.min()), float(values.max())] if values.notna().any() else None,
               "available": int(values.notna().sum()), "total": int(len(values)), "values": rows})


@app.get("/api/country/{iso3}")
def country(iso3: str, year: int = Query(panel.YEAR_MAX, ge=panel.YEAR_MIN, le=panel.YEAR_MAX)):
    try:
        return ok(profile.profile(iso3.upper(), Config(year=year)))
    except KeyError:
        raise HTTPException(404, f"no country {iso3}")


@app.get("/api/vulnerability")
def get_vulnerability(year: int = Query(panel.YEAR_MAX, ge=panel.YEAR_MIN, le=panel.YEAR_MAX),
                      thresholds: str | None = None):
    th = json.loads(thresholds) if thresholds else None
    return ok(vulnerability.analysis(year, th))


# --------------------------------------------------------------------------- analysis
@app.post("/api/priorities")
def priorities(cfg: ConfigIn, explain_top: int = 20):
    c = cfg.to_config()
    r = engine.run_strategy(c)
    ranks = engine.all_strategy_ranks(c)
    pil, bounds = engine.pillars_for_year(c.year)
    p = panel.build_panel(c.year)
    n = int(r["rank"].notna().sum())
    rows = []
    for iso in r.sort_values(["rank"]).index:
        rr = r.loc[iso]
        rec = {"iso3": iso, "name": p.loc[iso, "name"], "rank": rr["rank"], "score": rr["score"],
               "score_low": rr["score_low"], "score_high": rr["score_high"], "complete": bool(rr["complete"]),
               "eligible": bool(rr["eligible"]), "reason": rr["reason"],
               "contributions": {pid: rr.get(f"contrib__{pid}") for pid in r.attrs["weights"]},
               "pillars": {pid: rr[pid] for pid in PILLAR_IDS},
               "coverage": {pid: rr[f"{pid}__coverage"] for pid in PILLAR_IDS},
               "ranks": {sid: ranks.loc[iso, sid] for sid in STRATEGIES},
               "people_without": p.loc[iso, "people_without"], "deficit_total": p.loc[iso, "deficit_total"],
               "who_region": p.loc[iso, "who_region"], "income_level": p.loc[iso, "income_level"]}
        if not np.isnan(rr["rank"]) and rr["rank"] <= explain_top:
            rec["explanation"] = explain(iso, p.loc[iso, "name"], c.strategy, r, ranks, pil, n)
        rows.append(rec)
    return ok({"strategy": c.strategy, "weights": r.attrs["weights"], "eligible": n, "year": c.year,
               "bounds": bounds, "rows": rows, "weights_note": ILLUSTRATIVE_WEIGHTS_NOTE})


@app.post("/api/explain/{iso3}")
def explain_country(iso3: str, cfg: ConfigIn):
    c = cfg.to_config()
    r = engine.run_strategy(c)
    if iso3 not in r.index:
        raise HTTPException(404, iso3)
    ranks = engine.all_strategy_ranks(c)
    pil, _ = engine.pillars_for_year(c.year)
    p = panel.build_panel(c.year)
    return ok(explain(iso3, p.loc[iso3, "name"], c.strategy, r, ranks, pil, int(r["rank"].notna().sum())))


@app.get("/api/feasibility-vs-equity")
def feasibility_vs_equity_route(year: int = Query(panel.YEAR_MAX, ge=panel.YEAR_MIN, le=panel.YEAR_MAX)):
    return ok(scenarios.feasibility_vs_equity(Config(year=year)))


@app.post("/api/compare-strategies")
def compare_strategies(cfg: ConfigIn, k: int = Query(15, ge=1, le=60)):
    return ok(scenarios.compare_strategies(cfg.to_config(), k))


@app.post("/api/sensitivity")
def get_sensitivity(cfg: ConfigIn, k: int = Query(15, ge=1, le=60), samples: int = Query(400, ge=50, le=2000)):
    c = cfg.to_config()
    return ok({"weights": sensitivity.weight_perturbation(c, k, samples),
               "data": sensitivity.data_uncertainty(c),
               "oat": sensitivity.one_at_a_time(c, top_k=k)})


@app.post("/api/allocate")
def allocate(s: ScenarioIn):
    return ok(scenarios.run_scenario(s.to_scenario()))


@app.post("/api/scenarios/compare")
def compare(body: CompareIn):
    return ok(scenarios.compare_scenarios([s.to_scenario() for s in body.scenarios]))
