"""Cross-language contracts: the local worker must match the published Python model."""
import json
from pathlib import Path
import subprocess

import numpy as np
import pytest

from calculations import interpolate_temperature, run_simulation, temperature_slopes
from presentation import PARAMETERS, parse_parameters, summarize

ROOT = Path(__file__).parent
BASE = {field["name"]: field["default"] for field in PARAMETERS}


@pytest.mark.parametrize("overrides", [
    {"Test_days": 0.001, "mryan": 1},
    {"Test_days": 0.25, "mryan": 0},
    {"Test_days": 0.25, "mryan": 0.0001},
    {"Test_days": 0.25, "mryan": 5},
    {"Test_days": 5, "mryan": 0},
    {"Test_days": 0.25, "Perforationdiamicron": 0, "NumberofPerfo": 0, "mryan": 1},
    {"Test_days": 0.5, "StorageTemperature": 30, "Wp": 2, "Vl": 3, "mryan": 0.01},
    {"Test_days": 0.25, "TemperatureProfile": [{"day": 0, "temperature": 8}, {"day": 0.1, "temperature": 20}, {"day": 0.25, "temperature": 4}], "mryan": 0.0001},
    {"Test_days": 0.1, "StorageTemperature": 8, "TemperatureProfile": [{"day": 0, "temperature": 8}, {"day": 0.1, "temperature": 8}], "mryan": 1},
    {"Test_days": 0.25, "TemperatureInterpolation": "smooth", "TemperatureProfile": [{"day": 0, "temperature": 8}, {"day": 0.04, "temperature": 8}, {"day": 0.1, "temperature": 23}, {"day": 0.15, "temperature": 8}, {"day": 0.25, "temperature": 8}], "mryan": 0.0001},
    {"Test_days": 0.01, "TemperatureInterpolation": "smooth", "TemperatureProfile": [{"day": 0, "temperature": 8}, {"day": 0.01, "temperature": 20}], "mryan": 1},
    {"Test_days": 0.15, "TemperatureInterpolation": "smooth", "TemperatureProfile": [{"day": i / 1000, "temperature": 8 if i % 2 == 0 else 20} for i in range(151)], "mryan": 0},
])
def test_worker_matches_python_reference(overrides):
    params = {**BASE, **overrides}
    code = "const {simulate}=require('./static/js/simulation-worker.js');let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{let p=JSON.parse(s);console.log(JSON.stringify(simulate(p,require('./static/parameters.json'))));});"
    completed = subprocess.run(["node", "-e", code], input=json.dumps(params), text=True, capture_output=True, check=True, cwd=ROOT, timeout=30)
    actual = json.loads(completed.stdout)
    expected = run_simulation(params)
    assert not expected["errors"]
    expected_summary = summarize(expected, params)
    indices = np.rint(np.array([row[0] for row in actual["rows"]]) * 86400 - 1).astype(int)
    assert len(actual["rows"]) <= 1200
    assert indices[0] == 0 and indices[-1] == len(expected["TimesInDays"]) - 1
    for column, key in enumerate(("TimesInDays", "Oxy_pct", "CO2_pct", "FinalEthy_ppm")):
        np.testing.assert_allclose(np.array(actual["rows"])[:, column], expected[key][indices], rtol=1e-8, atol=1e-8)
    for actual_gas, expected_gas in zip(actual["summary"]["gases"], expected_summary["gases"]):
        for key in ("end", "min", "max", "auc_hours", "mean", "tail_range"):
            assert actual_gas[key] == pytest.approx(expected_gas[key], rel=1e-8, abs=1e-8)
        assert actual_gas["settled"] == expected_gas["settled"]
    for key in ("capacity", "remaining", "exhausted_day"):
        assert actual["summary"]["scavenger"][key] == pytest.approx(expected_summary["scavenger"][key], rel=1e-8, abs=1e-8) if expected_summary["scavenger"][key] is not None else actual["summary"]["scavenger"][key] is None
    assert actual["summary"]["end_rates"] == pytest.approx(expected["end_rates"], rel=1e-8)


@pytest.mark.parametrize("field,value", [("Wp", float("nan")), ("Vl", float("inf")), ("Vl", 1e308), ("Test_days", 16), ("NumberofPerfo", 1.5)])
def test_invalid_values_rejected_before_computation(field, value):
    with pytest.raises(ValueError):
        parse_parameters({**BASE, field: value})


def test_headspace_validation_and_short_window_not_equilibrium():
    with pytest.raises(ValueError, match="Headspace"):
        parse_parameters({**BASE, "Vl": BASE["Wp"]})
    params = {**BASE, "Test_days": 0.001}
    result = summarize(run_simulation(params), params)
    assert not any(gas["settled"] for gas in result["gases"])


@pytest.mark.parametrize("mode", ["linear", "smooth"])
def test_constant_temperature_profile_preserves_reference(mode):
    params = {**BASE, "Test_days": 0.01, "mryan": 0.5}
    flat = run_simulation(params)
    profiled = run_simulation({**params, "TemperatureInterpolation": mode, "TemperatureProfile": [{"day": 0, "temperature": params["StorageTemperature"]}, {"day": 0.004, "temperature": params["StorageTemperature"]}, {"day": 0.01, "temperature": params["StorageTemperature"]}]})
    for key in ("Oxy_pct", "CO2_pct", "FinalEthy_ppm"):
        np.testing.assert_allclose(flat[key], profiled[key], rtol=1e-12, atol=1e-12)


@pytest.mark.parametrize("profile", [[], [{"day": 0, "temperature": 8}], [{"day": 0, "temperature": 8}, {"day": 1, "temperature": 31}], [{"day": 0.1, "temperature": 8}, {"day": 1, "temperature": 8}], [{"day": 0, "temperature": 8}, {"day": 0, "temperature": 4}], [{"day": 0, "temperature": 8}, {"day": 1, "temperature": float("nan")}], [None, None]])
def test_profile_validation(profile):
    with pytest.raises(ValueError):
        parse_parameters({**BASE, "Test_days": 1, "TemperatureProfile": profile})


def test_profile_json_and_density_validation():
    valid = [{"day": 0, "temperature": 8}, {"day": 1, "temperature": 8}]
    assert parse_parameters({**BASE, "Test_days": 1, "TemperatureProfile": json.dumps(valid)})["TemperatureProfile"] == valid
    for density in (0, 11, 1.5):
        with pytest.raises(ValueError):
            parse_parameters({**BASE, "TemperaturePointsPerDay": density})
    for raw in ("invalid", "[" * 20001):
        with pytest.raises(ValueError):
            parse_parameters({**BASE, "TemperatureProfile": raw})
    with pytest.raises(ValueError):
        parse_parameters({**BASE, "TemperatureProfile": [{"day": day / 151, "temperature": 8} for day in range(152)]})


def test_model_rate_units_and_temperature_response():
    from calculations import production_rates
    cold, warm = production_rates(8), production_rates(20)
    assert cold["respiration_co2_ml_kg_h"] == pytest.approx(cold["oxygen_consumption_ml_kg_h"] * 0.85)
    assert warm["respiration_co2_ml_kg_h"] > cold["respiration_co2_ml_kg_h"] > 0
    assert warm["ethylene_production_ul_kg_h"] > cold["ethylene_production_ul_kg_h"] > 0


@pytest.mark.parametrize("profile", [
    [{"day": 0, "temperature": 8}, {"day": 1.15, "temperature": 20}],
    [{"day": 0, "temperature": 8}, {"day": 0.5, "temperature": 8}, {"day": 1.15, "temperature": 8}],
    [{"day": 0, "temperature": 0}, {"day": 0.5, "temperature": 8}, {"day": 1.15, "temperature": 30}],
    [{"day": 0, "temperature": 30}, {"day": 0.5, "temperature": 8}, {"day": 1.15, "temperature": 0}],
    [{"day": 0, "temperature": 0}, {"day": 0.5, "temperature": 8}, {"day": 1, "temperature": 8}, {"day": 1.15, "temperature": 30}],
    [{"day": 0, "temperature": 0}, {"day": 0.1, "temperature": 30}, {"day": 1.15, "temperature": 0}],
    [{"day": 0, "temperature": 0}, {"day": 1, "temperature": 1}, {"day": 1.001, "temperature": 0}],
    [{"day": 0, "temperature": 0}, {"day": 0.001, "temperature": 1}, {"day": 1.001, "temperature": 0}],
])
def test_smooth_profile_passes_knots_without_overshoot_and_matches_javascript(profile):
    days = np.unique(np.concatenate((np.linspace(-0.1, profile[-1]["day"] + 0.1, 2001), [point["day"] for point in profile])))
    result = interpolate_temperature(profile, days, "smooth")
    np.testing.assert_array_equal(interpolate_temperature(profile, [point["day"] for point in profile], "smooth"), [point["temperature"] for point in profile])
    for first, last in zip(profile, profile[1:]):
        segment = result[(days >= first["day"]) & (days <= last["day"])]
        assert np.min(segment) >= min(first["temperature"], last["temperature"])
        assert np.max(segment) <= max(first["temperature"], last["temperature"])
    assert result[0] == profile[0]["temperature"] and result[-1] == profile[-1]["temperature"]
    code = "const {prepare}=require('./static/js/temperature-interpolation.js');let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{let p=JSON.parse(s),c=prepare(p.profile,'smooth');console.log(JSON.stringify({values:p.days.map(d=>c.at(d)),slopes:c.slopes}));});"
    completed = subprocess.run(["node", "-e", code], input=json.dumps({"profile": profile, "days": days.tolist()}), text=True, capture_output=True, check=True, cwd=ROOT, timeout=30)
    actual = json.loads(completed.stdout)
    np.testing.assert_allclose(actual["values"], result, rtol=1e-12, atol=1e-12)
    np.testing.assert_allclose(actual["slopes"], temperature_slopes(profile), rtol=1e-12, atol=1e-12)


def test_linear_mode_is_backward_compatible_and_bad_modes_rejected():
    profile = [{"day": 0, "temperature": 8}, {"day": 0.1, "temperature": 23}, {"day": 0.25, "temperature": 4}]
    days = np.linspace(0, 0.25, 100)
    np.testing.assert_array_equal(interpolate_temperature(profile, days), np.interp(days, [0, 0.1, 0.25], [8, 23, 4]))
    for mode in ("spline", "", None):
        with pytest.raises(ValueError, match="interpolation"):
            parse_parameters({**BASE, "TemperatureInterpolation": mode})
        with pytest.raises(ValueError, match="interpolation"):
            interpolate_temperature(profile, days, mode)
