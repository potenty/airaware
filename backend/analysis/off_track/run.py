"""Off-track analysis: implements PRESPECIFICATION.md exactly. numpy + pandas only.

Run from backend/:  .venv/bin/python analysis/off_track/run.py
Writes results/projections.csv and results/summary.json (refuses to overwrite).
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent
BACKEND = HERE.parent.parent
OBS = BACKEND / "data" / "processed" / "observations.parquet"
VINTAGE = BACKEND / "data" / "processed" / "vintage.json"
COUNTRIES = BACKEND / "data" / "processed" / "countries.parquet"
OUT = HERE / "results"

Y0, Y1 = 2000, 2024
THRESH = 95.0
SENS_THRESH = 99.0
CENTURY = 2100
FLAT = 0.1  # pp/yr
CLIP_LOGIT = (0.5, 99.5)
CLIP_DEF = 0.5


def _ols(x: np.ndarray, y: np.ndarray) -> tuple[float, float, float]:
    b, a = np.polyfit(x, y, 1)
    yhat = a + b * x
    ss_res = float(((y - yhat) ** 2).sum())
    ss_tot = float(((y - y.mean()) ** 2).sum())
    r2 = 1 - ss_res / ss_tot if ss_tot > 0 else float("nan")
    return float(a), float(b), r2


def _year(xstar: float) -> int:
    """First whole year after 2024 on or past the crossing point."""
    return max(Y1 + 1, math.ceil(Y0 + xstar - 1e-9))


def project(years: np.ndarray, p: np.ndarray, method: str, thresh: float) -> dict:
    x = years.astype(float) - Y0
    if method == "logistic":
        q = np.clip(p, *CLIP_LOGIT) / 100
        a, b, r2 = _ols(x, np.log(q / (1 - q)))
        target = math.log((thresh / 100) / (1 - thresh / 100))
        year = _year((target - a) / b) if b > 0 else None
    elif method == "linear":
        a, b, r2 = _ols(x, p)
        year = _year((thresh - a) / b) if b > 0 else None
    elif method == "log_deficit":
        d = np.clip(100 - p, CLIP_DEF, None)
        a, b, r2 = _ols(x, np.log(d))
        year = _year((math.log(100 - thresh) - a) / b) if b < 0 else None
    else:
        raise ValueError(method)
    return {"year": year, "slope": b, "r2": r2}


def label(year: int | None) -> str:
    if year is None:
        return "no projected date at current rate"
    if year > CENTURY:
        return "after 2100"
    return str(year)


def no_path(year: int | None) -> bool:
    return year is None or year > CENTURY


def off_2030(year: int | None) -> bool:
    return year is None or year > 2030


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for f in ("projections.csv", "summary.json"):
        if (OUT / f).exists():
            sys.exit(f"refusing to overwrite {OUT / f}; move it first")

    o = pd.read_parquet(OBS)
    s = o[(o.indicator == "clean_share_total") & o.year.between(Y0, Y1)].sort_values(["iso3", "year"])
    pop = o[(o.indicator == "population") & (o.year == Y1)].set_index("iso3")["value"]
    names = pd.read_parquet(COUNTRIES).set_index("iso3")["name"]

    rows = []
    for iso, g in s.groupby("iso3"):
        if len(g) != Y1 - Y0 + 1:
            raise RuntimeError(f"{iso}: incomplete series ({len(g)} years)")
        yrs, c, lo, hi = g.year.to_numpy(), g.value.to_numpy(), g.low.to_numpy(), g.high.to_numpy()
        c24, lo24, hi24 = float(c[-1]), float(lo[-1]), float(hi[-1])
        lin_slope = _ols(yrs.astype(float) - Y0, c)[1]
        direction = "positive" if lin_slope > FLAT else "negative" if lin_slope < -FLAT else "flat"
        r = {
            "iso3": iso, "name": names.get(iso, iso),
            "clean_2000": float(c[0]), "clean_2024": c24, "clean_2024_low": lo24, "clean_2024_high": hi24,
            "population_2024": float(pop[iso]) if iso in pop.index and pd.notna(pop[iso]) else None,
            "linear_slope_pp_per_yr": round(lin_slope, 3), "direction": direction,
            "already_95": c24 >= THRESH,
        }
        r["people_without_2024"] = (None if r["population_2024"] is None
                                    else (100 - c24) / 100 * r["population_2024"])
        if not r["already_95"]:
            for m in ("logistic", "linear", "log_deficit"):
                pr = project(yrs, c, m, THRESH)
                r[f"{m}_year"], r[f"{m}_r2"] = pr["year"], round(pr["r2"], 3)
                r[f"{m}_label"] = label(pr["year"])
                rec = g.year >= 2015
                r[f"{m}_2015_year"] = project(yrs[rec], c[rec], m, THRESH)["year"]
                r[f"{m}_99_year"] = project(yrs, c, m, SENS_THRESH)["year"]
            r["logistic_lowpath_year"] = project(yrs, lo, "logistic", THRESH)["year"]
            r["logistic_highpath_year"] = project(yrs, hi, "logistic", THRESH)["year"]
        rows.append(r)

    df = pd.DataFrame(rows)
    proj = df[~df.already_95]
    n_proj = len(proj)

    def count(col: str, pred) -> int:
        return int(proj[col].apply(lambda v: pred(None if pd.isna(v) else int(v))).sum())

    def people(col: str, pred) -> float:
        m = proj[col].apply(lambda v: pred(None if pd.isna(v) else int(v)))
        return float(proj.loc[m, "people_without_2024"].sum())

    methods = ["logistic", "linear", "log_deficit"]
    h1 = {m: count(f"{m}_year", no_path) for m in methods}
    h2 = {m: count(f"{m}_year", off_2030) for m in methods}
    summary = {
        "prespecification": "PRESPECIFICATION.md (committed before this script ran)",
        "series": "WHO GHO PHE_HHAIR_PROP_POP_CLEAN_FUELS, total, central estimate, 2000-2024 (modelled)",
        "vintage": json.loads(VINTAGE.read_text()) if VINTAGE.exists() else None,
        "threshold_pct": THRESH,
        "countries_total": int(len(df)),
        "already_95": int(df.already_95.sum()),
        "countries_projected": n_proj,
        "direction_counts_projected": proj.direction.value_counts().to_dict(),
        "direction_counts_all": df.direction.value_counts().to_dict(),
        "H1_no_path_this_century": {
            "primary_logistic": h1["logistic"], "by_method": h1,
            "spread": [min(h1.values()), max(h1.values())],
            "logistic_lower_bound_path": count("logistic_lowpath_year", no_path),
            "logistic_upper_bound_path": count("logistic_highpath_year", no_path),
            "logistic_2015_2024": count("logistic_2015_year", no_path),
            "by_method_2015_2024": {m: count(f"{m}_2015_year", no_path) for m in methods},
            "logistic_99pct": count("logistic_99_year", no_path),
            "people_without_2024_primary": people("logistic_year", no_path),
        },
        "H2_off_track_2030": {
            "primary_logistic": h2["logistic"], "by_method": h2,
            "spread": [min(h2.values()), max(h2.values())],
            "logistic_lower_bound_path": count("logistic_lowpath_year", off_2030),
            "logistic_upper_bound_path": count("logistic_highpath_year", off_2030),
            "logistic_2015_2024": count("logistic_2015_year", off_2030),
            "people_without_2024_primary": people("logistic_year", off_2030),
        },
        "no_finite_date_by_method": {m: int(proj[f"{m}_year"].isna().sum()) for m in methods},
        "on_track_2030_by_method": {m: n_proj - h2[m] for m in methods},
        "people_without_2024_all_projected": float(proj.people_without_2024.sum()),
        "evidence": "derived (projection of WHO modelled estimates; not a forecast)",
    }
    out = df.copy()
    for col in [c for c in out.columns if c.endswith("_year")]:
        out[col.replace("_year", "_label") if not col.endswith("_label") else col] = out[col].apply(
            lambda v: label(None if pd.isna(v) else int(v)))
        out[col] = out[col].apply(lambda v: None if pd.isna(v) or v > CENTURY else int(v))
    out.loc[out.already_95, [c for c in out.columns if c.endswith("_label")]] = "already >=95%"
    out.to_csv(OUT / "projections.csv", index=False)
    (OUT / "summary.json").write_text(json.dumps(summary, indent=2, default=str))
    print(json.dumps({k: summary[k] for k in summary if k != "vintage"}, indent=2, default=str))


if __name__ == "__main__":
    main()
