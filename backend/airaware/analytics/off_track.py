"""Serve the pre-specified off-track analysis (backend/analysis/off_track) to the site.

The projections are computed once by analysis/off_track/run.py, following PRESPECIFICATION.md,
and committed. This module only reads them. It never recomputes them and never exposes a
per-country projected year: the units that survive the sensitivity checks are groups of
countries (the no-date set and the all-methods core), so groups are all the API returns.
Evidence class: derived.
"""
from __future__ import annotations

import json
from functools import lru_cache

import pandas as pd

from airaware.config import BACKEND_DIR, OBSERVATIONS_PATH

DIR = BACKEND_DIR / "analysis" / "off_track"
NO_DATE = "no projected date at current rate"
NO_PATH = {NO_DATE, "after 2100"}
METHODS = ("logistic", "linear", "log_deficit")


@lru_cache(maxsize=1)
def off_track() -> dict:
    s = json.loads((DIR / "results" / "summary.json").read_text())
    d = pd.read_csv(DIR / "results" / "projections.csv")
    p = d[~d.already_95]

    def no_path(col: str) -> pd.Series:
        return p[col].isin(NO_PATH)

    core = p[no_path("logistic_label") & no_path("linear_label") & no_path("log_deficit_label")]
    nd = p[p.logistic_label == NO_DATE]

    o = pd.read_parquet(OBSERVATIONS_PATH)
    ser = o[(o.indicator == "clean_share_total") & o.iso3.isin(nd.iso3)].sort_values("year")
    series = {iso: [{"year": int(r.year), "value": float(r.value), "low": float(r.low), "high": float(r.high)}
                    for r in g.itertuples()] for iso, g in ser.groupby("iso3")}

    h1, h2 = s["H1_no_path_this_century"], s["H2_off_track_2030"]
    return {
        "evidence": "derived",
        "series": s["series"],
        "threshold_pct": s["threshold_pct"],
        "countries_total": s["countries_total"],
        "already_95": s["already_95"],
        "countries_projected": s["countries_projected"],
        "people_without_projected": s["people_without_2024_all_projected"],
        "no_date": {
            "count": int(len(nd)),
            "people_without_2024": float(nd.people_without_2024.sum()),
            "countries": [{"iso3": r.iso3, "name": r.name, "direction": r.direction,
                           "clean_2000": r.clean_2000, "clean_2024": r.clean_2024,
                           "slope_pp_per_yr": r.linear_slope_pp_per_yr,
                           "people_without_2024": r.people_without_2024, "series": series.get(r.iso3, [])}
                          for r in nd.sort_values(["direction", "people_without_2024"], ascending=[False, False])
                                     .itertuples()],
        },
        "off_2030": {"primary": h2["primary_logistic"], "by_method": h2["by_method"], "spread": h2["spread"],
                     "people_without_2024_primary": h2["people_without_2024_primary"],
                     "bound_paths": [h2["logistic_upper_bound_path"], h2["logistic_lower_bound_path"]]},
        "century": {"primary": h1["primary_logistic"], "by_method": h1["by_method"], "spread": h1["spread"],
                    "people_without_2024_primary": h1["people_without_2024_primary"],
                    "core_all_methods": int(len(core)),
                    "core_people_without_2024": float(core.people_without_2024.sum()),
                    "core_countries": sorted(core.name.tolist()),
                    "core_detail": [{"iso3": r.iso3, "name": r.name, "people_without_2024": (None if r.people_without_2024 != r.people_without_2024 else float(r.people_without_2024))}
                                    for r in core.sort_values("people_without_2024", ascending=False, na_position="last").itertuples()],
                    "bound_paths": [h1["logistic_upper_bound_path"], h1["logistic_lower_bound_path"]],
                    "window_2015_2024": h1["logistic_2015_2024"],
                    "threshold_99": h1["logistic_99pct"],
                    "window_flips": int((no_path("logistic_label") != no_path("logistic_2015_label")).sum()),
                    "horizon_years": 2100 - 2024, "data_years": 2024 - 2000 + 1},
        "direction_counts": s["direction_counts_projected"],
        "methods": {
            "primary": "logistic (logit-linear, ceiling 100%), OLS on 2000-2024",
            "comparators": ["linear (percentage points per year)", "log-linear on the deficit"],
            "prespecified_in": "backend/analysis/off_track/PRESPECIFICATION.md",
        },
    }


def _group(year, label) -> str:
    if label == "already >=95%":
        return "already"
    if label == "no projected date at current rate":
        return "no_date"
    if label == "after 2100":
        return "after_2100"
    return "by_2030" if float(year) <= 2030 else "after_2030"


@lru_cache(maxsize=1)
def _status_table() -> dict:
    d = pd.read_csv(DIR / "results" / "projections.csv")
    out = {}
    for r in d.itertuples():
        g = _group(r.logistic_year, r.logistic_label)
        g15 = _group(r.logistic_2015_year, r.logistic_2015_label)
        out[r.iso3] = {"group": g, "window_sensitive": g != g15}
    return out


def country_status(iso3: str) -> dict | None:
    """Which off-track group a country falls in under the pre-specified method. Groups only, never a year."""
    return _status_table().get(iso3)
