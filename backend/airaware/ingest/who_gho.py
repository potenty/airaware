"""WHO Global Health Observatory (OData API) ingestion."""
from __future__ import annotations

import json

import pandas as pd

from airaware.catalog import GHO_BASE
from airaware.ingest.http import fetch, raw_path, read_meta

GHO_CODES = [
    "PHE_HHAIR_PROP_POP_CLEAN_FUELS",
    "PHE_HHAIR_PROP_POP_POLLUTING_FUELS",
    "PHE_HHAIR_POP_POLLUTING_FUELS",
    "PHE_HHAIR_POP_CLEAN_FUELS",
    "PHE_HHAIR_PROP_POP_CATEGORY_FUELS",
    "AIR_52",
    "UHC_INDEX_REPORTED",
]


def download(refresh: bool = False) -> dict[str, dict]:
    metas = {}
    for code in GHO_CODES:
        p = fetch(f"{GHO_BASE}/{code}", raw_path("who_gho", f"{code}.json"), refresh=refresh)
        metas[code] = read_meta(p)
    return metas


def load(code: str) -> pd.DataFrame:
    """Return the raw GHO rows for `code` as a DataFrame (all spatial levels)."""
    rows = json.loads(raw_path("who_gho", f"{code}.json").read_text())["value"]
    df = pd.DataFrame(rows)
    keep = ["IndicatorCode", "SpatialDimType", "SpatialDim", "TimeDim", "Dim1", "Dim2",
            "NumericValue", "Low", "High", "Date"]
    return df[[c for c in keep if c in df.columns]]
