"""Country-year analytical panel.

`build_panel(year)` returns one row per country with, for each indicator:
  <id>          value used
  <id>__year    the observation year actually used (may precede `year`)
  <id>__low / <id>__high   published uncertainty bounds where they exist

Look-back rules (documented in the methodology page):
  * WHO household-energy series are annual model outputs: exact year only, except the
    fuel-type breakdown (a vintage ending 2023), which may use the previous year.
  * Annual WB/UN estimates: up to 2 years back.
  * UHC index: up to 3 years back.
  * Poverty headcount (survey years only): up to 10 years back.
  * HAP attributable death rate is published for a single reference year and is
    used for context only; it is attached with its own year, never shifted.
A value is never taken from a year *after* the selected year, except the
context-only HAP burden, which is flagged.

Derived indicators (evidence class "derived") are computed here and listed in
DERIVED so the UI can show their definitions.
"""
from __future__ import annotations

from dataclasses import dataclass, asdict
from functools import lru_cache

import numpy as np
import pandas as pd

from airaware import catalog
from airaware.config import COUNTRIES_PATH, OBSERVATIONS_PATH, PROCESSED_DIR

LOOKBACK = {
    # fuel-type vintage ends a year before the clean-fuel series; descriptive use only
    **{f"fuel_{f}_{a}": 1 for f, _, _ in catalog.FUELS for a in ("total", "urban", "rural")},
    "poverty_300": 10,
    "uhc_index": 3,
    "hap_death_rate": None,  # special: nearest, context only
}
DEFAULT_LOOKBACK_WB = 2
WHO_HHE_PREFIXES = ("clean_share_", "polluting_share_", "fuel_", "polluting_pop", "clean_pop")

YEAR_MIN, YEAR_MAX = 2000, 2024  # span of the canonical clean-fuel series


@dataclass(frozen=True)
class Derived:
    id: str
    label: str
    short: str
    unit: str
    category: str
    higher_is: str
    formula: str
    description: str
    has_interval: bool = False
    evidence: str = "derived"

    def to_dict(self) -> dict:
        return asdict(self)


DERIVED: dict[str, Derived] = {d.id: d for d in [
    Derived("deficit_total", "Clean-cooking deficit (total)", "Clean-cooking deficit", "% of population",
            "exposure", "worse", "100 − clean_share_total",
            "Share of people without primary reliance on clean cooking. AirAware's headline exposure "
            "proxy. Interval: 100 minus the WHO bounds of the clean-fuel share.", True),
    Derived("deficit_urban", "Clean-cooking deficit (urban)", "Urban deficit", "% of urban population",
            "exposure", "worse", "100 − clean_share_urban", "As above, urban population.", True),
    Derived("deficit_rural", "Clean-cooking deficit (rural)", "Rural deficit", "% of rural population",
            "exposure", "worse", "100 − clean_share_rural", "As above, rural population.", True),
    Derived("people_without", "People without clean cooking", "People without clean cooking", "people",
            "population", "worse", "deficit_total / 100 × population",
            "Population multiplied by the deficit share. This is the number of people an intervention could "
            "in principle reach — not a count of people harmed.", True),
    Derived("rural_people_without", "Rural people without clean cooking", "Rural people without clean cooking",
            "people", "population", "worse", "deficit_rural / 100 × population × rural_pct / 100",
            "Rural population multiplied by the rural deficit share.", True),
    Derived("urban_rural_gap", "Urban–rural clean-cooking gap", "Urban–rural gap", "percentage points",
            "access", "worse", "clean_share_urban − clean_share_rural",
            "How far rural access lags urban access within the same country."),
    Derived("gap_closed_10y", "Share of the deficit closed in 10 years", "Pace of progress",
            "% of deficit 10 years earlier", "access", "better",
            "(clean_share_total[y] − clean_share_total[y−10]) / (100 − clean_share_total[y−10]) × 100",
            "How much of the clean-cooking gap that existed ten years earlier has since been closed, on WHO's "
            "modeled series. Low or negative values signal that existing efforts are not reaching people. "
            "Undefined when the earlier deficit was below 5%."),
    Derived("log_gdp_pc", "GDP per capita, PPP (log10)", "log GDP per capita", "log10 int. $",
            "socioeconomic", "better", "log10(gdp_pc_ppp)", "Log scale used for normalisation."),
]}

INTERVENTION_COVERAGE_STATUS = {
    "id": "intervention_coverage",
    "label": "Existing clean-cooking intervention coverage",
    "available": False,
    "reason": (
        "No openly licensed, globally comparable dataset of programme coverage (stove distributions, LPG "
        "subsidies, e-cooking programmes) exists at country level. AirAware does not substitute a proxy "
        "under this name. The 'pace of progress' indicator measures change in outcomes, not programme reach."
    ),
}


@lru_cache(maxsize=1)
def observations() -> pd.DataFrame:
    return pd.read_parquet(OBSERVATIONS_PATH)


@lru_cache(maxsize=1)
def countries() -> pd.DataFrame:
    return pd.read_parquet(COUNTRIES_PATH)


@lru_cache(maxsize=1)
def aggregates() -> pd.DataFrame:
    return pd.read_parquet(PROCESSED_DIR / "aggregates.parquet")


def _lookback(ind: str) -> int | None:
    if ind in LOOKBACK:
        return LOOKBACK[ind]
    if ind.startswith(WHO_HHE_PREFIXES):
        return 0
    return DEFAULT_LOOKBACK_WB


def _select(obs: pd.DataFrame, ind: str, year: int) -> pd.DataFrame:
    d = obs[obs.indicator == ind]
    lb = _lookback(ind)
    if lb is None:  # context-only: nearest year
        d = d.assign(dist=(d.year - year).abs()).sort_values(["iso3", "dist", "year"])
        d = d.groupby("iso3", as_index=False).first()
    else:
        d = d[(d.year <= year) & (d.year >= year - lb)].sort_values(["iso3", "year"])
        d = d.groupby("iso3", as_index=False).last()
    return d.set_index("iso3")[["value", "low", "high", "year"]]


@lru_cache(maxsize=32)
def build_panel(year: int) -> pd.DataFrame:
    obs = observations()
    base = countries().set_index("iso3")[["name", "wb_region", "who_region", "who_region_code",
                                           "income_level", "income_code", "has_boundary", "lon", "lat"]].copy()
    cols: dict[str, pd.Series] = {}
    for ind in catalog.INDICATORS:
        s = _select(obs, ind, year)
        cols[ind] = s["value"]
        cols[f"{ind}__year"] = s["year"]
        if catalog.INDICATORS[ind].has_interval:
            cols[f"{ind}__low"] = s["low"]
            cols[f"{ind}__high"] = s["high"]
    p = base.join(pd.DataFrame(cols), how="left")

    # ---- derived indicators --------------------------------------------------
    for area in ("total", "urban", "rural"):
        c = f"clean_share_{area}"
        p[f"deficit_{area}"] = 100 - p[c]
        p[f"deficit_{area}__low"] = 100 - p[f"{c}__high"]
        p[f"deficit_{area}__high"] = 100 - p[f"{c}__low"]
        p[f"deficit_{area}__year"] = p[f"{c}__year"]
    p["people_without"] = p["deficit_total"] / 100 * p["population"]
    p["people_without__low"] = p["deficit_total__low"] / 100 * p["population"]
    p["people_without__high"] = p["deficit_total__high"] / 100 * p["population"]
    p["people_without__year"] = p["deficit_total__year"]
    rural_pop = p["population"] * p["rural_pct"] / 100
    p["rural_people_without"] = p["deficit_rural"] / 100 * rural_pop
    p["rural_people_without__low"] = p["deficit_rural__low"] / 100 * rural_pop
    p["rural_people_without__high"] = p["deficit_rural__high"] / 100 * rural_pop
    p["rural_people_without__year"] = p["deficit_rural__year"]
    p["urban_rural_gap"] = p["clean_share_urban"] - p["clean_share_rural"]
    p["urban_rural_gap__year"] = p["clean_share_total__year"]

    earlier = _select(obs, "clean_share_total", year - 10)["value"]
    earlier = earlier.reindex(p.index)
    earlier_deficit = 100 - earlier
    closed = (p["clean_share_total"] - earlier) / earlier_deficit * 100
    p["gap_closed_10y"] = closed.where(earlier_deficit >= 5)
    p["gap_closed_10y__year"] = p["clean_share_total__year"].where(p["gap_closed_10y"].notna())
    p["log_gdp_pc"] = np.log10(p["gdp_pc_ppp"])
    p["log_gdp_pc__year"] = p["gdp_pc_ppp__year"]
    p.attrs["year"] = year
    return p


def indicator_meta(ind: str) -> dict:
    if ind in catalog.INDICATORS:
        d = catalog.INDICATORS[ind].to_dict()
        d["source"] = catalog.SOURCES[d["source_id"]].publisher
        return d
    if ind in DERIVED:
        d = DERIVED[ind].to_dict()
        d["source_id"] = "airaware"
        d["source"] = "AirAware (derived)"
        return d
    raise KeyError(ind)


def all_indicator_ids() -> list[str]:
    return list(catalog.INDICATORS) + list(DERIVED)


def series(iso3: str, indicators: list[str]) -> pd.DataFrame:
    obs = observations()
    return obs[(obs.iso3 == iso3) & (obs.indicator.isin(indicators))].sort_values(["indicator", "year"])
