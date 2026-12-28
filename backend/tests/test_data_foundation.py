"""Integration tests against the processed real datasets."""
import json

import geopandas as gpd
import pandas as pd

from airaware import catalog
from airaware.analytics import panel
from airaware.config import BOUNDARIES_PATH, MANIFEST_PATH


def test_no_aggregates_in_observations():
    o = panel.observations()
    for agg in ["WLD", "AFE", "SSF", "LMY", "HIC", "EAS"]:
        assert agg not in set(o.iso3)


def test_every_observation_joins_to_a_country_and_catalog():
    o, c = panel.observations(), panel.countries()
    assert set(o.iso3) <= set(c.iso3)
    assert set(o.indicator) <= set(catalog.INDICATORS)
    assert not o.duplicated(["iso3", "year", "indicator"]).any()
    assert o.value.notna().all()


def test_boundaries_keys_unique_and_major_countries_present():
    g = gpd.read_file(BOUNDARIES_PATH)
    keyed = g[g.iso3.notna()]
    assert keyed.iso3.is_unique
    for iso in ["IND", "NGA", "COD", "ETH", "CHN", "BRA", "FRA", "NOR", "KEN", "XKX"]:
        assert iso in set(keyed.iso3), iso


def test_intervals_bracket_values():
    o = panel.observations()
    d = o.dropna(subset=["low", "high"])
    assert (d.low <= d.value + 1e-6).all() and (d.value <= d.high + 1e-6).all()


def test_panel_never_uses_future_years():
    p = panel.build_panel(2015)
    for ind in ["population", "poverty_300", "uhc_index", "clean_share_total"]:
        assert (p[f"{ind}__year"].dropna() <= 2015).all()


def test_lookback_windows():
    p = panel.build_panel(2024)
    assert (p["poverty_300__year"].dropna() >= 2014).all()
    assert (p["clean_share_total__year"].dropna() == 2024).all()


def test_deficit_is_complement_with_inverted_interval():
    p = panel.build_panel(2024)
    d = p.dropna(subset=["clean_share_total", "clean_share_total__low"])
    assert ((d.deficit_total + d.clean_share_total) == 100).all()
    assert (d.deficit_total__low == 100 - d.clean_share_total__high).all()


def test_manifest_records_provenance():
    m = json.loads(MANIFEST_PATH.read_text())
    for meta in m["raw_files"].values():
        assert meta["url"].startswith("https://") and len(meta["sha256"]) == 64 and meta["retrieved_at"]
