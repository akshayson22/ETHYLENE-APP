"""Analytical fixtures are mathematics checks, not biological observations."""
import json
from pathlib import Path
import subprocess

import pytest

from package_balance import (
    cm3_day_to_ml_hour, cm3_ethylene_day_to_ul_hour, co2_from_oxygen,
    oxygen_from_co2, rq_from_rates, step,
)


ROOT = Path(__file__).parent
STATE = {"o2": 0.209, "co2": 0.0004, "ethylene": 0.0}
RATES = {"o2": 1.0, "co2": 0.8, "ethylene": 1.0}
ARGS = [1.0, 1.0, 5.0, 0.0, 0]


def test_sealed_analytical_one_hour_units_and_no_input_mutation():
    state = STATE.copy()
    for _ in range(3600):
        state = step(state, RATES, *ARGS)
    assert state["o2"] == pytest.approx(0.208, abs=1e-12)
    assert state["co2"] == pytest.approx(0.0012, abs=1e-12)
    assert state["ethylene"] == pytest.approx(1.0, abs=1e-12)
    assert STATE == {"o2": 0.209, "co2": 0.0004, "ethylene": 0.0}


def test_one_second_source_signs_and_fraction_units():
    result = step(STATE, RATES, *ARGS)
    assert result["o2"] == pytest.approx(0.209 - 1 / 3600000)
    assert result["co2"] == pytest.approx(0.0004 + 0.8 / 3600000)
    assert result["ethylene"] == pytest.approx(1 / 3600)


def test_exchange_returns_towards_outside_without_reaction():
    state = {"o2": 0.1, "co2": 0.1, "ethylene": 10}
    result = step(state, dict.fromkeys(RATES, 0), 1, 1, 10, 100, 20)
    assert state["o2"] < result["o2"] < STATE["o2"]
    assert STATE["co2"] < result["co2"] < state["co2"]
    assert 0 < result["ethylene"] < 10
    assert step(STATE, dict.fromkeys(RATES, 0), 1, 1, 10, 100, 20) == STATE


def test_zero_count_and_diameter_are_sealed():
    assert step(STATE, RATES, 1, 1, 5, 0, 20) == step(STATE, RATES, *ARGS)
    assert step(STATE, RATES, 1, 1, 5, 100, 0) == step(STATE, RATES, *ARGS)


@pytest.mark.parametrize("args", [
    [0, 1, 5, 0, 0], [-1, 1, 5, 0, 0], [1, 0, 5, 0, 0],
    [1, 1, -1, 0, 0], [1, 1, 31, 0, 0], [1, 1, 5, -1, 0],
    [1, 1, 5, 901, 0], [1, 1, 5, 0, 201], [1, 1, 5, 0, 1.5],
    [True, 1, 5, 0, 0], [1, float("nan"), 5, 0, 0],
    [1, 1, 5, 0, 0, 0], [1, 1, 5, 0, 0, 1.01],
])
def test_invalid_engineering_parameters(args):
    with pytest.raises(ValueError):
        step(STATE, RATES, *args)


@pytest.mark.parametrize("state,rates", [
    ({}, RATES), (STATE, {}), ({**STATE, "o2": -0.01}, RATES),
    ({**STATE, "o2": 1.1}, RATES), ({**STATE, "o2": 0.8, "co2": 0.3}, RATES),
    ({**STATE, "ethylene": -1}, RATES), (STATE, {**RATES, "co2": -1}),
    (STATE, {**RATES, "ethylene": float("inf")}),
])
def test_invalid_gas_states_and_rates(state, rates):
    with pytest.raises(ValueError):
        step(state, rates, *ARGS)


def test_infeasible_result_is_rejected_not_clamped():
    with pytest.raises(ValueError):
        step({**STATE, "o2": 0}, RATES, *ARGS)
    with pytest.raises(ValueError):
        step(STATE, {**RATES, "co2": 1e12}, *ARGS)


def test_rq_and_daily_conversions():
    assert oxygen_from_co2(10, 0.8) == 12.5
    assert co2_from_oxygen(10, 1.2) == 12
    assert rq_from_rates(10, 8) == 0.8
    assert rq_from_rates(0, 8) is None
    assert cm3_day_to_ml_hour(24) == 1
    assert cm3_ethylene_day_to_ul_hour(24) == 1000
    for rq in [0, -1, float("nan"), float("inf")]:
        with pytest.raises(ValueError):
            oxygen_from_co2(10, rq)
        with pytest.raises(ValueError):
            co2_from_oxygen(10, rq)


def test_javascript_python_steps_match():
    cases = [[STATE, RATES, *ARGS],
             [{"o2": 0.1, "co2": 0.04, "ethylene": 3}, RATES, 2, 0.5, 30, 900, 200],
             [STATE, RATES, 0.25, 2, 15, 100, 10, 0.5]]
    script = "const b=require('./static/js/package-balance.js');let s='';process.stdin.on('data',v=>s+=v);process.stdin.on('end',()=>console.log(JSON.stringify(JSON.parse(s).map(args=>b.advance(...args)))));"
    completed = subprocess.run(["node", "-e", script], input=json.dumps(cases),
                               text=True, capture_output=True, check=True, cwd=ROOT, timeout=10)
    for args, actual in zip(cases, json.loads(completed.stdout)):
        assert actual == pytest.approx(step(*args), rel=1e-12, abs=1e-14)


def test_helpers_reject_nonfinite_derived_results():
    for calculation in [lambda: rq_from_rates(1e-300, 1e300),
                        lambda: oxygen_from_co2(1e300, 1e-300),
                        lambda: co2_from_oxygen(1e300, 1e300),
                        lambda: cm3_ethylene_day_to_ul_hour(1e308)]:
        with pytest.raises(ValueError):
            calculation()


def test_javascript_guards_and_unit_helpers():
    script = """
const assert=require('node:assert/strict'),b=require('./static/js/package-balance.js');
const state={o2:.209,co2:.0004,ethylene:0},rates={o2:1,co2:.8,ethylene:1};
for(const args of [[state,rates,0,1,5,0,0],[{},rates,1,1,5,0,0],
 [{...state,o2:0},rates,1,1,5,0,0],[state,rates,1,1,5,0,1.5],
 [state,rates,1,1,5,0,0,2],[state,{...rates,o2:NaN},1,1,5,0,0]])
 assert.throws(()=>b.advance(...args),RangeError);
assert.equal(b.rqFromRates(0,8),null);assert.equal(b.rqFromRates(10,8),.8);
assert.equal(b.oxygenFromCo2(10,.8),12.5);assert.equal(b.co2FromOxygen(10,1.2),12);
assert.equal(b.cm3DayToMlHour(24),1);assert.equal(b.cm3EthyleneDayToUlHour(24),1000);
for(const rq of [0,-1,NaN,Infinity])assert.throws(()=>b.oxygenFromCo2(1,rq));
assert.throws(()=>b.rqFromRates(1e-300,1e300));
assert.throws(()=>b.co2FromOxygen(1e300,1e300));
assert.throws(()=>b.cm3EthyleneDayToUlHour(1e308));
console.log('PASS package balance guards, units and RQ');
"""
    completed = subprocess.run(["node", "-e", script], text=True, capture_output=True,
                               check=True, cwd=ROOT, timeout=10)
    assert "PASS" in completed.stdout
