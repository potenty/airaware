"""Data-quality reporting: coverage, recency and missingness per indicator and country."""
from __future__ import annotations

import json

import pandas as pd

from airaware import catalog
from airaware.config import QUALITY_PATH


def build_report(obs: pd.DataFrame, countries: pd.DataFrame) -> dict:
    n_geo = len(countries)
    per_ind = []
    for iid, ind in catalog.INDICATORS.items():
        d = obs[obs.indicator == iid]
        if d.empty:
            per_ind.append({"indicator": iid, "countries": 0, "coverage_pct": 0.0, "first_year": None,
                            "last_year": None, "median_latest_year": None, "has_interval": False})
            continue
        latest = d.groupby("iso3").year.max()
        per_ind.append({
            "indicator": iid,
            "countries": int(d.iso3.nunique()),
            "coverage_pct": round(100 * d.iso3.nunique() / n_geo, 1),
            "first_year": int(d.year.min()), "last_year": int(d.year.max()),
            "median_latest_year": int(latest.median()),
            "share_with_interval": round(float(d.low.notna().mean()) * 100, 1),
            "observations": int(len(d)),
        })
    return {"geographies": n_geo, "indicators": per_ind}


def write(report: dict) -> None:
    QUALITY_PATH.write_text(json.dumps(report, indent=2))
