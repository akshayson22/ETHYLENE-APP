"""Allowlisted published rate equations; no solver, fitting or JSON expressions.

MM/MMU coefficients: Castellanos et al. (2017), Tables 1–2 and the
corresponding Mendoza banana publication. Native rates are cm³ kg⁻¹ day⁻¹.
Pear: Phan et al., static equations 1, 8–9, Tables 3–4. This is a
quasi-steady static calculation, not their dynamic enzyme-turnover model.
"""
import math
from numbers import Real

GAS_CONSTANT = 8.314462618
REFERENCE_PRESSURE_PA = 101325.0
REFERENCE_TEMPERATURE_K = 273.15


def _number(value, name, minimum=None, strict=False):
    if isinstance(value, bool) or not isinstance(value, Real) or not math.isfinite(value):
        raise ValueError(f"{name} must be a finite number.")
    if minimum is not None and (value <= minimum if strict else value < minimum):
        raise ValueError(f"{name} is outside its supported range.")
    return float(value)


def _parameter(params, name, positive=True):
    if not isinstance(params, dict) or name not in params:
        raise ValueError(f"Missing published parameter: {name}.")
    return _number(params[name], name, 0, strict=positive)


def _arrhenius(params, prefix, kelvin):
    amplitude = _parameter(params, f"{prefix}_A")
    energy = _parameter(params, f"{prefix}_Ea_kJ", positive=False) * 1000
    result = amplitude * math.exp(-energy / (GAS_CONSTANT * kelvin))
    if not math.isfinite(result) or result <= 0:
        raise ValueError("Published kinetic constant is not finite and positive.")
    return result


def _mmu_rates(params, kelvin, oxygen, co2):
    rates = {}
    for gas, key in (("O2", "o2"), ("CO2", "co2"), ("C2H4", "ethylene")):
        coefficients = params.get(gas) if isinstance(params, dict) else None
        maximum = _arrhenius(coefficients, "V", kelvin)
        michaelis = _arrhenius(coefficients, "Km", kelvin)
        inhibition = 1.0
        if gas != "C2H4":
            inhibition += co2 / _arrhenius(coefficients, "Ki", kelvin)
        native_rate = maximum * oxygen / (michaelis + oxygen * inhibition)
        rates[key] = native_rate / 24 * (1000 if gas == "C2H4" else 1)
    return rates


def _pear_rates(params, kelvin, oxygen, stage, density):
    density = _number(density, "Pear density (kg/m³)", 0, strict=True)
    stages = params.get("stages") if isinstance(params, dict) else None
    if not isinstance(stages, dict) or not isinstance(stage, str) or stage not in stages:
        raise ValueError("Select an explicitly supported pear storage stage.")
    maxima = stages[stage]
    if not isinstance(maxima, (list, tuple)) or len(maxima) != 2:
        raise ValueError("Invalid stage-specific pear maxima.")
    oxygen_maximum = _number(maxima[0], "Pear oxygen maximum", 0, strict=True)
    ethylene_maximum = _number(maxima[1], "Pear ethylene maximum", 0, strict=True)
    reference = _parameter(params, "Tref_K")

    def at_temperature(value, energy_key):
        energy = _parameter(params, energy_key, positive=False)
        return value * math.exp(-energy / GAS_CONSTANT * (1 / kelvin - 1 / reference))

    # Published maxima use µmol/m³/s for respiration and nmol/m³/s for ethylene.
    vo = at_temperature(oxygen_maximum * 1e-6, "Ea_O2_J")
    ve = at_temperature(ethylene_maximum * 1e-9, "Ea_Eth_J")
    vf = at_temperature(_parameter(params, "Vferm_umol_m3_s", positive=False) * 1e-6, "Ea_ferm_J")
    km_o = _parameter(params, "Km_O2_mol_m3")
    km_e = _parameter(params, "Km_Eth_mol_m3")
    km_f = _parameter(params, "Km_ferm_mol_m3")
    diffusion = _parameter(params, "P_O2_m_s") * _parameter(params, "area_volume_m_inv")
    external = oxygen * REFERENCE_PRESSURE_PA / (GAS_CONSTANT * kelvin)
    low, high = 0.0, external
    # Eq. 8 contains oxidative respiration only: ethylene is NOT an extra sink.
    for _ in range(90):
        internal = (low + high) / 2
        oxidative = vo * internal / (km_o + internal)
        if diffusion * (external - internal) > oxidative:
            low = internal
        else:
            high = internal
    internal = (low + high) / 2
    oxidative = vo * internal / (km_o + internal)
    fermentative = vf / (1 + internal / km_f)
    # Eq. 9 has no ethylene-production contribution to CO₂.
    carbon_dioxide = _parameter(params, "RQox") * oxidative + fermentative
    ethylene = ve * internal / (km_e + internal)
    volume_per_mole = GAS_CONSTANT * REFERENCE_TEMPERATURE_K / REFERENCE_PRESSURE_PA
    conversion = volume_per_mole * 3600 / density
    return {"o2": oxidative * conversion * 1e6,
            "co2": carbon_dioxide * conversion * 1e6,
            "ethylene": ethylene * conversion * 1e9}


def evaluate_published(model, temperature, oxygen, co2, stage=None, density=None):
    """Return mL O₂/CO₂ kg⁻¹ h⁻¹ and µL ethylene kg⁻¹ h⁻¹.

    Registry/domain eligibility is enforced by the owning dispatcher. This kernel
    additionally rejects malformed coefficients and nonphysical input/output.
    Pear mass conversion requires explicit density; it never uses avocado density.
    """
    kelvin = _number(temperature, "Temperature") + 273.15
    if kelvin <= 0:
        raise ValueError("Temperature must be above absolute zero.")
    oxygen = _number(oxygen, "Oxygen fraction", 0)
    co2 = _number(co2, "Carbon dioxide fraction", 0)
    if oxygen + co2 > 1:
        raise ValueError("Gas fractions must sum to no more than one.")
    if not isinstance(model, dict):
        raise ValueError("Invalid published model.")
    family, params = model.get("family"), model.get("params")
    try:
        if family == "mmu_arrhenius":
            result = _mmu_rates(params, kelvin, oxygen, co2)
        elif family == "pear_static":
            result = _pear_rates(params, kelvin, oxygen, stage, density)
        else:
            raise ValueError("Unsupported published equation family.")
    except (OverflowError, ZeroDivisionError) as error:
        raise ValueError("Published equations produced an invalid numerical result.") from error
    if any(not math.isfinite(value) or value < 0 for value in result.values()):
        raise ValueError("Published equations produced a nonphysical rate.")
    return result
