"""Dispatcher acceptance: evidence bounds, RQ, isolation and cross-runtime parity.

These are numerical/software checks, not independent biological validation.
Scientific fixtures and legacy avocado golden assertions remain unchanged.
"""
import copy
import json
import math
from pathlib import Path
import subprocess

import pytest

from commodity_models import CATALOG, REGISTRY, evaluate_rate, evaluate_research_evidence, model_for, simulate_case

ROOT = Path(__file__).parent
ENABLED = {key: model for key, model in REGISTRY["models"].items()
           if model["family"] not in ("legacy", "reference")}
BASE = {"Wp": 0.5, "StorageTemperature": 5, "Test_days": 0.001,
        "Perforationdiamicron": 100, "NumberofPerfo": 20, "mryan": 0,
        "ScenarioMode": "rates"}


def context_for(commodity):
    return {"stage": "DCA4M31", "density": 1000} if commodity == "conference-pear" else {}


def case_for(commodity, **overrides):
    model = model_for(commodity)
    temperature = (model["temperature"][0] + model["temperature"][1]) / 2
    case = {**BASE, "Commodity": commodity, "StorageTemperature": temperature}
    if commodity == "conference-pear":
        case.update(Stage="DCA4M31", Density=1000)
    return case | overrides


def node_values(operation, cases):
    code = """
const models=require('./static/js/commodity-models.js');let source='';
process.stdin.on('data',data=>source+=data);
process.stdin.on('end',()=>{
  const request=JSON.parse(source);
  const values=request.cases.map(item=>{
    try {return {value:request.operation==='rate'?models.evaluateRate(item[0],item[1],item[2]):models.simulate(item)};}
    catch(error) {return {error:true};}
  });
  console.log(JSON.stringify(values));
});
"""
    process = subprocess.run(["node", "-e", code], input=json.dumps({"operation": operation, "cases": cases}),
                             text=True, encoding="utf-8", capture_output=True, check=True, cwd=ROOT, timeout=30)
    return json.loads(process.stdout)


def node_evidence_values(cases):
    code = """
const evidence=require('./static/js/commodity-evidence.js');
const registry=require('./static/commodity-models.json');let source='';
process.stdin.on('data',data=>source+=data);
process.stdin.on('end',()=>{
  const cases=JSON.parse(source);
  console.log(JSON.stringify(cases.map(item=>evidence.evaluate(registry.models[item[0]],item[1]))));
});
"""
    process = subprocess.run(["node", "-e", code], input=json.dumps(cases), text=True, encoding="utf-8",
                             capture_output=True, check=True, cwd=ROOT, timeout=30)
    return json.loads(process.stdout)


def compare_numbers(actual, expected):
    if isinstance(expected, dict):
        assert actual.keys() == expected.keys()
        for key in expected:
            compare_numbers(actual[key], expected[key])
    elif isinstance(expected, list):
        assert len(actual) == len(expected)
        for value, reference in zip(actual, expected):
            compare_numbers(value, reference)
    elif isinstance(expected, (int, float)) and not isinstance(expected, bool):
        assert actual == pytest.approx(expected, rel=1e-9, abs=1e-10)
    else:
        assert actual == expected


@pytest.mark.parametrize("commodity", list(ENABLED))
def test_enabled_model_domains_and_semantic_metadata(commodity):
    model = model_for(commodity)
    for temperature in (*model["temperature"], sum(model["temperature"]) / 2):
        result = evaluate_rate(commodity, temperature, **context_for(commodity))
        assert set(result) == {"o2", "co2", "ethylene", "rq", "rq_status", "bounds"}
        assert all(math.isfinite(result[key]) and result[key] >= 0 for key in ("o2", "co2", "ethylene"))
        assert result["rq"] == pytest.approx(result["co2"] / result["o2"], rel=1e-12)
        assert model["source"].startswith("https://") and model["scope"] and model["status"]
        for key in ("o2", "co2", "ethylene"):
            assert result["bounds"][key][0] <= result[key] <= result["bounds"][key][1]
        assert result["rq_status"] == ("assumed" if model["family"] == "range" else "calculated")
    for temperature in (model["temperature"][0] - 0.01, model["temperature"][1] + 0.01):
        with pytest.raises(ValueError):
            evaluate_rate(commodity, temperature, **context_for(commodity))


def test_range_evidence_knots_and_rq_scaling_are_preserved():
    for item in CATALOG["commodities"]:
        if model_for(item["id"])["family"] != "range":
            continue
        model = model_for(item["id"])
        for gas, field in (("respiration", "co2"), ("ethylene", "ethylene")):
            for temperature, low, high in item[gas]:
                if model["temperature"][0] <= temperature <= model["temperature"][1]:
                    result = evaluate_rate(item["id"], temperature, rq=0.8)
                    assert result["bounds"][field] == [low, high]
                    assert result[field] == (low + high) / 2
                    assert result["o2"] == pytest.approx(result["co2"] / 0.8)
                    assert result["bounds"]["o2"] == pytest.approx([v / 0.8 for v in result["bounds"]["co2"]])
                    assert result["rq_status"] == "user-defined"


def test_default_and_explicit_one_rq_keep_distinct_provenance():
    default = evaluate_rate("apple", 10)
    explicit = evaluate_rate("apple", 10, rq=1.0)
    explicit_assumption = evaluate_rate("apple", 10, rq=1.0, rq_provenance="assumed")
    assert default["rq"] == explicit["rq"] == explicit_assumption["rq"] == 1.0
    assert default["rq_status"] == "assumed"
    assert explicit["rq_status"] == "user-defined"
    assert explicit_assumption["rq_status"] == "assumed"
    with pytest.raises(ValueError, match="fixed at 1.0"):
        evaluate_rate("apple", 10, rq=0.8, rq_provenance="assumed")
    with pytest.raises(ValueError, match="provenance"):
        evaluate_rate("apple", 10, rq=1.0, rq_provenance="published")


def test_range_rq_provenance_survives_case_parsing_and_matches_javascript():
    cases = [
        case_for("apple"),
        case_for("apple", RQ=1.0),
        case_for("apple", RQ=1.0, RQProvenance="assumed"),
    ]
    expected_status = ["assumed", "user-defined", "assumed"]
    for case, status in zip(cases, expected_status):
        result = simulate_case(case)
        assert result["rate_rows"][0]["rq_status"] == status
    for case, response, status in zip(cases, node_values("simulate", cases), expected_status):
        assert "error" not in response
        compare_numbers(response["value"], simulate_case(case))
        assert response["value"]["rate_rows"][0]["rq_status"] == status


def test_all_enabled_families_python_javascript_rate_parity():
    cases = []
    for commodity, model in ENABLED.items():
        for temperature in (*model["temperature"], sum(model["temperature"]) / 2):
            cases.append([commodity, temperature, context_for(commodity)])
            if model["family"] == "range":
                cases.append([commodity, temperature, {"rq": 0.8}])
            elif model["family"] == "mmu_arrhenius":
                cases.append([commodity, temperature, {"oxygen": 0.1, "co2": 0.05, "experimental": True}])
    for case, response in zip(cases, node_values("rate", cases)):
        assert "error" not in response
        expected = evaluate_rate(case[0], case[1], **case[2])
        compare_numbers(response["value"], expected)


@pytest.mark.parametrize("commodity", list(ENABLED))
def test_rate_case_snapshot_bounds_and_immutability(commodity):
    case = case_for(commodity)
    before = copy.deepcopy(case)
    result = simulate_case(case)
    assert case == before
    assert result["kind"] == "rates" and result["valid"] is True
    assert result["warnings"] == [] and result["stopped_at"] is None
    assert result["model"]["id"] == commodity and result["model"]["version"] == REGISTRY["version"]
    assert result["rows"][0][0] == 0
    # Rate evaluation is continuous, not a time integrator: include the exact
    # requested endpoint as well as each arbitrary profile knot.
    assert result["rows"][-1][0] == pytest.approx(case["Test_days"], abs=1e-14)
    assert len(result["rows"]) == len(result["rate_rows"]) <= 1200
    assert result["summary"]["minimum"] is None
    json.dumps(result, allow_nan=False)
    case["Commodity"] = "forged"
    assert result["params"]["Commodity"] == commodity


def test_constant_and_smooth_variable_cases_match_both_runtimes():
    cases = [case_for(commodity) for commodity in ENABLED]
    for commodity, model in ENABLED.items():
        low, high = model["temperature"]
        case = case_for(commodity, TemperatureInterpolation="smooth", TemperatureProfile=[
            {"day": 0, "temperature": low},
            {"day": 0.0004, "temperature": high},
            {"day": 0.001, "temperature": low}])
        cases.append(case)
    for case, response in zip(cases, node_values("simulate", cases)):
        assert "error" not in response
        expected = simulate_case(case)
        compare_numbers(response["value"], expected)


def test_short_packages_stopping_and_accepted_state_parity():
    cases = [case_for(commodity, ScenarioMode="exploratory", EngineeringAcknowledged=True,
                      FreeHeadspaceL=0.5, RQ=0.8, Test_days=1 / 86400)
             for commodity, model in ENABLED.items() if model["package"] == "exploratory"]
    # Start on the range model's supported lower O₂ boundary. The first proposed
    # biological step would leave air evidence and must not be accepted.
    cases.append(case_for("apple", ScenarioMode="exploratory", EngineeringAcknowledged=True,
                          FreeHeadspaceL=0.5, OxygenFraction=0.2, RQ=0.8,
                          Perforationdiamicron=0, NumberofPerfo=0))
    for case, response in zip(cases, node_values("simulate", cases)):
        assert "error" not in response
        expected = simulate_case(case)
        compare_numbers(response["value"], expected)
        assert len(expected["rows"]) <= 1200
        json.dumps(expected, allow_nan=False)
    stopped = simulate_case(cases[-1])
    assert stopped["valid"] is False and stopped["stopped_at"] == 1 / 86400
    assert stopped["rows"][-1][1] == pytest.approx(20)
    assert stopped["warnings"]


def test_exploratory_package_reports_its_unharmonized_volume_basis():
    result = simulate_case(case_for("apple", ScenarioMode="exploratory",
                                   EngineeringAcknowledged=True, FreeHeadspaceL=1,
                                   Test_days=1 / 86400))
    basis = REGISTRY["package_balance_basis"]
    assert result["model"]["package_balance_basis"] == basis
    assert basis["notice"] in result["model"]["engineering"]
    assert "reference state" in basis["notice"]
    json.dumps(result, allow_nan=False)


@pytest.mark.parametrize("commodity", ["avocado", "pineapple", "kiwifruit", "broccoli", "__proto__", "unknown", None, 1])
def test_reference_legacy_and_unknown_cannot_bypass_new_dispatcher(commodity):
    with pytest.raises(ValueError):
        evaluate_rate(commodity, 10)
    with pytest.raises(ValueError):
        simulate_case({**BASE, "Commodity": commodity})


@pytest.mark.parametrize("kwargs", [
    {"rq": 0}, {"rq": -1}, {"rq": float("nan")}, {"rq": True},
    {"oxygen": -0.1}, {"oxygen": float("inf")}, {"oxygen": True},
    {"oxygen": 0.8, "co2": 0.3}, {"co2": -0.1}, {"elapsed_h": -1},
    {"oxygen": 0.1}, {"co2": 0.01},
])
def test_invalid_or_non_air_reference_rate_inputs_rejected(kwargs):
    with pytest.raises(ValueError):
        evaluate_rate("apple", 5, **kwargs)


@pytest.mark.parametrize("commodity", ["banana", "feijoa"])
def test_published_gas_screening_and_observation_window(commodity):
    model = model_for(commodity)
    temperature = sum(model["temperature"]) / 2
    for oxygen in (0, 0.0299, 0.22):
        with pytest.raises(ValueError):
            evaluate_rate(commodity, temperature, oxygen=oxygen, experimental=True)
    with pytest.raises(ValueError):
        evaluate_rate(commodity, temperature, oxygen=0.1)
    with pytest.raises(ValueError):
        evaluate_rate(commodity, temperature, co2=0.1001, experimental=True)
    with pytest.raises(ValueError):
        evaluate_rate(commodity, temperature, elapsed_h=model["max_package_hours"] + 0.01)


@pytest.mark.parametrize("kwargs", [
    {"stage": None, "density": 1000}, {"stage": "unknown", "density": 1000},
    {"stage": "DCA4M31", "density": None}, {"stage": "DCA4M31", "density": 0},
    {"stage": "DCA4M31", "density": float("nan")},
    {"stage": "DCA4M31", "density": 1000, "oxygen": 0.1},
    {"stage": "harvest", "density": 1000},
])
def test_pear_requires_storage_scope_density_and_nominal_air(kwargs):
    with pytest.raises(ValueError):
        evaluate_rate("conference-pear", 10, **kwargs)
    valid_harvest = evaluate_rate("conference-pear", 18, stage="harvest", density=1000)
    assert valid_harvest["ethylene"] > 0


@pytest.mark.parametrize("overrides", [
    {"Wp": -1}, {"Wp": float("nan")}, {"Wp": True}, {"Test_days": 16},
    {"Test_days": 0}, {"StorageTemperature": -1}, {"StorageTemperature": float("inf")},
    {"ScenarioMode": "forged"}, {"ModelId": "banana"}, {"OxygenFraction": -0.1},
    {"RQ": 0}, {"TemperatureInterpolation": "expression"},
    {"TemperatureProfile": []},
    {"TemperatureProfile": [{"day": 0, "temperature": 5}, {"day": 0, "temperature": 10}]},
])
def test_forged_and_invalid_case_values_rejected(overrides):
    with pytest.raises(ValueError):
        simulate_case(case_for("apple", **overrides))


@pytest.mark.parametrize("overrides", [
    {"EngineeringAcknowledged": False}, {"EngineeringAcknowledged": "true"},
    {"FreeHeadspaceL": 0.01}, {"FreeHeadspaceL": float("inf")}, {"mryan": 1},
    {"mryan": -1}, {"NumberofPerfo": 1.5}, {"NumberofPerfo": 201},
    {"Perforationdiamicron": -1}, {"Perforationdiamicron": 901},
])
def test_exploratory_package_requires_explicit_engineering_and_safe_geometry(overrides):
    case = case_for("apple", ScenarioMode="exploratory", EngineeringAcknowledged=True, FreeHeadspaceL=0.5)
    case.update(overrides)
    with pytest.raises(ValueError):
        simulate_case(case)


def test_unavailable_rate_window_has_real_nulls_not_zeros():
    case = case_for("banana", StorageTemperature=5)
    result = simulate_case(case)
    assert not result["valid"] and result["warnings"] and result["stopped_at"] is None
    assert all(row[1:] == [None, None, None] for row in result["rows"])
    assert all(row["status"] == "invalid" and row["rq"] is None for row in result["rate_rows"])
    json.dumps(result, allow_nan=False)
    response = node_values("simulate", [case])[0]
    compare_numbers(response["value"], result)


def test_invalid_package_at_start_has_json_finite_summary():
    case = case_for("banana", StorageTemperature=5, ScenarioMode="exploratory",
                    EngineeringAcknowledged=True, FreeHeadspaceL=0.5)
    result = simulate_case(case)
    assert not result["valid"] and result["stopped_at"] == 0
    json.dumps(result, allow_nan=False)
    compare_numbers(node_values("simulate", [case])[0]["value"], result)


def test_untrusted_extra_model_fields_do_not_change_scientific_registry():
    case = case_for("apple", PackageScenarioMode="exploratory", package=True,
                    family="mmu_arrhenius", params={"O2": {"V_A": 1e99}})
    result = simulate_case(case)
    assert result["kind"] == "rates" and result["model"]["family"] == "range"
    assert result["model"]["source"] == model_for("apple")["source"]


def test_additive_research_evidence_is_bounded_and_does_not_change_model_capabilities():
    assert model_for("avocado")["family"] == "legacy"
    assert model_for("mango")["family"] == "range" and model_for("mango")["package"] == "exploratory"
    assert model_for("plum")["family"] == "range" and model_for("plum")["package"] == "exploratory"
    assert model_for("guava")["family"] == "reference"

    mango_low = evaluate_research_evidence("mango", 5)
    mango_high = evaluate_research_evidence("mango", 30)
    assert mango_low["estimates"] == {"o2": 14.5, "co2": 16.5, "ethylene": None}
    assert mango_high["estimates"]["o2"] == pytest.approx(59.7)
    assert mango_high["estimates"]["co2"] == pytest.approx(55)
    assert evaluate_research_evidence("mango", 4.99)["estimates"] == {"o2": None, "co2": None, "ethylene": None}

    plum_low = evaluate_research_evidence("plum", 2)
    plum_high = evaluate_research_evidence("plum", 6)
    assert plum_low["estimates"]["o2"] == [2.5, 4.8]
    assert plum_low["estimates"]["co2"] == [2.6, 4.8]
    assert plum_high["estimates"]["o2"] == [4.4, 8.0]
    assert plum_high["estimates"]["co2"] == [4.0, pytest.approx(7.3)]
    assert plum_high["estimates"]["ethylene"] is None
    assert evaluate_research_evidence("plum", 6.01)["supported"] is False

    guava = evaluate_research_evidence("guava", 11)
    assert guava["supported"] is None
    assert guava["estimates"] == {"o2": None, "co2": None, "ethylene": None}
    assert [row["temperature_c"] for row in model_for("guava")["research_evidence"]["anchors"]] == [1, 11, 21]
    assert model_for("guava")["research_evidence"]["anchors"][-1]["context"] == "Reported after 156 h."

    cases = [("mango", temperature) for temperature in (4.99, 5, 15, 30, 30.01)]
    cases += [("plum", temperature) for temperature in (1.99, 2, 4, 6, 6.01)]
    cases += [("guava", temperature) for temperature in (1, 11, 21)]
    for (commodity, temperature), javascript in zip(cases, node_evidence_values(cases)):
        compare_numbers(javascript, evaluate_research_evidence(commodity, temperature))


def test_invalid_rate_conditions_rejected_in_both_runtimes():
    cases = [
        ["unknown", 5, {}], ["avocado", 5, {}], ["pineapple", 10, {}],
        ["apple", 5, {"rq": 0}], ["apple", 5, {"rq": True}],
        ["apple", 5, {"oxygen": -0.1}], ["apple", 5, {"co2": 0.1}],
        ["banana", 15, {"oxygen": 0.1, "experimental": False}],
        ["banana", 15, {"oxygen": 0, "experimental": True}],
        ["feijoa", 10, {"oxygen": 0.03, "co2": 0.1001, "experimental": True}],
        ["conference-pear", 10, {"stage": "harvest", "density": 1000}],
        ["conference-pear", 18, {"stage": "unknown", "density": 1000}],
        ["conference-pear", 18, {"stage": "DCA4M31", "density": 0}],
    ]
    for case, response in zip(cases, node_values("rate", cases)):
        with pytest.raises(ValueError):
            evaluate_rate(case[0], case[1], **case[2])
        assert response == {"error": True}


def test_invalid_package_permissions_rejected_in_both_runtimes():
    base = case_for("apple", ScenarioMode="exploratory", EngineeringAcknowledged=True, FreeHeadspaceL=0.5)
    cases = [base | update for update in (
        {"EngineeringAcknowledged": False}, {"EngineeringAcknowledged": "true"},
        {"ModelId": "banana"}, {"RQ": 0}, {"mryan": 1},
        {"FreeHeadspaceL": 0.01}, {"NumberofPerfo": 0.5},
        {"TemperatureProfile": []},
        {"TemperatureProfile": [{"day": 0, "temperature": 5}, {"day": 0, "temperature": 10}]},
    )]
    cases.append(case_for("conference-pear", ScenarioMode="exploratory", EngineeringAcknowledged=True, FreeHeadspaceL=0.5))
    for case, response in zip(cases, node_values("simulate", cases)):
        with pytest.raises(ValueError):
            simulate_case(case)
        assert response == {"error": True}
