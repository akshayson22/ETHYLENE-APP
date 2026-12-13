"""HTTP propagation and refusal tests; synthetic cases, no biological validation."""
import json

import pytest

import app
from commodity_models import parse_case, simulate_case, evaluate_rate


BASE = {"Commodity": "apple", "Wp": "0.5", "StorageTemperature": "10", "Test_days": "0.001"}


def test_avocado_only_release(monkeypatch):
    client = app.app.test_client()
    page = client.get("/").data
    assert b'id="modelMethods"' not in page and b'model-methods.js' not in page
    assert b'id="modelGuide"' in page and b'value="avocado"' in page
    assert b'banana' not in page.lower()
    assert client.post("/", data=BASE).status_code == 400
    monkeypatch.setitem(app.app.config, "EXTRA_PRODUCE", ("banana", "unknown"))
    assert app.enabled_produce() == {"avocado", "banana"}
    page = client.get("/").data
    assert b'value="banana"' in page and b'id="modelMethods"' not in page
    monkeypatch.setitem(app.app.config, "SHOW_EQUATIONS", True)
    assert b'id="modelMethods"' in client.get("/").data


@pytest.mark.parametrize("overrides", [
    {"RQ": "0.8"},
    {"TemperatureProfile": json.dumps([{"day": 0, "temperature": 10}, {"day": 0.001, "temperature": 11}]), "TemperatureInterpolation": "smooth"},
    {"Commodity": "banana", "StorageTemperature": "15"},
    {"Commodity": "conference-pear", "StorageTemperature": "18", "Stage": "DCA8M", "Density": "970"},
    {"ScenarioMode": "exploratory", "FreeHeadspaceL": "1", "EngineeringAcknowledged": "true", "NumberofPerfo": "20", "Perforationdiamicron": "100"},
])
def test_new_http_fallback_propagates_scientific_context(overrides, monkeypatch):
    monkeypatch.setitem(app.app.config, "EXTRA_PRODUCE", ("apple", "banana", "conference-pear"))
    app.request_limiter = app.BoundedRateLimiter()
    response = app.app.test_client().post("/", data=BASE | overrides)
    assert response.status_code == 200
    assert b'id="serverModelResult"' in response.data
    assert b"Unexpected server error" not in response.data
    if "Density" in overrides:
        assert b'"Density": 970.0' in response.data
    if "ScenarioMode" in overrides:
        assert b'"kind": "package"' in response.data
    if "RQ" in overrides:
        assert b'"rq_status": "user-defined"' in response.data


@pytest.mark.parametrize("overrides", [
    {"RQ": "bad"}, {"RQ": "inf"}, {"EngineeringAcknowledged": "unexpected"},
    {"TemperatureProfile": "bad-json"}, {"TemperatureProfile": " "*20001},
    {"TemperatureInterpolation": "unsafe"}, {"Registry": "forged"},
    {"Commodity": "conference-pear", "Stage": "unknown", "Density": "1"},
    {"Commodity": "conference-pear", "Stage": "DCA8M", "Density": ""},
    {"ScenarioMode": "exploratory", "EngineeringAcknowledged": "true", "FreeHeadspaceL": "0.5", "mryan": "1"},
])
def test_bad_context_rejected_by_parse_adapter(overrides):
    with pytest.raises(ValueError):
        parse_case(BASE | overrides)


def test_boolean_permission_is_not_a_truthy_string():
    with pytest.raises(ValueError, match="boolean"):
        evaluate_rate("banana", 15, oxygen=0.1, experimental="false")


def test_json_profile_and_partial_stopping_are_finite():
    params = parse_case(BASE | {"TemperatureProfile": [{"day": 0, "temperature": 10}, {"day": 0.001, "temperature": 10}]})
    assert simulate_case(params)["valid"]
    too_cold = simulate_case(parse_case(BASE | {"Commodity": "banana", "StorageTemperature": "5"}))
    assert not too_cold["valid"]
    json.dumps(too_cold, allow_nan=False)


def test_http_adapter_distinguishes_default_rq_from_explicit_one():
    default = parse_case(BASE)
    explicit = parse_case(BASE | {"RQ": "1.0"})
    explicit_default = parse_case(BASE | {"RQ": "1.0", "RQProvenance": "assumed"})
    assert simulate_case(default)["rate_rows"][0]["rq_status"] == "assumed"
    assert simulate_case(explicit)["rate_rows"][0]["rq_status"] == "user-defined"
    assert simulate_case(explicit_default)["rate_rows"][0]["rq_status"] == "assumed"
    with pytest.raises(ValueError, match="fixed at 1.0"):
        parse_case(BASE | {"RQ": "0.8", "RQProvenance": "assumed"})
    with pytest.raises(ValueError, match="provenance"):
        parse_case(BASE | {"RQ": "1.0", "RQProvenance": "published"})


def test_rate_sampling_keeps_arbitrary_knots_and_full_window():
    profile = [{"day": 0, "temperature": 10}, {"day": 0.000123456, "temperature": 19}, {"day": 0.001, "temperature": 10}]
    result = simulate_case(parse_case(BASE | {"TemperatureProfile": profile, "TemperatureInterpolation": "smooth"}))
    assert any(row["day"] == pytest.approx(profile[1]["day"], abs=1e-14) and row["temperature"] == pytest.approx(19) for row in result["rate_rows"])
    assert result["rows"][-1][0] == pytest.approx(0.001)
    assert len(result["rows"]) <= 1200
