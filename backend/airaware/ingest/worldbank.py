"""World Bank WDI API ingestion."""
from __future__ import annotations

import json

import pandas as pd

from airaware.catalog import WB_BASE, WB_INDICATORS
from airaware.ingest.http import fetch, raw_path, read_meta

WB_CODES = [code for _, code, *_ in WB_INDICATORS]


def download(refresh: bool = False) -> dict[str, dict]:
    metas = {}
    p = fetch(f"{WB_BASE}/country?format=json&per_page=400", raw_path("wb", "countries.json"), refresh=refresh)
    metas["countries"] = read_meta(p)
    for code in WB_CODES:
        # 300 economies x 36 years fits in one page of 20000.
        url = f"{WB_BASE}/country/all/indicator/{code}?format=json&per_page=20000&date=1990:2025"
        p = fetch(url, raw_path("wb", f"{code}.json"), refresh=refresh)
        meta_doc = json.loads(p.read_text())[0]
        if meta_doc.get("pages", 1) != 1:
            raise RuntimeError(f"{code}: expected a single page, got {meta_doc.get('pages')}")
        m = read_meta(p)
        m["publisher_lastupdated"] = meta_doc.get("lastupdated")
        metas[code] = m
    return metas


def load_countries() -> pd.DataFrame:
    rows = json.loads(raw_path("wb", "countries.json").read_text())[1]
    out = []
    for r in rows:
        if r["region"]["id"] == "NA":  # aggregates (regions, income groups)
            continue
        out.append({
            "iso3": r["id"], "wb_name": r["name"].strip(),
            "wb_region": r["region"]["value"].strip(), "income_level": r["incomeLevel"]["value"].strip(),
            "income_code": r["incomeLevel"]["id"],
            "capital_lon": float(r["longitude"]) if r["longitude"] else None,
            "capital_lat": float(r["latitude"]) if r["latitude"] else None,
        })
    return pd.DataFrame(out)


def load(code: str) -> pd.DataFrame:
    rows = json.loads(raw_path("wb", f"{code}.json").read_text())[1] or []
    df = pd.DataFrame([{
        "iso3": r["countryiso3code"], "year": int(r["date"]), "value": r["value"],
    } for r in rows if r["value"] is not None and r["countryiso3code"]])
    return df
