import numpy as np
from fastapi.testclient import TestClient

from airaware import chemistry
from airaware.analytics import dots
from airaware.api.app import app

client = TestClient(app)


def test_apportion_sums_exactly():
    for n in (0, 1, 7, 2757):
        out = dots.apportion(n, {"a": 0.98, "b": 0.004, "c": 0.009, "d": 0.007})
        assert sum(out.values()) == n


def test_dot_counts_match_people():
    d = dots.dots(2024)
    assert len(d["lon"]) == len(d["lat"]) == len(d["fuel"]) == len(d["country"]) == d["dots_drawn"]
    for c in d["countries"]:
        assert c["dots"] == round(c["people_without"] / dots.PER_DOT)
        assert sum(c["fuel_dots"].values()) == c["dots"]
    # total dots track the real total (rounding per country only)
    assert abs(d["dots_total"] * dots.PER_DOT - d["people_without"]) / d["people_without"] < 0.01


def test_dots_inside_their_country_and_deterministic():
    from shapely import contains_xy
    d = dots.dots(2024)
    g = dots._geoms()
    idx = np.array(d["country"])
    for k, c in enumerate(d["countries"]):
        sel = idx == k
        if not sel.any():
            continue
        x, y = np.array(d["lon"])[sel], np.array(d["lat"])[sel]
        # coordinates are rounded to 0.001°, so allow a hair of tolerance via a tiny buffer
        assert contains_xy(g[c["iso3"]].buffer(0.01), x, y).all(), c["iso3"]
    dots.dots.cache_clear()
    assert dots.dots(2024)["lon"][:50] == d["lon"][:50]


def test_missing_fuel_mix_is_unspecified_not_guessed():
    d = dots.dots(2024)
    for c in d["countries"]:
        if c["mix"] is None and c["dots"]:
            assert set(c["fuel_dots"]) == {"polluting_unspecified"}


def test_every_chemistry_claim_has_a_known_source():
    p = chemistry.payload()
    def walk(o):
        if isinstance(o, dict):
            if "source" in o:
                assert o["source"] in chemistry.SOURCES and o.get("where")
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)
    walk(p)
    for s in p["sources"].values():
        assert s["url"].startswith("https://")
    levels = {"specific", "general", "unverified"}
    for f in p["fuels"] + [p["kerosene"]]:
        assert set(f["matrix"]) == {s["id"] for s in p["species"]}
        assert set(f["matrix"].values()) <= levels


def test_chemistry_is_not_scored():
    p = chemistry.payload()
    assert "not" in p["not_scored"].lower() and "33" in p["not_scored"]


def test_endpoints():
    assert client.get("/api/chemistry").status_code == 200
    r = client.get("/api/dots", params={"year": 2024})
    assert r.status_code == 200 and r.json()["per_dot"] == 100_000


def test_no_encyclopaedia_sources():
    for s in chemistry.SOURCES.values():
        assert "wikipedia" not in (s["url"] + s["citation"] + s["read_from"]).lower()


def test_vintage_from_raw_data():
    from airaware.analytics import panel, vintage
    v = vintage.clean_fuel_vintage()
    assert v["latest_year"] == panel.YEAR_MAX  # app's year range ends where WHO's series ends
    assert v["who_published"] and v["lag_years"] >= 0
    r = client.get("/api/overview", params={"year": 2024}).json()
    assert r["vintage"]["latest_year"] == v["latest_year"]


def test_zero_dot_countries_keep_their_interval():
    from airaware.analytics.dots import dots
    d = dots(2024)
    cs = {c["iso3"]: c for c in d["countries"]}
    usa = cs["USA"]  # WHO central estimate 100% clean, interval reaches below it
    assert usa["dots"] == 0 and usa["people_without"] == 0
    assert usa["high"] and usa["high"] > 0  # WHO interval kept, as a share
    assert "people_without_high" not in usa  # never rendered as a count of people
    assert usa["income_level"] == "High income"
    assert sum(c["dots"] for c in d["countries"]) == d["dots_total"]  # zero-dot rows add nothing


def test_off_track_serves_groups_not_dates():
    r = client.get("/api/off-track")
    assert r.status_code == 200
    j = r.json()
    assert j["evidence"] == "derived"
    assert j["no_date"]["count"] == len(j["no_date"]["countries"]) == 8
    assert j["countries_projected"] + j["already_95"] == j["countries_total"]
    assert j["century"]["core_all_methods"] <= j["century"]["primary"] <= j["century"]["spread"][1]
    assert j["off_2030"]["spread"][0] <= j["off_2030"]["primary"] <= j["off_2030"]["spread"][1]
    body = r.text
    assert '"logistic_year"' not in body and "_year\"" not in body  # no per-country projected years


def test_language_ranking_from_data():
    j = client.get("/api/languages?year=2024").json()
    order = [r["language"] for r in j["ranking"]]
    assert order[:2] == ["English", "French"]  # the data, not a preset list, decides
    assert order.index("Arabic") < order.index("Portuguese")
    assert 0 < j["share_published"] < j["share_published_and_prepared"] <= 1


def test_how_it_works_uses_real_countries_and_real_strategies():
    j = client.get("/api/how-it-works").json()
    assert [c["iso3"] for c in j["countries"]] == ["COD", "UGA", "HTI", "NGA", "BGD", "PAK"]
    assert set(j["strategies"]) == {"equity", "exposure"}
    for c in j["countries"]:
        assert all(0 <= x <= 1 for x in c["v"].values())


def test_lookup_gives_groups_not_years():
    j = client.get("/api/lookup/MWI").json()
    assert j["status"]["group"] == "no_date"
    assert "year" not in j["status"]
    assert client.get("/api/lookup/GBR").json()["status"]["group"] == "already"
    assert client.get("/api/lookup/XXX").status_code == 404


def test_feasibility_vs_equity_overlap_count():
    from airaware.analytics import scenarios
    from airaware.analytics.engine import Config, all_strategy_ranks
    j = client.get("/api/feasibility-vs-equity?year=2024").json()
    assert [c["n"] for c in j["cutoffs"]] == [10, 15, 20] and j["headline_n"] == 15
    r = all_strategy_ranks(Config(year=2024))
    f, e = list(r.feasibility.dropna().sort_values().index), list(r.equity.dropna().sort_values().index)
    for c in j["cutoffs"]:
        both = set(f[:c["n"]]) & set(e[:c["n"]])
        assert c["both"] == len(both) and c["only_feasibility"] == c["n"] - len(both) == c["only_equity"]
    # agrees with the comparison the page already draws
    assert j["cutoffs"][1]["both"] == scenarios.compare_strategies(Config(year=2024), 15)["overlap"]["feasibility"]["equity"]
    assert j["cutoffs"][1]["both"] == 0  # 2024 data: no country in both top-15 lists
    assert [x["iso3"] for x in j["first_three"]["equity"]] == e[:3]
