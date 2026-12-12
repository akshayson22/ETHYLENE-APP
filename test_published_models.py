"""Equation/units verification, not new biological validation or fitting.

Fixed coefficient fixtures transcribe original publication tables. Numerical
anchors below are independent equation calculations, not experimental fruit lots.
"""
import copy
import json
import math
from pathlib import Path
import subprocess

import pytest

from published_models import evaluate_published

ROOT = Path(__file__).parent


def coefficients(v, ev, km, ekm, ki=None, eki=None):
    result = {"V_A": v, "V_Ea_kJ": ev, "Km_A": km, "Km_Ea_kJ": ekm}
    if ki is not None:
        result.update(Ki_A=ki, Ki_Ea_kJ=eki)
    return result


FEIJOA = {"family": "mmu_arrhenius", "params": {
    "O2": coefficients(9.60e15, 68.51, 7.09e10, 65.07, 5.27e11, 70.92),
    "CO2": coefficients(3.59e14, 60.43, 2.99e7, 46.76, 7.60e14, 88.15),
    "C2H4": coefficients(2.56e7, 43.20, 1.13, 7.02),
}}
BANANA = {"family": "mmu_arrhenius", "params": {
    "O2": coefficients(1e14, 58.14, 2.15e10, 62.58, 1.13e12, 72.87),
    "CO2": coefficients(3.3e16, 72.41, 2.68e15, 91.96, 1.2e13, 78.17),
    "C2H4": coefficients(1.54e23, 132.58, 1950, 21.63),
}}
PEAR = {"family": "pear_static", "params": {
    "stages": {"harvest": [47.1, 0.82], "DCA4M31": [59.6, 116.7],
               "DCA8M": [58.5, 116.2], "COBB": [85.1, 315]},
    "Ea_O2_J": 90600, "Ea_Eth_J": 79900, "Ea_ferm_J": 58900,
    "Km_O2_mol_m3": 0.184, "Km_Eth_mol_m3": 0.204,
    "Km_ferm_mol_m3": 0.0046, "Vferm_umol_m3_s": 47.82,
    "P_O2_m_s": 6.74e-7, "area_volume_m_inv": 93.3,
    "Tref_K": 283.15, "RQox": 1,
}}


def test_analytical_mmu_units_and_inhibition():
    model = {"family": "mmu_arrhenius", "params": {
        gas: coefficients(24, 0, 1, 0, 1, 0) for gas in ("O2", "CO2", "C2H4")}}
    rates = evaluate_published(model, 10, 0.5, 0)
    assert rates == pytest.approx({"o2": 1 / 3, "co2": 1 / 3, "ethylene": 1000 / 3})
    inhibited = evaluate_published(model, 10, 0.5, 0.1)
    assert inhibited["o2"] == pytest.approx(0.5 / 1.55)
    assert inhibited["ethylene"] == rates["ethylene"]
    assert evaluate_published(model, 10, 0, 0) == {"o2": 0, "co2": 0, "ethylene": 0}


@pytest.mark.parametrize("model,temperatures", [(FEIJOA, [6, 24]), (BANANA, [12, 25])])
def test_published_arrhenius_tables_against_independent_formula(model, temperatures):
    for temperature in temperatures:
        actual = evaluate_published(model, temperature, 0.2, 0.01)
        for gas, field in (("O2", "o2"), ("CO2", "co2"), ("C2H4", "ethylene")):
            p = model["params"][gas]
            constants = {key: p[f"{key}_A"] * math.exp(-p[f"{key}_Ea_kJ"] * 1000 / (8.314462618 * (temperature + 273.15)))
                         for key in (["V", "Km"] if gas == "C2H4" else ["V", "Km", "Ki"])}
            denominator = constants["Km"] + 0.2 * (1 if gas == "C2H4" else 1 + 0.01 / constants["Ki"])
            native = constants["V"] * 0.2 / denominator
            assert actual[field] == pytest.approx(native / 24 * (1000 if gas == "C2H4" else 1), rel=1e-12)


def test_pear_numeric_anchor_and_density_conversion():
    # 10 °C, 20.95% O₂, 101325 Pa. Density 1000 is a synthetic user input,
    # not a claimed measured density of Conference pears.
    actual = evaluate_published(PEAR, 10, 0.2095, 0, "harvest", 1000)
    assert actual == pytest.approx({"o2": 3.717932116571926,
                                   "co2": 3.7200735576670643,
                                   "ethylene": 0.06457581304054731}, rel=1e-10)
    doubled_density = evaluate_published(PEAR, 10, 0.2095, 0, "harvest", 2000)
    assert doubled_density == pytest.approx({key: value / 2 for key, value in actual.items()}, rel=1e-12)


def test_pear_published_oxygen_balance_has_no_added_ethylene_sink():
    modified = copy.deepcopy(PEAR)
    modified["params"]["stages"]["harvest"][1] *= 100
    before = evaluate_published(PEAR, 18, 0.2095, 0, "harvest", 1000)
    after = evaluate_published(modified, 18, 0.2095, 0, "harvest", 1000)
    assert before["o2"] == after["o2"] and before["co2"] == after["co2"]
    assert after["ethylene"] == pytest.approx(before["ethylene"] * 100)
    anoxic = evaluate_published(PEAR, 18, 0, 0, "harvest", 1000)
    assert anoxic["o2"] == 0 and anoxic["ethylene"] == 0 and anoxic["co2"] > 0


def test_javascript_python_equation_parity():
    cases = []
    for model, temperatures in ((FEIJOA, [6, 10, 17, 24]), (BANANA, [12, 15, 20, 25])):
        for temperature in temperatures:
            for oxygen, co2 in ((0, 0), (0.03, 0.1), (0.2095, 0.0004)):
                cases.append([model, temperature, oxygen, co2, None, None])
    for temperature in (0, 10, 18):
        for stage in PEAR["params"]["stages"]:
            cases.append([PEAR, temperature, 0.2095, 0, stage, 900])
    code = "const {evaluatePublished}=require('./static/js/published-models.js');let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>console.log(JSON.stringify(JSON.parse(s).map(c=>evaluatePublished(...c)))));"
    process = subprocess.run(["node", "-e", code], input=json.dumps(cases), text=True, capture_output=True, check=True, cwd=ROOT, timeout=30)
    actual = json.loads(process.stdout)
    for case, values in zip(cases, actual):
        expected = evaluate_published(*case)
        for key in expected:
            assert values[key] == pytest.approx(expected[key], rel=1e-9, abs=1e-10)


@pytest.mark.parametrize("args", [
    (None, 5, 0.21, 0), ({"family": "arbitrary"}, 5, 0.21, 0),
    (FEIJOA, -273.15, 0.21, 0), (FEIJOA, float("nan"), 0.21, 0),
    (FEIJOA, 5, True, 0), (FEIJOA, 5, -0.1, 0), (FEIJOA, 5, 0.9, 0.2),
    (PEAR, 10, 0.21, 0, None, 1000), (PEAR, 10, 0.21, 0, "wrong", 1000),
    (PEAR, 10, 0.21, 0, "harvest", None), (PEAR, 10, 0.21, 0, "harvest", 0),
    (PEAR, 10, 0.21, 0, "harvest", -100), (PEAR, 10, 0.21, 0, "harvest", float("inf")),
])
def test_invalid_kernel_inputs_are_rejected(args):
    with pytest.raises(ValueError):
        evaluate_published(*args)


@pytest.mark.parametrize("path,value", [("V_A", 0), ("Km_A", -1), ("Ki_A", float("nan")), ("V_Ea_kJ", -1)])
def test_invalid_published_coefficients_are_rejected(path, value):
    model = copy.deepcopy(FEIJOA)
    model["params"]["O2"][path] = value
    with pytest.raises(ValueError):
        evaluate_published(model, 10, 0.21, 0)


def test_missing_underflow_overflow_and_stage_parameters_are_rejected():
    for model in ({"family": "mmu_arrhenius", "params": None},
                  {"family": "pear_static", "params": {"stages": {"harvest": [1]}}}):
        with pytest.raises(ValueError):
            evaluate_published(model, 10, 0.21, 0, "harvest", 1000)
    model = copy.deepcopy(FEIJOA)
    model["params"]["O2"]["V_Ea_kJ"] = 1e308
    with pytest.raises(ValueError):
        evaluate_published(model, 10, 0.21, 0)
    model = copy.deepcopy(PEAR)
    model["params"]["Ea_O2_J"] = 1e308
    with pytest.raises(ValueError):
        evaluate_published(model, 30, 0.21, 0, "harvest", 1000)
