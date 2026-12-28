"""Intelligence alerts: observations computed from the data, never hardcoded.

Each rule states its threshold; thresholds are illustrative and shown in the UI.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from airaware.analytics import panel as panel_mod

RULES = {
    "rising_numbers": "People without clean cooking rose over 10 years even though the deficit share fell "
                      "(population growth outpacing progress).",
    "urban_rural_gap": "Urban clean-cooking access exceeds rural access by ≥ 40 percentage points.",
    "stalled": "Deficit ≥ 50% and less than 10% of the deficit of 10 years earlier has been closed.",
    "data_gap": "Deficit ≥ 30% but no poverty survey within the 10-year look-back window.",
    "uncertain": "WHO's uncertainty interval for the clean-fuel share spans ≥ 30 percentage points.",
}


def _items(p: pd.DataFrame, mask: pd.Series, value_col: str, sort_desc: bool = True, extra: list[str] = ()) -> list:
    d = p[mask].sort_values(value_col, ascending=not sort_desc)
    out = []
    for iso, r in d.iterrows():
        item = {"iso3": iso, "name": r["name"], "value": None if pd.isna(r[value_col]) else float(r[value_col])}
        for c in extra:
            item[c] = None if pd.isna(r[c]) else (float(r[c]) if isinstance(r[c], (int, float, np.floating)) else r[c])
        out.append(item)
    return out


def compute(year: int) -> list[dict]:
    p = panel_mod.build_panel(year)
    prev = panel_mod.build_panel(year - 10) if year - 10 >= panel_mod.YEAR_MIN else None
    alerts = []
    if prev is not None:
        q = p[["name", "people_without", "deficit_total"]].copy()
        q["people_prev"] = prev["people_without"]
        q["deficit_prev"] = prev["deficit_total"]
        q["increase"] = q["people_without"] - q["people_prev"]
        m = (q["increase"] > 0) & (q["deficit_total"] < q["deficit_prev"]) & (q["people_without"] >= 1e6)
        items = _items(q, m, "increase", extra=["people_without", "people_prev", "deficit_total", "deficit_prev"])
        if items:
            total = float(q.loc[m, "increase"].sum())
            alerts.append({
                "id": "rising_numbers", "severity": "concern", "rule": RULES["rising_numbers"],
                "title": f"{len(items)} countries have more people without clean cooking than in {year - 10}",
                "body": (f"In these countries the share of people without clean cooking fell, yet the number grew by "
                         f"a combined {total / 1e6:.0f} million between {year - 10} and {year}: progress is not "
                         f"keeping pace with population growth. Largest increase: {items[0]['name']} "
                         f"(+{items[0]['value'] / 1e6:.1f} million)."),
                "countries": items[:12], "count": len(items), "evidence": "derived",
            })
    m = p["urban_rural_gap"] >= 40
    items = _items(p, m, "urban_rural_gap", extra=["clean_share_urban", "clean_share_rural"])
    if items:
        alerts.append({
            "id": "urban_rural_gap", "severity": "notice", "rule": RULES["urban_rural_gap"],
            "title": f"{len(items)} countries with an urban–rural gap of 40 points or more",
            "body": (f"Largest: {items[0]['name']}, where {items[0]['clean_share_urban']:.0f}% of urban but "
                     f"{items[0]['clean_share_rural']:.0f}% of rural residents rely on clean cooking (WHO modeled, {year})."),
            "countries": items[:12], "count": len(items), "evidence": "derived",
        })
    m = (p["deficit_total"] >= 50) & (p["gap_closed_10y"] < 10)
    items = _items(p, m, "deficit_total", extra=["gap_closed_10y", "people_without"])
    if items:
        alerts.append({
            "id": "stalled", "severity": "concern", "rule": RULES["stalled"],
            "title": f"Progress has stalled in {len(items)} high-deficit countries",
            "body": (f"These countries have a deficit of at least 50% and closed less than a tenth of their "
                     f"{year - 10} gap by {year}. Together they hold "
                     f"{p.loc[m, 'people_without'].sum() / 1e6:.0f} million people without clean cooking."),
            "countries": items[:12], "count": len(items), "evidence": "derived",
        })
    m = (p["deficit_total"] >= 30) & p["poverty_300"].isna()
    items = _items(p, m, "deficit_total", extra=["people_without"])
    if items:
        alerts.append({
            "id": "data_gap", "severity": "notice", "rule": RULES["data_gap"],
            "title": f"{len(items)} high-deficit countries lack a recent poverty survey",
            "body": ("Their vulnerability pillar is computed from health indicators only, so their equity "
                     "priority is less certain. These are candidates for better data collection, not lower priority."),
            "countries": items[:12], "count": len(items), "evidence": "derived",
        })
    width = p["clean_share_total__high"] - p["clean_share_total__low"]
    q = p.assign(width=width)
    m = q["width"] >= 30
    items = _items(q, m, "width", extra=["clean_share_total", "clean_share_total__low", "clean_share_total__high"])
    if items:
        alerts.append({
            "id": "uncertain", "severity": "notice", "rule": RULES["uncertain"],
            "title": f"WHO estimates are highly uncertain for {len(items)} countries",
            "body": (f"For example {items[0]['name']}: {items[0]['clean_share_total']:.0f}% clean, WHO uncertainty interval "
                     f"{items[0]['clean_share_total__low']:.0f}–{items[0]['clean_share_total__high']:.0f}%. "
                     "Recent household surveys would narrow these intervals."),
            "countries": items[:12], "count": len(items), "evidence": "derived",
        })
    return alerts
