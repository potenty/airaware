"""Global overview: headline indicators, exposure scale and global patterns."""
from __future__ import annotations

from functools import lru_cache

import numpy as np
import pandas as pd

from airaware import catalog
from airaware.analytics import alerts as alerts_mod
from airaware.analytics import panel as panel_mod
from airaware.analytics.engine import Config
from airaware.analytics.scenarios import overlooked

WHO_REGION_NAMES = {"AFR": "Africa", "AMR": "Americas", "EMR": "Eastern Mediterranean", "EUR": "Europe",
                    "SEAR": "South-East Asia", "WPR": "Western Pacific", "GLOBAL": "Global"}


def _f(x):
    return None if x is None or pd.isna(x) else float(x)


def agg_value(geo: str, indicator: str, year: int) -> dict | None:
    a = panel_mod.aggregates()
    r = a[(a.geo == geo) & (a.indicator == indicator) & (a.year == year)]
    if r.empty:
        return None
    r = r.iloc[0]
    return {"value": _f(r.value), "low": _f(r.low), "high": _f(r.high), "year": int(r.year),
            "evidence": "modeled", "source": "WHO (published aggregate)"}


def agg_series(geo: str, indicator: str) -> list[dict]:
    a = panel_mod.aggregates()
    r = a[(a.geo == geo) & (a.indicator == indicator)].sort_values("year")
    return [{"year": int(x.year), "value": _f(x.value), "low": _f(x.low), "high": _f(x.high)} for x in r.itertuples()]


@lru_cache(maxsize=32)
def overview(year: int) -> dict:
    p = panel_mod.build_panel(year)
    has = p["deficit_total"].notna()
    pw = p.loc[has & p["population"].notna()]
    people_without = float(pw["people_without"].sum())
    pop_cov = float(pw["population"].sum())
    pop_all = float(p["population"].sum())
    eligible = p["deficit_total"] >= 10
    fuel_year = min(year, 2023)
    fuel_mix = []
    for code, label, clean in catalog.FUELS:
        v = agg_value("GLOBAL", f"fuel_{code}_total", fuel_year)
        fuel_mix.append({"fuel": code, "label": label, "clean": clean, **(v or {"value": None})})
    over = overlooked(Config(year=year), 15)
    kpis = {
        "countries_with_estimate": int(has.sum()),
        "geographies_total": int(len(p)),
        "people_without": people_without,
        "people_without_countries": int(len(pw)),
        "population_covered": pop_cov,
        "population_total": pop_all,
        "global_clean_share": agg_value("GLOBAL", "clean_share_total", year),
        "global_clean_share_urban": agg_value("GLOBAL", "clean_share_urban", year),
        "global_clean_share_rural": agg_value("GLOBAL", "clean_share_rural", year),
        "eligible_countries": int(eligible.sum()),
        "eligible_missing_poverty": int((eligible & p["poverty_300"].isna()).sum()),
        "overlooked_count": len(over),
        "top10_share": None,
    }
    top = pw.sort_values("people_without", ascending=False)
    kpis["top10_share"] = float(top["people_without"].head(10).sum() / people_without) if people_without else None
    concentration = [{"iso3": i, "name": r["name"], "people_without": float(r["people_without"]),
                      "low": _f(r["people_without__low"]), "high": _f(r["people_without__high"]),
                      "deficit_total": float(r["deficit_total"])}
                     for i, r in top.head(12).iterrows()]
    regions = [{"code": c, "name": WHO_REGION_NAMES[c], "series": agg_series(c, "clean_share_total")}
               for c in ["AFR", "AMR", "EMR", "EUR", "SEAR", "WPR", "GLOBAL"]]
    ur = [{"iso3": i, "name": r["name"], "urban": float(r["clean_share_urban"]), "rural": float(r["clean_share_rural"]),
           "who_region": r["who_region"], "people_without": _f(r["people_without"])}
          for i, r in p.dropna(subset=["clean_share_urban", "clean_share_rural"]).iterrows()]
    pov = [{"iso3": i, "name": r["name"], "poverty": float(r["poverty_300"]), "poverty_year": int(r["poverty_300__year"]),
            "clean": float(r["clean_share_total"]), "who_region": r["who_region"],
            "people_without": _f(r["people_without"])}
           for i, r in p.dropna(subset=["poverty_300", "clean_share_total"]).iterrows()]
    return {
        "year": year, "kpis": kpis, "fuel_mix": {"year": fuel_year, "fuels": fuel_mix,
                                                  "note": catalog.VINTAGE_NOTE},
        "time_series": people_without_series(), "concentration": concentration,
        "regions": regions, "urban_rural": ur, "poverty_clean": pov,
        "poverty_note": "Most recent poverty survey within 10 years of the selected year; survey years differ.",
        "alerts": alerts_mod.compute(year), "overlooked": over,
        "dots": dot_population(min(year, 2023)),
    }


@lru_cache(maxsize=4)
def dot_population(year: int = 2023) -> dict:
    """World population split by primary cooking fuel, built bottom-up from countries.

    * The clean / polluting split uses the canonical series (deficit × UN population).
    * Within each group, fuel types are the people-weighted mix of countries that publish a
      fuel-type breakdown (older WHO vintage). People in countries without a breakdown are
      kept as 'type not reported' rather than assigned a mix.
    * People in countries without any WHO estimate are shown separately.
    WHO's global fuel-type aggregate is NOT used: it does not reconcile with the global
    clean-fuel aggregate (it appears to cover modeled countries only).
    """
    p = panel_mod.build_panel(year)
    pop = p["population"].fillna(0)
    total = float(pop.sum())
    has = p["deficit_total"].notna() & p["population"].notna()
    pol_people = (p["deficit_total"] / 100 * pop).where(has, 0)
    clean_people = (p["clean_share_total"] / 100 * pop).where(has, 0)
    pf = [c for c, _, clean in catalog.FUELS if not clean]
    cf = [c for c, _, clean in catalog.FUELS if clean]
    cats = []
    for group, fuels, people in (("polluting", pf, pol_people), ("clean", cf, clean_people)):
        cols = [f"fuel_{f}_total" for f in fuels]
        sub = p[cols]
        breakdown = sub.notna().all(axis=1) & (sub.sum(axis=1) > 0) & has
        mix = sub[breakdown].div(sub[breakdown].sum(axis=1), axis=0)
        for f, col in zip(fuels, cols):
            cats.append({"fuel": f, "clean": group == "clean",
                         "people": float((mix[col] * people[breakdown]).sum())})
        cats.append({"fuel": f"{group}_unspecified", "clean": group == "clean",
                     "people": float(people[~breakdown].sum())})
    cats.append({"fuel": "no_estimate", "clean": None, "people": float(pop[~has].sum())})
    labels = {c: l for c, l, _ in catalog.FUELS}
    labels.update({"polluting_unspecified": "polluting, type not reported",
                   "clean_unspecified": "clean, type not reported", "no_estimate": "no WHO estimate"})
    for c in cats:
        c["label"] = labels[c["fuel"]]
        c["share"] = c["people"] / total if total else None
    return {"year": year, "population": total, "categories": cats,
            "polluting_people": float(pol_people.sum()), "clean_people": float(clean_people.sum()),
            "evidence": "derived",
            "note": "Clean/polluting split: WHO clean-fuel series × UN population. Fuel types within each group: "
                    "people-weighted mix from WHO's fuel-type estimates (a separate model vintage) for countries "
                    "that publish them."}


@lru_cache(maxsize=1)
def people_without_series() -> dict:
    """Sum of people without clean cooking per year, over a constant set of countries.

    Only countries with both a clean-fuel estimate and a population estimate in every year are summed,
    so the trend is not distorted by countries entering or leaving the data.
    """
    years = list(range(panel_mod.YEAR_MIN, panel_mod.YEAR_MAX + 1))
    frames = {y: panel_mod.build_panel(y)[["people_without", "deficit_total"]] for y in years}
    ok = None
    for y, f in frames.items():
        s = set(f.index[f["people_without"].notna()])
        ok = s if ok is None else ok & s
    ok = sorted(ok)
    out = [{"year": y, "people_without": float(frames[y].loc[ok, "people_without"].sum())} for y in years]
    return {"countries": len(ok), "series": out, "evidence": "derived",
            "note": "Sum of country estimates (WHO deficit × UN population) over a constant set of countries. "
                    "Country intervals cannot be summed into a global interval, so none is shown."}
