"""Build the processed AirAware data foundation from cached raw files.

    python -m airaware.pipeline.build [--refresh]

Outputs (data/processed/):
  observations.parquet  long table: iso3, year, indicator, value, low, high
  aggregates.parquet    WHO-published regional / global aggregates (same schema, geo code)
  countries.parquet     country reference table (names, regions, income group)
  boundaries.geojson    simplified Natural Earth polygons keyed by iso3
  neighbors.json        land-border neighbours (computed from unsimplified polygons)
  manifest.json         provenance: every raw file, its URL, retrieval time, hash
  quality.json          data-quality report (see pipeline/quality.py)
  vintage.json          WHO publication date and lag of the clean-fuel series (analytics/vintage.py)

Rules enforced here:
  * no value is invented: rows without a numeric value are dropped, never zero-filled
  * source units are preserved (indicator units are documented in catalog.py)
  * every transformation is listed in the manifest
"""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone

import geopandas as gpd
import pandas as pd

from airaware import catalog
from airaware.analytics import vintage
from airaware.config import (BOUNDARIES_PATH, COUNTRIES_PATH, MANIFEST_PATH, NEIGHBORS_PATH,
                             OBSERVATIONS_PATH, PROCESSED_DIR)
from airaware.ingest import boundaries, who_gho, worldbank
from airaware.pipeline import quality

AREA = {"RESIDENCEAREATYPE_TOTL": "total", "RESIDENCEAREATYPE_URB": "urban", "RESIDENCEAREATYPE_RUR": "rural"}
FUEL = {f"HOUSEHOLDCOOKINGFUEL_FUEL_{c.upper()}": c for c, _, _ in catalog.FUELS}

# Natural Earth units whose ISO_A3_EH is -99 or that map to a different statistical code.
NE_CODE_OVERRIDES = {"KOS": "XKX"}  # WB uses XKX for Kosovo
NE_UNMATCHED = {"SOL": "Somaliland", "CYN": "N. Cyprus", "KAS": "Siachen Glacier"}

DISPLAY_NAME_OVERRIDES = {
    "COD": "DR Congo", "COG": "Republic of the Congo", "TZA": "Tanzania", "LAO": "Laos",
    "PRK": "North Korea", "KOR": "South Korea", "IRN": "Iran", "SYR": "Syria", "VEN": "Venezuela",
    "BOL": "Bolivia", "RUS": "Russia", "VNM": "Viet Nam", "EGY": "Egypt", "YEM": "Yemen",
    "GMB": "The Gambia", "CIV": "Côte d'Ivoire", "FSM": "Micronesia", "KGZ": "Kyrgyzstan",
    "SVK": "Slovakia", "TUR": "Türkiye", "CZE": "Czechia", "MDA": "Moldova", "PSE": "Palestine",
    "BHS": "The Bahamas", "STP": "São Tomé and Príncipe", "LCA": "St Lucia", "VCT": "St Vincent & Grenadines",
    "KNA": "St Kitts & Nevis", "HKG": "Hong Kong SAR", "MAC": "Macao SAR",
}


def _gho_country(code: str) -> pd.DataFrame:
    df = who_gho.load(code)
    return df[df.SpatialDimType == "COUNTRY"].dropna(subset=["NumericValue"])


def _gho_rows(df: pd.DataFrame, indicator: str, geo_col: str = "SpatialDim") -> pd.DataFrame:
    return pd.DataFrame({
        "iso3": df[geo_col].values,
        "year": df["TimeDim"].astype(int).values,
        "indicator": indicator,
        "value": df["NumericValue"].astype(float).values,
        "low": pd.to_numeric(df["Low"], errors="coerce").values,
        "high": pd.to_numeric(df["High"], errors="coerce").values,
    })


def build_who(level: str = "COUNTRY") -> pd.DataFrame:
    frames = []

    def sel(code: str) -> pd.DataFrame:
        df = who_gho.load(code)
        return df[df.SpatialDimType.isin([level] if level == "COUNTRY" else ["REGION", "GLOBAL"])].dropna(
            subset=["NumericValue"])

    for code, prefix in [("PHE_HHAIR_PROP_POP_CLEAN_FUELS", "clean_share"),
                         ("PHE_HHAIR_PROP_POP_POLLUTING_FUELS", "polluting_share")]:
        df = sel(code)
        for dim, area in AREA.items():
            frames.append(_gho_rows(df[df.Dim1 == dim], f"{prefix}_{area}"))
    for code, ind in [("PHE_HHAIR_POP_POLLUTING_FUELS", "polluting_pop"),
                      ("PHE_HHAIR_POP_CLEAN_FUELS", "clean_pop")]:
        df = sel(code)
        frames.append(_gho_rows(df[df.Dim1 == "RESIDENCEAREATYPE_TOTL"], ind))
    df = sel("PHE_HHAIR_PROP_POP_CATEGORY_FUELS")
    for fdim, fuel in FUEL.items():
        for adim, area in AREA.items():
            frames.append(_gho_rows(df[(df.Dim1 == adim) & (df.Dim2 == fdim)], f"fuel_{fuel}_{area}"))
    df = sel("AIR_52")
    frames.append(_gho_rows(df[(df.Dim1 == "SEX_BTSX") & (df.Dim2 == "GHECAUSE_GHE000000")], "hap_death_rate"))
    df = sel("UHC_INDEX_REPORTED")
    frames.append(_gho_rows(df, "uhc_index"))
    out = pd.concat(frames, ignore_index=True)
    return out


def build_wb(valid_iso3: set[str]) -> pd.DataFrame:
    frames = []
    for iid, code, *_ in catalog.WB_INDICATORS:
        df = worldbank.load(code)
        df = df[df.iso3.isin(valid_iso3)]
        frames.append(pd.DataFrame({"iso3": df.iso3, "year": df.year, "indicator": iid,
                                    "value": df.value.astype(float), "low": float("nan"),
                                    "high": float("nan")}))
    return pd.concat(frames, ignore_index=True)


def build_boundaries() -> tuple[gpd.GeoDataFrame, dict[str, list[str]], list[dict]]:
    gdf = gpd.read_file(boundaries.path())
    notes = []

    def code(row) -> str | None:
        a3 = row["ADM0_A3"]
        if a3 in NE_UNMATCHED:
            return None
        if a3 in NE_CODE_OVERRIDES:
            return NE_CODE_OVERRIDES[a3]
        eh = row["ISO_A3_EH"]
        return eh if eh != "-99" else a3

    gdf["iso3"] = gdf.apply(code, axis=1)
    # Antarctica has no resident population and no statistical unit; dropping it avoids a
    # misleading "no data" polygon covering the bottom of the map.
    gdf = gdf[gdf["ADM0_A3"] != "ATA"]
    notes.append({"unit": "Antarctica", "rule": "removed: no resident population"})
    gdf["ne_name"] = gdf["NAME"]
    for a3, name in NE_UNMATCHED.items():
        notes.append({"unit": name, "rule": "no separate statistical unit in WHO/WB data; shown as not reported"})
    gdf = gdf[["iso3", "ne_name", "ADM0_A3", "NAME_LONG", "geometry"]]
    # merge multi-part units sharing an ISO code (e.g. Australian dependencies) into one feature
    keyed = gdf[gdf.iso3.notna()].dissolve(by="iso3", as_index=False, aggfunc="first")
    unkeyed = gdf[gdf.iso3.isna()]

    # neighbours from full-resolution geometry (small buffer tolerates generalisation gaps)
    sindex = keyed.sindex
    neighbors: dict[str, list[str]] = {}
    buffered = keyed.geometry.buffer(0.05)
    for i, geom in enumerate(buffered):
        cands = sindex.query(geom, predicate="intersects")
        neighbors[keyed.iso3.iloc[i]] = sorted(keyed.iso3.iloc[j] for j in cands if j != i)

    allg = pd.concat([keyed, unkeyed], ignore_index=True)
    allg = gpd.GeoDataFrame(allg, geometry="geometry", crs=gdf.crs)
    allg["geometry"] = allg.geometry.simplify(0.03, preserve_topology=True)
    return allg, neighbors, notes


def build_countries(who: pd.DataFrame, gdf: gpd.GeoDataFrame) -> pd.DataFrame:
    wb = worldbank.load_countries()
    raw = json.loads((boundaries.path().parent.parent / "who_gho" / "PHE_HHAIR_PROP_POP_CLEAN_FUELS.json").read_text())
    regions = {r["SpatialDim"]: (r.get("ParentLocationCode"), r.get("ParentLocation"))
               for r in raw["value"] if r["SpatialDimType"] == "COUNTRY"}
    iso_all = sorted(set(wb.iso3) | set(who.iso3.unique()))
    ne = gdf.dropna(subset=["iso3"]).set_index("iso3")
    rows = []
    wbi = wb.set_index("iso3")
    for iso in iso_all:
        w = wbi.loc[iso] if iso in wbi.index else None
        name = DISPLAY_NAME_OVERRIDES.get(iso)
        if name is None and iso in ne.index and isinstance(ne.loc[iso, "NAME_LONG"], str):
            name = ne.loc[iso, "NAME_LONG"]
        if name is None and w is not None:
            name = w["wb_name"]
        if name is None:
            name = iso
        rc, rn = regions.get(iso, (None, None))
        centroid = ne.loc[iso, "geometry"].representative_point() if iso in ne.index else None
        rows.append({
            "iso3": iso, "name": name,
            "wb_region": None if w is None else w["wb_region"],
            "income_level": None if w is None else w["income_level"],
            "income_code": None if w is None else w["income_code"],
            "who_region_code": rc, "who_region": rn,
            "has_boundary": iso in ne.index,
            "lon": None if centroid is None else round(centroid.x, 3),
            "lat": None if centroid is None else round(centroid.y, 3),
            "in_who_hhe": iso in set(who[who.indicator == "clean_share_total"].iso3),
        })
    return pd.DataFrame(rows)


def main(refresh: bool = False) -> None:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    metas = {}
    metas.update({f"who_gho/{k}": v for k, v in who_gho.download(refresh).items()})
    metas.update({f"wb/{k}": v for k, v in worldbank.download(refresh).items()})
    metas.update({f"naturalearth/{k}": v for k, v in boundaries.download(refresh).items()})

    who = build_who("COUNTRY")
    agg = build_who("AGG")
    gdf, neighbors, boundary_notes = build_boundaries()
    countries = build_countries(who, gdf)
    wb = build_wb(set(countries.iso3))
    obs = pd.concat([who, wb], ignore_index=True)
    obs = obs[obs.iso3.isin(set(countries.iso3))]
    dup = obs.duplicated(subset=["iso3", "year", "indicator"]).sum()
    if dup:
        raise RuntimeError(f"{dup} duplicate (iso3, year, indicator) rows — harmonisation error")
    unknown = set(obs.indicator) - set(catalog.INDICATORS)
    if unknown:
        raise RuntimeError(f"indicators missing from catalog: {unknown}")
    obs = obs.sort_values(["indicator", "iso3", "year"]).reset_index(drop=True)
    obs["year"] = obs["year"].astype("int16")

    obs.to_parquet(OBSERVATIONS_PATH, index=False)
    agg.rename(columns={"iso3": "geo"}).to_parquet(PROCESSED_DIR / "aggregates.parquet", index=False)
    countries.to_parquet(COUNTRIES_PATH, index=False)
    gdf_out = gdf.merge(countries[["iso3", "name"]], on="iso3", how="left")
    gdf_out["name"] = gdf_out["name"].fillna(gdf_out["ne_name"])
    gdf_out[["iso3", "name", "geometry"]].to_file(BOUNDARIES_PATH, driver="GeoJSON",
                                                  COORDINATE_PRECISION=3)
    NEIGHBORS_PATH.write_text(json.dumps(neighbors))

    manifest = {
        "built_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "raw_files": metas,
        "row_counts": obs.groupby("indicator").size().to_dict(),
        "transformations": [
            "WHO GHO: kept SpatialDimType=COUNTRY rows (aggregates stored separately); "
            "mapped RESIDENCEAREATYPE/HOUSEHOLDCOOKINGFUEL dimensions to indicator ids; kept Low/High as "
            "published uncertainty bounds (low/high; WHO states no confidence level).",
            "WHO AIR_52: kept both-sexes, all-cause (GHE000000) rows only.",
            "World Bank WDI: dropped aggregate economies (region id 'NA'); dropped null values (never zero-filled).",
            "Natural Earth: ISO_A3_EH used as key (ADM0_A3 where -99); Kosovo KOS→XKX; Somaliland, N. Cyprus "
            "and Siachen kept as unmatched polygons; same-code parts dissolved; geometry simplified at "
            "0.03° (topology preserved) for display; neighbours computed before simplification.",
            "No unit conversions applied; all values in source units.",
        ],
        "boundary_notes": boundary_notes,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, default=str))
    report = quality.build_report(obs, countries)
    quality.write(report)
    vintage.write()
    print(f"observations: {len(obs):,} rows, {obs.iso3.nunique()} geographies, "
          f"{obs.indicator.nunique()} indicators; countries: {len(countries)}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--refresh", action="store_true", help="re-download raw files")
    main(ap.parse_args().refresh)
