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


def _advance(state, rates, mass_kg, headspace_l, temperature_c,
             conductance_ml_h, seconds=1):
    """Advance gas concentrations using conductance in mL/h per fraction.

    Rates: O₂/CO₂ mL kg⁻¹ h⁻¹, ethylene µL kg⁻¹ h⁻¹. Headspace is explicitly
    supplied in litres, not inferred from avocado displacement. Fractions use
    mL/(1000*L), whereas µL/L is directly ppm. Transport is mL/h times a
    mole-fraction difference. Converting that transported volume to ppm requires
    division by 1000 * headspace_l; biological ethylene is already expressed in
    microlitres per litre and therefore converts directly to ppm.
    The exploratory convention treats
    biological gas volumes as volumes at the current modeled temperature and
    assumed ambient pressure; source-reference states are not harmonized. All rates
    act over seconds/3600 h.
    """
    current = _gas_values(state, "state", fractions=True)
    biological = _gas_values(rates, "rates")
    mass = _number(mass_kg, "produce mass", positive=True)
    volume = _number(headspace_l, "free headspace", positive=True)
    temperature = _number(temperature_c, "temperature", maximum=30)
    if not isinstance(conductance_ml_h, Mapping) or not all(key in conductance_ml_h for key in OUTSIDE):
        raise ValueError("Invalid transport conductance.")
    conductance = {key: _number(conductance_ml_h[key], f"{key} conductance")
                   for key in OUTSIDE}
    dt = _number(seconds, "step seconds", maximum=1, positive=True) / 3600
    next_state = {
        "o2": current["o2"] + (
            -mass * biological["o2"] + conductance["o2"] * (OUTSIDE["o2"] - current["o2"])
        ) * dt / (1000 * volume),
        "co2": current["co2"] + (
            mass * biological["co2"] + conductance["co2"] * (OUTSIDE["co2"] - current["co2"])
        ) * dt / (1000 * volume),
        "ethylene": current["ethylene"] + (
            mass * biological["ethylene"] / volume
            + conductance["ethylene"] * (OUTSIDE["ethylene"] - current["ethylene"]) / (1000 * volume)
        ) * dt,
    }
    return _gas_values(next_state, "result", fractions=True)


def step(state, rates, mass_kg, headspace_l, temperature_c, diameter_um,
         perforations, seconds=1):
    """Advance the perforation-only engineering scenario by one bounded step."""
    diameter = _number(diameter_um, "perforation diameter", maximum=900)
    count = _number(perforations, "perforation count", maximum=200)
    if not count.is_integer():
        raise ValueError("Perforation count must be an integer.")
    return _advance(state, rates, mass_kg, headspace_l, temperature_c,
                    _transport(temperature_c, diameter, count), seconds)


def film_conductance(transport, material):
    """Return published film conductance at the source's anchor temperature.

    Film Q: cm³·mm·m⁻²·day⁻¹·atm⁻¹. Hole D: cm²/day. The configuration is
    versioned in commodity-models.json; no caller-provided coefficients are used.
    """
    if not isinstance(transport, Mapping) or not isinstance(material, str):
        raise ValueError("Invalid published film transport selection.")
    materials = transport.get("materials")
    config = materials.get(material) if isinstance(materials, Mapping) else None
    if not isinstance(config, Mapping):
        raise ValueError("Select a supported published film material.")
    area_m2 = _number(transport.get("effective_area_m2"), "effective film area", positive=True)
    thickness_mm = _number(config.get("thickness_mm"), "film thickness", positive=True)
    permeability = config.get("permeability_cm3_mm_m2_day_atm")
    diffusivity = transport.get("perforation_diffusivity_cm2_day")
    if not isinstance(permeability, Mapping) or not isinstance(diffusivity, Mapping):
        raise ValueError("Published film transport coefficients are incomplete.")
    result = {}
    for gas in OUTSIDE:
        # A zero permeability is useful for isolating the independently modeled
        # perforation path in tests and hypothetical impermeable-film cases.
        # Negative and non-finite coefficients remain rejected.
        film_q = _number(permeability.get(gas), f"{material} {gas} permeability")
        pressure = _number(transport.get("pressure_atm", 1), "film pressure", positive=True)
        film_ml_h = film_q * area_m2 / thickness_mm / 24 * pressure
        result[gas] = film_ml_h
    return result


def step_with_film(state, rates, mass_kg, headspace_l, temperature_c,
                   diameter_um, perforations, transport, material, seconds=1):
    """Advance using registry-owned film permeability plus optional holes.

    Perforation diffusivity and film permeability remain at the cited 12 °C
    anchor. Only the biological rate model responds to a changing profile.
    """
    diameter = _number(diameter_um, "perforation diameter", maximum=900)
    count = _number(perforations, "perforation count", maximum=200)
    if not count.is_integer():
        raise ValueError("Perforation count must be an integer.")
    film = film_conductance(transport, material)
    conductance = film.copy()
    if diameter and count:
        anchor = _number(transport.get("temperature_anchor_c"), "transport temperature")
        if anchor > 30:
            raise ValueError("Published transport temperature is outside supported range.")
        diffusivity = transport.get("perforation_diffusivity_cm2_day")
        if not isinstance(diffusivity, Mapping):
            raise ValueError("Published perforation coefficients are incomplete.")
        diameter_cm = diameter / 10000
        hole_area_cm2 = math.pi * diameter_cm ** 2 / 4
        epsilon_cm = diameter_cm * 0.5
        thickness_mm = transport["materials"][material]["thickness_mm"]
        effective_length_cm = thickness_mm / 10 + epsilon_cm
        for gas in OUTSIDE:
            diffusion = _number(diffusivity.get(gas), f"{gas} hole diffusivity", positive=True)
            conductance[gas] += count * diffusion * hole_area_cm2 / effective_length_cm / 24
    return _advance(state, rates, mass_kg, headspace_l, temperature_c, conductance, seconds)


def step_with_variable_headspace(state, rates, mass_kg, headspace_l, temperature_c,
                                 diameter_um, perforations, transport, material,
                                 nitrogen_film_ratio_of_oxygen, seconds=1, pressure_balanced=False):
    """Advance banana-package gas amounts and headspace volume by one step.

    O₂/CO₂/C₂H₄ film and hole coefficients come from the selected registry
    transport record. The N₂ conductance is an explicit user-visible ratio of
    film O₂ conductance, because the paper's package table does not publish an
    N₂ coefficient. Gas inventories are advanced in mL before fractions and
    ppm are re-derived from the new total volume; no clipping is performed.
    """
    current = _gas_values(state, "state", fractions=True)
    biological = _gas_values(rates, "rates")
    mass = _number(mass_kg, "produce mass", positive=True)
    volume = _number(headspace_l, "free headspace", positive=True)
    temperature = _number(temperature_c, "temperature", maximum=30)
    nitrogen_film_ratio = _number(
        nitrogen_film_ratio_of_oxygen, "nitrogen-to-oxygen film permeability ratio", maximum=5)
    diameter = _number(diameter_um, "perforation diameter", maximum=900)
    count = _number(perforations, "perforation count", maximum=200)
    if not count.is_integer():
        raise ValueError("Perforation count must be an integer.")
    dt_h = _number(seconds, "step seconds", maximum=1, positive=True) / 3600
    conductance = film_conductance(transport, material)
    conductance["nitrogen"] = conductance["o2"] * nitrogen_film_ratio
    if diameter and count:
        diffusivity = transport.get("perforation_diffusivity_cm2_day")
        diameter_cm = diameter / 10000
        hole_area_cm2 = math.pi * diameter_cm ** 2 / 4
        epsilon_cm = diameter_cm * 0.5
        thickness_cm = _number(transport["materials"][material].get("thickness_mm"),
                               "film thickness", positive=True) / 10
        effective_length_cm = thickness_cm + epsilon_cm
        for gas in OUTSIDE:
            diffusion = _number(diffusivity.get(gas) if isinstance(diffusivity, Mapping) else None,
                                f"{gas} hole diffusivity", positive=True)
            conductance[gas] += count * diffusion * hole_area_cm2 / effective_length_cm / 24
        nitrogen_diffusion = _number(
            diffusivity.get("nitrogen") if isinstance(diffusivity, Mapping) else None,
            "nitrogen hole diffusivity", positive=True)
        conductance["nitrogen"] += (
            count * nitrogen_diffusion * hole_area_cm2 / effective_length_cm / 24)

    outside = {"o2": OUTSIDE["o2"], "co2": OUTSIDE["co2"],
               "ethylene": OUTSIDE["ethylene"],
               "nitrogen": 1 - OUTSIDE["o2"] - OUTSIDE["co2"]}
    current_fraction = {"o2": current["o2"], "co2": current["co2"],
                        "ethylene": current["ethylene"] * 1e-6,
                        "nitrogen": 1 - current["o2"] - current["co2"] - current["ethylene"] * 1e-6}
    amounts_ml = {gas: fraction * volume * 1000 for gas, fraction in current_fraction.items()}
    # Biological units are mL/kg/h for O₂/CO₂ and µL/kg/h for ethylene.
    amounts_ml["o2"] -= mass * biological["o2"] * dt_h
    amounts_ml["co2"] += mass * biological["co2"] * dt_h
    amounts_ml["ethylene"] += mass * biological["ethylene"] * dt_h / 1000
    for gas, coefficient in conductance.items():
        amounts_ml[gas] += coefficient * (outside[gas] - current_fraction[gas]) * dt_h
    if any(not math.isfinite(value) or value < 0 for value in amounts_ml.values()):
        raise ValueError("Package gas inventory became negative or nonfinite; no value was substituted.")
    if pressure_balanced and diameter and count:
        # Bulk flow through an open hole replaces a deficit or vents excess gas.
        exchange_ml = volume * 1000 - sum(amounts_ml.values())
        donor = outside if exchange_ml > 0 else current_fraction
        for gas, fraction in donor.items():
            amounts_ml[gas] += exchange_ml * fraction
        if any(value < 0 for value in amounts_ml.values()):
            raise ValueError("Pressure balancing exhausted a gas inventory.")
    total_ml = sum(amounts_ml.values())
    if not math.isfinite(total_ml) or total_ml <= 0:
        raise ValueError("Package headspace volume became invalid.")
    next_volume_l = total_ml / 1000
    next_state = {
        "o2": amounts_ml["o2"] / total_ml,
        "co2": amounts_ml["co2"] / total_ml,
        "ethylene": amounts_ml["ethylene"] / next_volume_l * 1000,
        "headspace_l": next_volume_l,
    }
    gases = _gas_values({key: next_state[key] for key in OUTSIDE}, "result", fractions=True)
    return {**gases, "headspace_l": _number(next_state["headspace_l"], "result headspace", positive=True)}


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
