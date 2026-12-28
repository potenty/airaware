"""'Every dot is real': one dot per N people without clean cooking, placed inside national borders.

Derivation (stated on the Evidence page):
  * people without = (100 − WHO clean-fuel share) × UN population       (canonical series)
  * dots per country = round(people without / PER_DOT)
  * dot colour = WHO fuel-type mix of the *polluting* fuels only, rescaled to 1, apportioned
    by largest remainder. The fuel-type series is an older WHO vintage: descriptive only,
    never used in a score. Countries without a breakdown keep 'polluting_unspecified'.
  * position = uniform by area inside the country's boundary (Natural Earth 1:50m), fixed seed.
    Dots are a visual unit; they are NOT household locations and their spread carries no information.
"""
from __future__ import annotations

import json
import math
from functools import lru_cache

import numpy as np
from shapely import contains_xy
from shapely.geometry import shape

from airaware import catalog
from airaware.analytics import panel as panel_mod
from airaware.config import BOUNDARIES_PATH

PER_DOT = 100_000
SEED = 20240601
POLLUTING = [c for c, _, clean in catalog.FUELS if not clean]
FUEL_CODES = POLLUTING + ["polluting_unspecified"]


@lru_cache(maxsize=1)
def _geoms() -> dict:
    g = json.loads(BOUNDARIES_PATH.read_text())
    out = {}
    for f in g["features"]:
        iso = f["properties"].get("iso3")
        if iso:
            out[iso] = shape(f["geometry"])
    return out


def _people_at(deficit_pct, population):
    if deficit_pct is None or population is None or not (np.isfinite(deficit_pct) and np.isfinite(population)):
        return None
    return float(deficit_pct) / 100.0 * float(population)


def apportion(n: int, shares: dict[str, float]) -> dict[str, int]:
    """Largest-remainder split of n whole dots; always sums to n."""
    if n <= 0 or not shares:
        return {k: 0 for k in shares}
    tot = sum(shares.values())
    raw = {k: n * v / tot for k, v in shares.items()}
    base = {k: int(math.floor(v)) for k, v in raw.items()}
    left = n - sum(base.values())
    for k in sorted(raw, key=lambda k: raw[k] - base[k], reverse=True)[:left]:
        base[k] += 1
    return base


def _sample_part(geom, n: int, rng: np.random.Generator) -> np.ndarray:
    """n points uniform by area (cos-latitude weighting) inside one polygon, by rejection."""
    minx, miny, maxx, maxy = geom.bounds
    pts = np.empty((0, 2))
    tries = 0
    while len(pts) < n and tries < 400:
        tries += 1
        m = max(256, (n - len(pts)) * 8)
        x = rng.uniform(minx, maxx, m)
        y = rng.uniform(miny, maxy, m)
        keep = rng.uniform(0, 1, m) < np.cos(np.radians(y))
        x, y = x[keep], y[keep]
        inside = contains_xy(geom, x, y)
        pts = np.vstack([pts, np.column_stack([x[inside], y[inside]])])
    if len(pts) < n:  # a sliver rejection cannot hit: fall back to a point guaranteed inside
        rp = geom.representative_point()
        pts = np.vstack([pts, np.tile([rp.x, rp.y], (n - len(pts), 1))])
    return pts[:n]


def sample_in(geom, n: int, rng: np.random.Generator) -> np.ndarray:
    """n points uniform by area inside geom. Multi-part countries are sampled part by part (parts
    chosen in proportion to area), so island states spread over the antimeridian, whose overall
    bounding box is almost all ocean, still get every dot."""
    parts = list(getattr(geom, "geoms", [geom]))
    if len(parts) == 1 or n == 0:
        return _sample_part(parts[0], n, rng)
    w = np.array([p.area * np.cos(np.radians(p.centroid.y)) for p in parts])
    counts = np.bincount(rng.choice(len(parts), size=n, p=w / w.sum()), minlength=len(parts))
    out = [_sample_part(p, int(k), rng) for p, k in zip(parts, counts) if k > 0]
    pts = np.vstack(out)
    rng.shuffle(pts)
    return pts


@lru_cache(maxsize=4)
def dots(year: int) -> dict:
    p = panel_mod.build_panel(year)
    geoms = _geoms()
    rng = np.random.default_rng(SEED)
    lon, lat, fuel_ix, iso_ix = [], [], [], []
    countries, not_drawn = [], []
    total_people = 0.0
    for iso in sorted(p.index):
        r = p.loc[iso]
        pw = r.get("people_without")
        if pw is None or not np.isfinite(pw) or pw < 0:
            continue  # no WHO estimate: absent here, shown as "no estimate", never as zero
        total_people += float(pw)
        n = int(round(pw / PER_DOT))
        cols = {f: r.get(f"fuel_{f}_total") for f in POLLUTING}
        has_mix = all(v is not None and np.isfinite(v) for v in cols.values()) and sum(cols.values()) > 0
        mix = {f: float(v) / sum(cols.values()) for f, v in cols.items()} if has_mix else None
        split = apportion(n, mix) if mix else {}
        split["polluting_unspecified"] = 0 if mix else n
        geom = geoms.get(iso)
        rec = {"iso3": iso, "name": r.get("name") or iso, "people_without": float(pw),
               "deficit": r.get("deficit_total"), "low": r.get("deficit_total__low"), "high": r.get("deficit_total__high"),
               "population": r.get("population"), "dots": n, "mix": mix,
               # people implied by the ends of WHO's interval (derived; dots use the central estimate only)
               "people_without_low": _people_at(r.get("deficit_total__low"), r.get("population")),
               "people_without_high": _people_at(r.get("deficit_total__high"), r.get("population")),
               "fuel_dots": {k: v for k, v in split.items() if v}, "drawn": bool(geom is not None and n > 0)}
        if geom is not None:
            c = geom.representative_point()
            b = geom.bounds
            rec.update(lon=round(c.x, 3), lat=round(c.y, 3), bbox=[round(v, 2) for v in b])
        countries.append(rec)
        if n == 0:
            continue
        if geom is None:
            not_drawn.append({"iso3": iso, "name": rec["name"], "dots": n})
            continue
        pts = sample_in(geom, n, rng)
        k = len(countries) - 1
        codes = [FUEL_CODES.index(f) for f in FUEL_CODES for _ in range(split.get(f, 0))]
        rng.shuffle(codes)
        for (x, y), fc in zip(pts, codes):
            lon.append(round(float(x), 3)); lat.append(round(float(y), 3)); fuel_ix.append(fc); iso_ix.append(k)
    labels = {c: l for c, l, _ in catalog.FUELS}
    labels["polluting_unspecified"] = "polluting, type not reported"
    return {
        "year": year, "per_dot": PER_DOT, "seed": SEED,
        "people_without": total_people, "dots_total": len(lon) + sum(d["dots"] for d in not_drawn),
        "dots_drawn": len(lon), "not_drawn": not_drawn,
        "fuels": [{"code": f, "label": labels[f]} for f in FUEL_CODES],
        "lon": lon, "lat": lat, "fuel": fuel_ix, "country": iso_ix,
        "countries": countries, "evidence": "derived",
        "note": ("One dot = 100,000 people without clean cooking (WHO clean-fuel share × UN population), "
                 "placed uniformly by area inside national borders: a visual unit, not household locations. "
                 "Colour: WHO fuel-type mix of polluting fuels (older WHO vintage; descriptive, not scored)."),
    }
