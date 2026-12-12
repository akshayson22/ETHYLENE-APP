"""One-second exploratory engineering balance for non-legacy commodity rates.

This module does not supply biological kinetics, fruit density or scavenging.
Callers must enforce the selected physiological model's domain before each step.
The legacy avocado solver deliberately does not call this implementation.
"""
import math
from collections.abc import Mapping
from numbers import Real


OUTSIDE = {"o2": 0.209, "co2": 0.0004, "ethylene": 0.0}


def _number(value, label, minimum=0.0, maximum=None, positive=False):
    if (isinstance(value, bool) or not isinstance(value, Real)
            or not math.isfinite(value) or value < minimum
            or (maximum is not None and value > maximum)
            or (positive and value <= 0)):
        raise ValueError(f"Invalid {label}.")
    return float(value)


def _gas_values(values, label, fractions=False):
    if not isinstance(values, Mapping) or not all(key in values for key in OUTSIDE):
        raise ValueError(f"Invalid {label}: require o2, co2 and ethylene.")
    result = {key: _number(values[key], f"{label} {key}",
                           maximum=1.0 if fractions and key != "ethylene" else None)
              for key in OUTSIDE}
    if fractions and result["o2"] + result["co2"] > 1:
        raise ValueError("Oxygen and carbon dioxide fractions exceed one.")
    return result


def _transport(temperature_c, diameter_um, perforations):
    """Existing perforation engineering coefficients, in mL/hour.

    Geometry and temperature laws match the existing implementation; using these
    engineering laws is not a new commodity's experimental package validation.
    """
    if diameter_um == 0 or perforations == 0:
        return {key: 0.0 for key in OUTSIDE}
    kelvin = temperature_c + 273.15
    diameter_cm = diameter_um / 10000.0
    area = 0.78539816339 * diameter_cm ** 2
    oxygen = perforations * (kelvin ** 1.724 * 1.00909e-5 / diameter_cm) * area * 3600
    ethylene = perforations * (
        0.04 * 7.2 + 2.4382e-6 * kelvin ** 1.81
        / (7.2 ** 0.05 * 0.003 ** 0.25 * diameter_cm ** 0.8)
    ) * area * 3600
    return {"o2": oxygen, "co2": 3 * oxygen, "ethylene": ethylene}


def step(state, rates, mass_kg, headspace_l, temperature_c, diameter_um,
         perforations, seconds=1):
    """Advance fractions O₂/CO₂ and ppm ethylene without silently clamping.

    Rates: O₂/CO₂ mL kg⁻¹ h⁻¹, ethylene µL kg⁻¹ h⁻¹. Headspace is explicitly
    supplied in litres, not inferred from avocado displacement. Fractions use
    mL/(1000*L), whereas µL/L is directly ppm. The exploratory convention treats
    biological gas volumes as volumes at the current modeled temperature and
    assumed 101.325 kPa; source-reference states are not harmonized. All rates
    act over seconds/3600 h.
    """
    current = _gas_values(state, "state", fractions=True)
    biological = _gas_values(rates, "rates")
    mass = _number(mass_kg, "produce mass", positive=True)
    volume = _number(headspace_l, "free headspace", positive=True)
    temperature = _number(temperature_c, "temperature", maximum=30)
    diameter = _number(diameter_um, "perforation diameter", maximum=900)
    count = _number(perforations, "perforation count", maximum=200)
    if not count.is_integer():
        raise ValueError("Perforation count must be an integer.")
    dt = _number(seconds, "step seconds", maximum=1, positive=True) / 3600
    transmission = _transport(temperature, diameter, count)
    next_state = {
        "o2": current["o2"] + (
            -mass * biological["o2"] + transmission["o2"] * (OUTSIDE["o2"] - current["o2"])
        ) * dt / (1000 * volume),
        "co2": current["co2"] + (
            mass * biological["co2"] + transmission["co2"] * (OUTSIDE["co2"] - current["co2"])
        ) * dt / (1000 * volume),
        "ethylene": current["ethylene"] + (
            mass * biological["ethylene"] / volume
            + transmission["ethylene"] * (OUTSIDE["ethylene"] - current["ethylene"]) / (1000 * volume)
        ) * dt,
    }
    return _gas_values(next_state, "result", fractions=True)


def rq_from_rates(oxygen, co2):
    """Volume/molar-basis quotient; undefined at zero oxygen uptake."""
    oxygen = _number(oxygen, "oxygen rate")
    co2 = _number(co2, "carbon dioxide rate")
    return None if oxygen == 0 else _number(co2 / oxygen, "calculated RQ")


def oxygen_from_co2(co2, rq):
    return _number(_number(co2, "carbon dioxide rate") / _number(rq, "RQ", positive=True),
                   "derived oxygen rate")


def co2_from_oxygen(oxygen, rq):
    return _number(_number(oxygen, "oxygen rate") * _number(rq, "RQ", positive=True),
                   "derived carbon dioxide rate")


def cm3_day_to_ml_hour(value):
    return _number(value, "daily gas rate") / 24


def cm3_ethylene_day_to_ul_hour(value):
    return _number(_number(value, "daily ethylene rate") * (1000 / 24),
                   "hourly ethylene rate")
