"""Data vintage of the canonical WHO clean-fuel series: latest year, WHO's publication date, lag.

Computed by the pipeline from the raw GHO download (its per-record `Date` field is WHO's
publication timestamp) and stored in processed/vintage.json, so the figure shown next to headline
numbers is derived from the data, not typed in, and the API needs no raw files at runtime.
"""
from __future__ import annotations

import json
from datetime import date
from functools import lru_cache

from airaware.config import PROCESSED_DIR

VINTAGE_PATH = PROCESSED_DIR / "vintage.json"

CODE = "PHE_HHAIR_PROP_POP_CLEAN_FUELS"


@lru_cache(maxsize=1)
def clean_fuel_vintage() -> dict:
    """The stored vintage written by the pipeline (processed/vintage.json)."""
    return json.loads(VINTAGE_PATH.read_text())


def compute() -> dict:
    """Pipeline only: derive the vintage from the raw GHO download."""
    from airaware.ingest import who_gho
    from airaware.ingest.http import raw_path

    df = who_gho.load(CODE)
    latest = int(df["TimeDim"].max())
    pub = sorted(set(str(d)[:10] for d in df["Date"].dropna()))
    published = pub[-1] if pub else None
    meta_p = raw_path("who_gho", f"{CODE}.json.meta.json")
    retrieved = json.loads(meta_p.read_text()).get("retrieved_at") if meta_p.exists() else None
    lag_months = None
    if published:
        p = date.fromisoformat(published)
        lag_months = (p.year - latest - 1) * 12 + p.month  # from the end of the latest estimate year
    return {
        "indicator": CODE, "latest_year": latest, "first_year": int(df["TimeDim"].min()),
        "who_published": published, "who_publication_dates": pub, "retrieved_at": retrieved,
        "lag_months_after_year_end": lag_months,
        "lag_years": (int(published[:4]) - latest) if published else None,
        "note": ("Global household energy estimates lag by roughly two years, because WHO models them from "
                 "national household surveys and censuses."),
        "evidence": "observed",
    }


def write() -> dict:
    v = compute()
    VINTAGE_PATH.write_text(json.dumps(v, indent=2))
    return v
