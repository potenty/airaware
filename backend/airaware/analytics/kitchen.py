"""One kitchen, simulated: WHO's single-zone ("box") model of cooking smoke.

Every input distribution and equation comes from WHO documents, read 2026-12-31:

* WHO 2014, Guidelines for indoor air quality: household fuel combustion (full text PDF,
  https://www.afro.who.int/sites/default/files/2017-06/9789241548885_eng.pdf):
  - Table R1.1 (p. 35): air exchange rate geometric mean 15 /h (range 5-45, SD 7.5); kitchen
    volume 30 m3 (5-100, SD 15); device burn time 4 h/day (0.75-8, SD 2).
  - Recommendation 1 and Tables R1.2/R1.3 (pp. 34-36): emission rate targets (ERTs) and the
    share of kitchens WHO's model says meet the guideline at each.
  - Annex 5 (p. 123): for vented stoves, the fraction of emissions entering the room is
    1-50%, mean 25%, SD 10%.
  - Annex 5 (p. 121) and p. 123: measured 24-hour kitchen PM2.5 for solid-fuel users, globally
    972 +/- 876 ug/m3 (Review 5); outdoor PM2.5 near solid-fuel homes 106 (SD 79) ug/m3.
* WHO & Berkeley Air, HOMES model documentation (2021), Equation 1 and 2 (pp. 5-6): the
  minute-by-minute single-zone equation, emissions in three evenly spaced periods a day, and
  lognormal shapes for air exchange and volume, normal for cooking time (p. 11).

What this cannot do (scope, with reasons):
* No emission rate for a named stove such as an open wood fire: WHO's per-device rates sit in an
  online database this project could not read, and AirAware does not invent one. The emission rate
  is a free input, with WHO's own targets marked on it.
* Our Monte Carlo reproduces WHO's published shares only approximately (see REPRODUCTION): WHO's
  full method (Review 3) was not readable, so the exact distribution handling is unknown.
* It models a kitchen, not a person: no exposure, dose or health outcome is computed.
"""
from __future__ import annotations

import math

import numpy as np

CHECKED = "2026-12-31"

# WHO 2014 Table R1.1
AER = {"gm": 15.0, "sd": 7.5, "min": 5.0, "max": 45.0}        # air changes per hour
VOL = {"gm": 30.0, "sd": 15.0, "min": 5.0, "max": 100.0}      # m3
BURN = {"mean": 4.0, "sd": 2.0, "min": 0.75, "max": 8.0}      # hours per day
# WHO 2014 Annex 5: fraction of emissions entering the room with a chimney/flue
VENT_FRACTION = {"mean": 0.25, "sd": 0.10, "min": 0.01, "max": 0.50}

# WHO 2014 Tables R1.2 / R1.3, as published.
TARGETS = [
    {"id": "ert", "label": "WHO emission rate target", "vented": False, "pm25_mg_min": 0.23, "co_g_min": 0.16,
     "who_share_meeting_10": 90, "who_share_meeting_35": 100},
    {"id": "iert", "label": "WHO intermediate target", "vented": False, "pm25_mg_min": 1.75, "co_g_min": 0.35,
     "who_share_meeting_10": 6, "who_share_meeting_35": 60},
    {"id": "ert_v", "label": "WHO emission rate target, vented", "vented": True, "pm25_mg_min": 0.80, "co_g_min": 0.59,
     "who_share_meeting_10": 90, "who_share_meeting_35": 100},
    {"id": "iert_v", "label": "WHO intermediate target, vented", "vented": True, "pm25_mg_min": 7.15, "co_g_min": 1.45,
     "who_share_meeting_10": 9, "who_share_meeting_35": 60},
]

# Reference levels WHO 2014 used with this model (24-hour kitchen mean compared against them).
GUIDELINE_PM25 = 10.0   # WHO annual AQG at the time (2005), ug/m3
IT1_PM25 = 35.0         # WHO interim target 1, ug/m3
OBSERVED_SOLID_FUEL = {"mean": 972, "sd": 876, "note": "Measured 24-hour kitchen PM2.5, solid-fuel homes, global (WHO 2014, Annex 5, from Review 5)."}

SOURCES = {
    "who2014": "https://www.who.int/publications/i/item/9789241548885",
    "homes": "https://www.who.int/publications/m/item/household-multiple-mission-sources-homes-model",
}


def _sigma_for(median: float, sd: float) -> float:
    """Log-scale sigma of a lognormal with the given median and arithmetic SD (bisection)."""
    lo, hi = 1e-4, 3.0
    for _ in range(80):
        s = (lo + hi) / 2
        m = median * math.exp(s * s / 2)
        if m * math.sqrt(math.exp(s * s) - 1) < sd:
            lo = s
        else:
            hi = s
    return (lo + hi) / 2


def _trunc(draw, lo: float, hi: float, n: int, rng) -> np.ndarray:
    out = np.empty(0)
    while out.size < n:
        x = draw(rng, n * 2)
        out = np.concatenate([out, x[(x >= lo) & (x <= hi)]])
    return out[:n]


def _lognormal(p: dict, n: int, rng) -> np.ndarray:
    s = _sigma_for(p["gm"], p["sd"])
    return _trunc(lambda r, k: np.exp(r.normal(math.log(p["gm"]), s, k)), p["min"], p["max"], n, rng)


def _fraction(n: int, rng) -> np.ndarray:
    p = VENT_FRACTION
    s = math.sqrt(math.log(1 + (p["sd"] / p["mean"]) ** 2))
    return _trunc(lambda r, k: np.exp(r.normal(math.log(p["mean"]) - s * s / 2, s, k)), p["min"], p["max"], n, rng)


def curve(emission_mg_min: float, vented: bool, volume_m3: float, aer_per_h: float, burn_h: float) -> list[float]:
    """HOMES Equation 1, one kitchen, 1440 minutes, PM2.5 in ug/m3. Burns in three evenly spaced periods.

    Run for two days and keep the second, so the day starts from the previous evening's air, not from zero.
    Background (outdoor) concentration is 0: this isolates the stove, as HOMES allows.
    """
    q = emission_mg_min * 1000.0 * (VENT_FRACTION["mean"] if vented else 1.0)   # ug/min entering the room
    a = aer_per_h / 60.0
    burn = int(round(burn_h * 60))
    on = np.zeros(1440, dtype=bool)
    per = burn // 3
    for k, start in enumerate((7 * 60, 12 * 60, 18 * 60)):     # morning, midday, evening
        length = per + (burn - 3 * per if k == 2 else 0)
        on[start:start + length] = True
    decay = math.exp(-a)
    ss = q / (a * volume_m3)
    c, out = 0.0, []
    for day in range(2):
        for m in range(1440):
            c = (ss if on[m] else 0.0) * (1 - decay) + c * decay
            if day == 1:
                out.append(c)
    return out


def simulate(emission_mg_min: float, vented: bool, volume_m3: float, aer_per_h: float, burn_h: float,
             n: int = 5000, seed: int = 7) -> dict:
    if not (0 < emission_mg_min <= 1000 and 1 <= volume_m3 <= 500 and 0.5 <= aer_per_h <= 100 and 0 < burn_h <= 24):
        raise ValueError("input out of range")
    c = curve(emission_mg_min, vented, volume_m3, aer_per_h, burn_h)
    mean24 = float(np.mean(c))
    rng = np.random.default_rng(seed)
    a = _lognormal(AER, n, rng) / 60
    v = _lognormal(VOL, n, rng)
    b = _trunc(lambda r, k: r.normal(BURN["mean"], BURN["sd"], k), BURN["min"], BURN["max"], n, rng)
    f = _fraction(n, rng) if vented else 1.0
    pop = emission_mg_min * 1000 * f / (a * v) * (b * 60) / 1440      # periodic steady state 24-h mean
    return {
        "inputs": {"emission_mg_min": emission_mg_min, "vented": vented, "volume_m3": volume_m3, "aer_per_h": aer_per_h, "burn_h": burn_h},
        "evidence": "hypothetical",
        "curve": [round(x, 1) for x in c[::5]], "step_min": 5,
        "mean24": round(mean24, 1), "peak": round(max(c), 1),
        "kitchens": {
            "evidence": "modeled", "n": n,
            "share_meeting_10": round(float((pop <= GUIDELINE_PM25).mean()) * 100),
            "share_meeting_35": round(float((pop <= IT1_PM25).mean()) * 100),
            "median": round(float(np.median(pop)), 1),
        },
        "reference": {"guideline": GUIDELINE_PM25, "it1": IT1_PM25, "observed_solid_fuel": OBSERVED_SOLID_FUEL},
        "targets": TARGETS, "sources": SOURCES, "checked": CHECKED,
    }


def reproduction(n: int = 20000) -> list[dict]:
    """Our Monte Carlo at WHO's published targets, next to WHO's published shares."""
    out = []
    for t in TARGETS:
        r = simulate(t["pm25_mg_min"], t["vented"], 30, 15, 4, n=n)
        out.append({"id": t["id"], "label": t["label"],
                    "ours_10": r["kitchens"]["share_meeting_10"], "who_10": t["who_share_meeting_10"],
                    "ours_35": r["kitchens"]["share_meeting_35"], "who_35": t["who_share_meeting_35"]})
    return out
