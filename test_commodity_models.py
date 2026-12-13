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

from commodity_models import CATALOG, REGISTRY, evaluate_rate, evaluate_research_evidence, model_for, parse_case, simulate_case
from package_balance import combined_conductance, film_conductance, step_with_variable_headspace

ROOT = Path(__file__).parent
ENABLED = {key: model for key, model in REGISTRY["models"].items()
           if model["family"] not in ("legacy", "reference")}
BASE = {"Wp": 0.5, "StorageTemperature": 5, "Test_days": 0.001,
        "Perforationdiamicron": 100, "NumberofPerfo": 20, "mryan": 0,
        "ScenarioMode": "rates"}


def test_picker_evidence_threshold():
    from commodity_models import DATA, SELECTABLE, eligible_for_picker

    assert len(SELECTABLE) == 14
    model, item = model_for("apple"), DATA["apple"]
    assert eligible_for_picker(model, item)
    assert not eligible_for_picker(model | {"source": ""}, item)
    for gas in ("respiration", "ethylene"):
        for bad in ([], [[0, 1, 2]], [[0, 1, 2], [5, 1, 2]],
                    [[0, 1, 2], [20, 2, 1]], [[0, 1, 2], [20, 1, math.nan]]):
            assert not eligible_for_picker(model, item | {gas: bad})


@pytest.mark.parametrize("film", ["PP", "LDPE", "HDPE", "Other"])
def test_common_package_only_changes_biology(film):
    custom = dict(FilmArea=.09, ThicknessMM=.03, OxygenP=70, CarbonP=250, EthyleneP=80)
    cases = [case_for(key, StorageTemperature=15, ScenarioMode="exploratory", PackageBasis="shared",
                      FilmMaterial=film, FreeHeadspaceL=1, EngineeringAcknowledged=True,
                      **(custom if film in ("HDPE", "Other") else {}))
             for key in ("avocado", "banana", "feijoa", "conference-pear")]
    transport = None
    for params, js in zip(cases, node_values("simulate", cases)):
        result = simulate_case(parse_case(params))
        assert result["valid"] and js["value"]["valid"]
        actual = result["model"]["package_transport"]
        assert actual == js["value"]["model"]["package_transport"]
        if transport is not None:
            assert transport == actual
        transport = actual
        for a, b in zip(result["rows"], js["value"]["rows"], strict=True):
            assert a == pytest.approx(b, rel=1e-8, abs=1e-10)


def test_shared_rejects_missing_film_or_air_only_data():
    cases = [case_for(key, ScenarioMode="exploratory", PackageBasis="shared", FilmMaterial=film,
                      FreeHeadspaceL=1, EngineeringAcknowledged=True)
             for key, film in (("banana", "HDPE"), ("apple", "PP"))]
    for case, js in zip(cases, node_values("simulate", cases)):
        with pytest.raises(ValueError):
            simulate_case(case)
        assert js["error"]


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
    for case, response in zip(cases, node_values("simulate", cases)):
        with pytest.raises(ValueError):
            simulate_case(case)
        assert response == {"error": True}


def test_published_package_settings_parse_and_run_in_both_runtimes():
    cases = []
    for commodity, preset_name in (("banana", "banana-pp"), ("banana", "banana-ldpe"),
                                   ("feijoa", "feijoa-pp"), ("feijoa", "feijoa-ldpe")):
        preset = REGISTRY["models"][commodity]["package_presets"][preset_name]
        cases.append(case_for(commodity, ScenarioMode="exploratory", EngineeringAcknowledged=True,
                              Wp=preset["Wp"], Test_days=300 / 86400,
                              StorageTemperature=preset["StorageTemperature"],
                              Perforationdiamicron=preset["Perforationdiamicron"],
                              NumberofPerfo=preset["NumberofPerfo"],
                              FreeHeadspaceL=preset["FreeHeadspaceL"],
                              OxygenFraction=preset["OxygenFraction"],
                              CO2Fraction=preset["CO2Fraction"],
                              FilmMaterial=preset["FilmMaterial"]))

    parsed = [parse_case(case) for case in cases]
    assert [case["FilmMaterial"] for case in parsed] == ["PP", "LDPE", "PP", "LDPE"]
    assert parsed[0]["NitrogenFilmPermeabilityRatio"] == pytest.approx(1 / 4.3)
    assert parsed[1]["NitrogenFilmPermeabilityRatio"] == pytest.approx(1 / 3.1)
    assert "NitrogenFilmPermeabilityRatio" not in parsed[2]
    assert "NitrogenFilmPermeabilityRatio" not in parsed[3]
    javascript = node_values("simulate", parsed)
    for case, js_result in zip(parsed, javascript):
        python_result = simulate_case(case)
        assert python_result["kind"] == js_result["value"]["kind"] == "package"
        assert python_result["valid"] is js_result["value"]["valid"] is True
        assert python_result["stopped_at"] is js_result["value"]["stopped_at"] is None
        assert len(python_result["rows"]) == len(js_result["value"]["rows"])
        for python_row, js_row in zip(python_result["rows"], js_result["value"]["rows"]):
            assert python_row == pytest.approx(js_row, rel=1e-9, abs=1e-10)
        assert python_result["summary"]["end_headspace_l"] == pytest.approx(
            js_result["value"]["summary"]["end_headspace_l"], rel=1e-9, abs=1e-10)


@pytest.mark.parametrize("preset_id", ["banana-pp", "banana-ldpe", "feijoa-pp", "feijoa-ldpe"])
def test_eight_day_package_parity(preset_id):
    commodity = preset_id.split("-")[0]
    preset = model_for(commodity)["package_presets"][preset_id]
    case = parse_case(case_for(commodity, **preset, ScenarioMode="exploratory", EngineeringAcknowledged=True))
    browser = node_values("simulate", [case])[0]["value"]
    print(preset_id, browser["rows"][-1], browser["warnings"], flush=True)
    server = simulate_case(case)
    if preset_id == "feijoa-pp":
        assert not browser["valid"] and "screening" in browser["warnings"][-1]
        assert browser["rows"][-1][0] == pytest.approx(0.84015, abs=1e-5)
        assert browser["rows"][-1][1] == pytest.approx(3, abs=.001)
    else:
        assert browser["valid"] and browser["rows"][-1][0] == pytest.approx(8)
    assert server["valid"] == browser["valid"] and len(server["rows"]) == len(browser["rows"])
    for row, expected in zip(server["rows"], browser["rows"]):
        assert row == pytest.approx(expected, rel=1e-8, abs=1e-9)


@pytest.mark.parametrize("film_key", ["banana_map_12c", "feijoa_map_12c"])
@pytest.mark.parametrize("material", ["PP", "LDPE"])
def test_hole_law_is_independent_of_crop(film_key, material):
    data = REGISTRY["package_transports"][film_key]
    film = film_conductance(data, material)
    assert combined_conductance(data, material, 12, 100, 0) == film
    cold = combined_conductance(data, material, 12, 100, 2, .25)
    warm = combined_conductance(data, material, 20, 100, 2)
    oxygen = 3600 * 2 * math.pi * .01 ** 2 / 4 * 1.00909e-5 * 285.15 ** 1.724 / .01
    assert cold["o2"] == pytest.approx(film["o2"] + oxygen)
    assert cold["co2"] == pytest.approx(film["co2"] + 3 * oxygen)
    assert cold["nitrogen"] == pytest.approx(.25 * film["o2"] + oxygen)
    for gas in ("o2", "co2", "ethylene"):
        assert warm[gas] > cold[gas] > film[gas]


def test_film_pressure_and_transport_validation():
    transport = REGISTRY["package_transports"]["banana_map_12c"]
    assert film_conductance(transport, "PP")["o2"] == pytest.approx(55.3 * .08 * .74 / .025 / 24)
    for bad in [None, {}, transport | {"materials": {"PP": {"thickness_mm": .025}}},
                transport | {"pressure_atm": 0}]:
        with pytest.raises(ValueError):
            film_conductance(bad, "PP")
    for mode in ["flexible", "vented", "unsupported"]:
        case = case_for("banana", ScenarioMode="exploratory", HeadspaceMode=mode,
                        EngineeringAcknowledged=True, FreeHeadspaceL=1)
        if mode == "unsupported":
            with pytest.raises(ValueError):
                simulate_case(parse_case(case))
            assert node_values("simulate", [case])[0]["error"]
            continue
        server = simulate_case(parse_case(case))
        browser = node_values("simulate", [case])[0]["value"]
        assert server["rows"][-1] == pytest.approx(browser["rows"][-1])
        assert (abs(server["summary"]["end_headspace_l"] - 1) < 1e-10) == (mode == "vented")


def test_banana_nitrogen_film_and_perforation_transport_are_separate():
    transport = copy.deepcopy(REGISTRY["package_transports"]["banana_map_12c"])
    rates = {"o2": 0.0, "co2": 0.0, "ethylene": 0.0}
    state = {"o2": 0.10, "co2": 0.01, "ethylene": 0.0}

    # With no perforations, changing the film ratio changes N2 exchange.
    film_only = step_with_variable_headspace(
        state, rates, 0.2, 1.0, 12, 0, 0, transport, "PP", 0.1)
    film_only_slower_n2 = step_with_variable_headspace(
        state, rates, 0.2, 1.0, 12, 0, 0, transport, "PP", 0.9)
    assert abs(film_only["headspace_l"] - film_only_slower_n2["headspace_l"]) > 1e-9

    # With film removed, the N2 perforation approximation is independent of
    # the film-ratio control; a change in that UI value cannot alter hole flow.
    for material in transport["materials"].values():
        material["permeability_cm3_mm_m2_day_atm"] = {
            key: 0.0 for key in material["permeability_cm3_mm_m2_day_atm"]
        }
    holes_a = step_with_variable_headspace(
        state, rates, 0.2, 1.0, 12, 280, 1, transport, "PP", 0.1)
    holes_b = step_with_variable_headspace(
        state, rates, 0.2, 1.0, 12, 280, 1, transport, "PP", 0.9)
    assert holes_a == pytest.approx(holes_b, rel=1e-12, abs=1e-12)


def test_conference_pear_has_scoped_exploratory_package_mode():
    case = case_for("conference-pear", ScenarioMode="exploratory", EngineeringAcknowledged=True,
                    FreeHeadspaceL=0.5, Test_days=300 / 86400)
    python_result = simulate_case(case)
    javascript = node_values("simulate", [case])[0]["value"]
    assert python_result["kind"] == javascript["kind"] == "package"
    assert python_result["valid"] is javascript["valid"] is True
    assert python_result["rows"][-1] == pytest.approx(javascript["rows"][-1], rel=1e-9, abs=1e-10)


def test_package_mode_uses_separate_published_package_horizon():
    for commodity, hours in (("banana", 192), ("feijoa", 192)):
        model = model_for(commodity)
        assert model["max_package_hours"] < hours
        assert model["package_validation_hours"] == hours
        last_rate = evaluate_rate(commodity, 12, oxygen=0.1, co2=0.01,
                                  elapsed_h=hours, experimental=True, package_mode=True)
        assert all(math.isfinite(last_rate[key]) for key in ("o2", "co2", "ethylene"))
        with pytest.raises(ValueError, match="published package-use window"):
            evaluate_rate(commodity, 12, oxygen=0.1, co2=0.01,
                          elapsed_h=hours + 0.01, experimental=True, package_mode=True)
