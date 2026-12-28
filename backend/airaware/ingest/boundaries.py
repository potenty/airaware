"""Natural Earth boundaries ingestion."""
from __future__ import annotations

from airaware.catalog import SOURCES
from airaware.ingest.http import fetch, raw_path, read_meta


def download(refresh: bool = False) -> dict[str, dict]:
    p = fetch(SOURCES["naturalearth"].api, raw_path("naturalearth", "ne_50m_admin_0_countries.geojson"),
              refresh=refresh)
    return {"ne_50m_admin_0_countries": read_meta(p)}


def path():
    return raw_path("naturalearth", "ne_50m_admin_0_countries.geojson")
