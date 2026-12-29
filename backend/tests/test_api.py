from fastapi.testclient import TestClient

from airaware.api.app import app

client = TestClient(app)


def test_meta_and_countries():
    m = client.get("/api/meta").json()
    assert len(m["sources"]) >= 4 and m["years"]["max"] == 2024
    assert any(u["id"] == "intervention_coverage" and not u["available"] for u in m["unavailable"])
    c = client.get("/api/countries").json()
    assert any(x["iso3"] == "KEN" for x in c)


def test_layer_missing_is_null_not_zero():
    d = client.get("/api/layer", params={"indicator": "poverty_300", "year": 2024}).json()
    vals = [v["value"] for v in d["values"]]
    assert None in vals and d["available"] < d["total"]


def test_layers_composite_and_unknown():
    assert client.get("/api/layer", params={"indicator": "pillar:vulnerability"}).status_code == 200
    assert client.get("/api/layer", params={"indicator": "score:equity"}).status_code == 200
    assert client.get("/api/layer", params={"indicator": "nope"}).status_code == 404


def test_country_profile():
    d = client.get("/api/country/KEN").json()
    assert d["name"] == "Kenya" and d["summary"] and d["quality"]
    assert client.get("/api/country/ZZZ").status_code == 404


def test_validation_rejects_bad_weights():
    r = client.post("/api/priorities", json={"strategy": "balanced", "weights": {"exposure": -1}})
    assert r.status_code == 422
    r = client.post("/api/priorities", json={"strategy": "balanced", "weights": {"magic": 1}})
    assert r.status_code == 422


def test_allocate_and_compare():
    a = client.post("/api/allocate", json={"allocation": {"units": 100, "max_countries": 5}}).json()
    assert len(a["allocations"]) == 5 and a["evidence"] == "hypothetical"
    c = client.post("/api/scenarios/compare", json={"scenarios": [
        {"name": "A", "config": {"strategy": "feasibility"}}, {"name": "B", "config": {"strategy": "equity"}}]}).json()
    assert c["pairs"][0]["only_b"] and c["pairs"][0]["text"]


def test_sensitivity_and_vulnerability():
    s = client.post("/api/sensitivity", json={"strategy": "equity"}, params={"samples": 100}).json()
    assert s["weights"]["applicable"] and s["data"]["countries"]
    v = client.get("/api/vulnerability").json()
    assert v["dimensions"] and v["pairs"]


def test_health_reports_processed_data_present():
    r = client.get("/api/health")
    assert r.status_code == 200
    j = r.json()
    assert j["ok"] is True and all(j["processed"].values()) and "vintage.json" in j["processed"]
