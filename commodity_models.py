"""Whitelisted scientific rates and bounded exploratory packages; no data writes."""
import copy
import json
import math
from pathlib import Path

from package_balance import step, step_with_film, step_with_variable_headspace
from published_models import evaluate_published

ROOT = Path(__file__).parent
REGISTRY = json.loads((ROOT / "static/commodity-models.json").read_text(encoding="utf-8"))
CATALOG = json.loads((ROOT / "static/commodities.json").read_text(encoding="utf-8"))
DATA = {item["id"]: item for item in CATALOG["commodities"]}


def eligible_for_picker(model, item):
    """Core kinetics or four sourced inputs out of five for near-air estimates."""
    if model.get("package") not in ("legacy", "exploratory"):
        return False
    if model.get("family") in ("legacy", "mmu_arrhenius", "pear_static"):
        return True
    if model.get("family") != "range" or not model.get("source"):
        return False
    # Each gas needs a finite level and temperature response. Only RQ may
    # be assumed. The common interval must not require extrapolation.
    limits = model.get("temperature")
    if not isinstance(limits, list) or len(limits) != 2 or not limits[0] < limits[1]:
        return False
    for gas in ("respiration", "ethylene"):
        rows = item.get(gas) or []
        if len(rows) < 2:
            return False
        previous = -math.inf
        for row in rows:
            if not isinstance(row, list) or len(row) != 3 or not all(
                type(value) in (float, int) and math.isfinite(value) for value in row
            ):
                return False
            temperature, low, high = row
            if temperature <= previous or not 0 <= low <= high:
                return False
            previous = temperature
        if rows[0][0] > limits[0] or rows[-1][0] < limits[1]:
            return False
    return True


SELECTABLE = frozenset(key for key, item in DATA.items()
                       if eligible_for_picker(REGISTRY["models"].get(key, {}), item))


def model_for(commodity):
    if not isinstance(commodity, str) or commodity not in REGISTRY["models"]:
        raise ValueError("Unknown commodity identifier.")
    return REGISTRY["models"][commodity]


def finite(value, name):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise ValueError(f"{name} must be finite.")
    return value


def bounded_rate(rows, temperature):
    if not rows or temperature < rows[0][0] or temperature > rows[-1][0]:
        raise ValueError("Temperature is outside the finite published rate evidence.")
    for row in rows:
        if abs(row[0] - temperature) < 1e-9:
            return row[1:]
    for a, b in zip(rows, rows[1:]):
        if a[0] < temperature < b[0]:
            fraction = (temperature - a[0]) / (b[0] - a[0])
            return [a[i] + fraction * (b[i] - a[i]) for i in (1, 2)]
    raise ValueError("No compatible finite rate evidence.")


def evaluate_research_evidence(commodity, temperature):
    """Evaluate additive evidence-level estimates, separate from package models."""
    model = model_for(commodity)
    evidence = model.get("research_evidence")
    if evidence is None:
        return None
    finite(temperature, "Temperature")
    anchors = evidence.get("anchors")
    if not isinstance(anchors, list) or len(anchors) < 2:
        raise ValueError("Research evidence anchors are invalid.")
    lower, upper = evidence.get("temperature_c", [None, None])
    supported = None if evidence["kind"] == "reported_points" else (
        isinstance(lower, (int, float)) and isinstance(upper, (int, float))
        and upper > lower and lower <= temperature <= upper
    )
    result = {"kind": evidence["kind"], "temperature_c": temperature,
              "supported": supported, "estimates": {"o2": None, "co2": None, "ethylene": None}}
    if evidence["kind"] == "two_point_arrhenius" and supported:
        first, last = anchors

        def rate(gas):
            t1, t2 = first["temperature_c"] + 273.15, last["temperature_c"] + 273.15
            r1, r2 = first.get(gas), last.get(gas)
            if not all(math.isfinite(value) for value in (t1, t2, r1, r2)) or t2 <= t1 or r1 <= 0 or r2 <= 0:
                raise ValueError("Invalid Arrhenius anchors in research evidence.")
            activation_energy = -REGISTRY["gas_constant_J_mol_K"] * math.log(r2 / r1) / (1 / t2 - 1 / t1)
            current = temperature + 273.15
            return r1 * math.exp(-activation_energy / REGISTRY["gas_constant_J_mol_K"] * (1 / current - 1 / t1))

        result["estimates"] = {"o2": rate("o2"), "co2": rate("co2"), "ethylene": None}
    elif evidence["kind"] == "log_linear_ranges" and supported:
        first, last = anchors
        fraction = (temperature - first["temperature_c"]) / (last["temperature_c"] - first["temperature_c"])

        def interpolate_range(gas):
            left, right = first[gas], last[gas]
            if len(left) != 2 or len(right) != 2 or any(not math.isfinite(value) or value <= 0 for value in (*left, *right)):
                raise ValueError("Invalid positive range anchors in research evidence.")
            return [value * math.exp(fraction * math.log(right[index] / value)) for index, value in enumerate(left)]

        result["estimates"] = {"o2": interpolate_range("o2"), "co2": interpolate_range("co2"), "ethylene": None}
    elif evidence["kind"] not in ("reported_points", "two_point_arrhenius", "log_linear_ranges"):
        raise ValueError("Unknown research evidence method.")
    return result


def evaluate_rate(commodity, temperature, *, oxygen=0.209, co2=0.0004,
                  rq=None, rq_provenance=None, stage=None, density=None,
                  elapsed_h=0, experimental=False, package_mode=False):
    """Return app-unit rates without claiming a common source gas-volume state."""
    model = model_for(commodity)
    if not isinstance(experimental, bool) or not isinstance(package_mode, bool):
        raise ValueError("Scenario permissions must be explicit booleans.")
    family = model["family"]
    for value, name in ((temperature, "Temperature"), (oxygen, "Oxygen"), (co2, "CO₂"), (elapsed_h, "Elapsed hours")):
        finite(value, name)
    if oxygen < 0 or co2 < 0 or oxygen + co2 > 1 or elapsed_h < 0:
        raise ValueError("Gas fractions and elapsed time are invalid.")
    if family == "legacy" and experimental and package_mode:
        from calculations import production_rates
        if not 0 <= temperature <= 30:
            raise ValueError("Avocado temperature must be 0–30 °C.")
        raw = production_rates(temperature, oxygen)
        rates = {"o2": raw["oxygen_consumption_ml_kg_h"], "co2": raw["respiration_co2_ml_kg_h"],
                 "ethylene": raw["ethylene_production_ul_kg_h"]}
        return {**rates, "rq": 0.85, "rq_status": "published",
                "bounds": {key: [value, value] for key, value in rates.items()}}
    if family in ("reference", "legacy"):
        raise ValueError("Use the reference explorer or original avocado solver for this commodity.")
    if not model["temperature"][0] <= temperature <= model["temperature"][1]:
        raise ValueError(f"Supported temperature: {model['temperature'][0]}–{model['temperature'][1]} °C.")
    in_air = 0.20 <= oxygen <= 0.21 and 0 <= co2 <= 0.001
    if family == "range":
        if not in_air:
            screening = (model.get("package_screening") or REGISTRY.get("package_screening_defaults", {}).get("range", {})) if package_mode else {}
            oxygen_bounds, co2_bounds = screening.get("oxygen"), screening.get("carbon_dioxide")
            if (not package_mode or not experimental or not oxygen_bounds or not co2_bounds
                    or not oxygen_bounds[0] <= oxygen <= oxygen_bounds[1]
                    or not co2_bounds[0] <= co2 <= co2_bounds[1]):
                raise ValueError("Range-based package scenario reached its configured gas-screening boundary; air-reference rates do not supply a gas-response equation.")
        rq_was_provided = rq is not None
        rq = 1.0 if rq is None else rq
        if finite(rq, "RQ") <= 0:
            raise ValueError("RQ must be positive.")
        if rq_provenance is None:
            rq_provenance = "user-defined" if rq_was_provided else "assumed"
        if rq_provenance not in ("assumed", "user-defined"):
            raise ValueError("Range-model RQ provenance must be assumed or user-defined.")
        if rq_provenance == "assumed" and rq != 1.0:
            raise ValueError("The assumed range-model RQ is fixed at 1.0; label entered values user-defined.")
        carbon = bounded_rate(DATA[commodity]["respiration"], temperature)
        ethylene = bounded_rate(DATA[commodity]["ethylene"], temperature)
        bounds = {"o2": [value / rq for value in carbon], "co2": carbon, "ethylene": ethylene}
        rates = {key: sum(values) / 2 for key, values in bounds.items()}
        rq_status = rq_provenance
    else:
        if family == "pear_static":
            if not in_air:
                screening = model.get("package_screening", {}) if package_mode else {}
                oxygen_bounds, co2_bounds = screening.get("oxygen"), screening.get("carbon_dioxide")
                if (not package_mode or not experimental or not oxygen_bounds or not co2_bounds
                        or not oxygen_bounds[0] <= oxygen <= oxygen_bounds[1]
                        or not co2_bounds[0] <= co2 <= co2_bounds[1]):
                    raise ValueError("Conference pear static rates are restricted to nominal air and the selected package screening limits.")
            if stage == "harvest" and abs(temperature - 18) > 1e-8:
                raise ValueError("Harvest-stage pear ethylene is supported at 18 °C in air only.")
        elif not in_air:
            if not experimental:
                raise ValueError("Alternate-gas predictions require an explicitly acknowledged exploratory scenario.")
            if package_mode:
                screening = model.get("package_screening", {})
                oxygen_bounds = screening.get("oxygen", model.get("screening_o2"))
                co2_bounds = screening.get("carbon_dioxide", model.get("screening_co2"))
            else:
                oxygen_bounds, co2_bounds = model.get("screening_o2"), model.get("screening_co2")
            if (not oxygen_bounds or not co2_bounds
                    or not oxygen_bounds[0] <= oxygen <= oxygen_bounds[1]
                    or not co2_bounds[0] <= co2 <= co2_bounds[1]):
                raise ValueError("Exploratory gas-screening boundary reached; these limits are not published calibration endpoints.")
        if not package_mode and elapsed_h > model.get("max_package_hours", math.inf) + 1e-9:
            raise ValueError(f"Elapsed time exceeds the {model['max_package_hours']:g}-hour rate-study window; shorten the journey. No physiological aging model is available.")
        if package_mode and elapsed_h > model.get("package_validation_hours", math.inf) + 1e-9:
            raise ValueError(f"Elapsed time exceeds the {model['package_validation_hours']:g}-hour published package-use window.")
        rates = evaluate_published(model, temperature, oxygen, co2, stage, density)
        bounds = {key: [value, value] for key, value in rates.items()}
        rq = rates["co2"] / rates["o2"] if rates["o2"] > 0 else None
        rq_status = "calculated" if rq is not None else "unavailable"
    if any(not math.isfinite(value) or value < 0 for value in rates.values()):
        raise ValueError("Nonphysical gas rate; no result substituted.")
    return {**rates, "rq": rq, "rq_status": rq_status, "bounds": bounds}


def validate_case(params):
    if any(key in params for key in ("ModelCoefficients", "Registry", "Capability", "package_model")):
        raise ValueError("Scientific coefficients and capabilities are server-owned.")
    model = model_for(params.get("Commodity"))
    if model["family"] == "range" and params["Commodity"] not in SELECTABLE:
        raise ValueError("Insufficient temperature coverage for a near-air estimate.")
    if params.get("PackageBasis", "study") not in ("study", "shared"):
        raise ValueError("Invalid packaging basis.")
    if params.get("PackageBasis") == "shared":
        if (model["family"] not in ("legacy", "mmu_arrhenius", "pear_static")
                or params.get("ScenarioMode") != "exploratory" or "HeadspaceMode" in params):
            raise ValueError("Shared transport requires a complete model and fixed headspace.")
        model = {**model, "package": "exploratory", "package_transport_key": "feijoa_map_12c"}
    if "HeadspaceMode" in params and (params["Commodity"] != "banana" or params.get("ScenarioMode") != "exploratory"):
        raise ValueError("Headspace mode requires a banana package.")
    if model["family"] == "reference" or (model["family"] == "legacy" and params.get("PackageBasis") != "shared"):
        raise ValueError("This is not an enabled complete-rate model.")
    mode = params.get("ScenarioMode", "rates")
    if mode not in ("rates", "exploratory"):
        raise ValueError("Unknown scenario mode.")
    if not 0 < finite(params.get("Wp"), "Produce mass") <= 6:
        raise ValueError("Produce mass must be positive and at most 6 kg.")
    if not 1 / 86400 <= finite(params.get("Test_days"), "Duration") <= 15:
        raise ValueError("Duration must be between one second and 15 days.")
    if not 0 <= finite(params.get("StorageTemperature"), "Temperature") <= 30:
        raise ValueError("The freeform scenario supports 0–30 °C.")
    if "ModelId" in params and params["ModelId"] != params["Commodity"]:
        raise ValueError("Model ID cannot override the selected commodity.")
    # Validate context even if every profile temperature later proves unsupported.
    oxygen, carbon = params.get("OxygenFraction", 0.209), params.get("CO2Fraction", 0.0004)
    finite(oxygen, "Oxygen"); finite(carbon, "CO₂")
    if oxygen < 0 or carbon < 0 or oxygen + carbon > 1:
        raise ValueError("Invalid gas fractions.")
    if model["family"] == "range":
        rq = finite(params.get("RQ", 1), "RQ")
        if rq <= 0:
            raise ValueError("RQ must be positive.")
        provenance = params.get("RQProvenance", "user-defined" if "RQ" in params else "assumed")
        if provenance not in ("assumed", "user-defined"):
            raise ValueError("Range-model RQ provenance must be assumed or user-defined.")
        if provenance == "assumed" and rq != 1:
            raise ValueError("The assumed range-model RQ is fixed at 1.0; label entered values user-defined.")
    if model["family"] == "pear_static":
        if params.get("Stage") not in model["params"]["stages"]:
            raise ValueError("Select the published pear storage stage.")
        if finite(params.get("Density"), "Measured tissue density") <= 0:
            raise ValueError("Measured tissue density is required in kg/m³.")
    if mode == "exploratory":
        if model["package"] != "exploratory" or params.get("EngineeringAcknowledged") is not True:
            raise ValueError("Acknowledge the exploratory engineering assumptions before running a package scenario.")
        if not 0.1 <= finite(params.get("FreeHeadspaceL"), "Free headspace") <= 10000:
            raise ValueError("Enter measured free headspace from 0.1 to 10000 L; no fruit density is assumed.")
        if params.get("mryan", 0) != 0:
            raise ValueError("Scavenger calibration is not established for new commodity scenarios.")
        diameter = finite(params.get("Perforationdiamicron"), "Perforation diameter")
        count = finite(params.get("NumberofPerfo"), "Perforations")
        if not 0 <= diameter <= 900 or not 0 <= count <= 200 or int(count) != count:
            raise ValueError("Invalid perforation geometry.")
        transport_key = model.get("package_transport_key")
        if transport_key:
            transport = resolve_transport(model, params)
            material = params.get("FilmMaterial", "PP")
            if not isinstance(transport, dict) or material not in transport.get("materials", {}):
                raise ValueError("Select PP or LDPE for this published package-transport model.")
            if transport.get("variable_headspace"):
                if params.setdefault("HeadspaceMode", "vented") not in ("vented", "flexible"):
                    raise ValueError("Invalid headspace mode.")
                defaults = transport.get("nitrogen_film_permeability_ratio_of_oxygen", {})
                ratio = finite(params.get("NitrogenFilmPermeabilityRatio", defaults.get(material)),
                               "Nitrogen-to-oxygen film permeability ratio")
                if not 0 <= ratio <= 5:
                    raise ValueError("Nitrogen-to-oxygen film permeability ratio must be from 0 to 5.")
                params["NitrogenFilmPermeabilityRatio"] = ratio
                if "NitrogenPermeabilityRatio" in params:
                    raise ValueError("Reload the page: the nitrogen film control has been updated.")
            elif "NitrogenFilmPermeabilityRatio" in params or "NitrogenPermeabilityRatio" in params:
                raise ValueError("Nitrogen film permeability is used only by the variable-headspace package model.")
        elif "FilmMaterial" in params:
            raise ValueError("Film material is available only for models with published film coefficients.")
        elif "NitrogenFilmPermeabilityRatio" in params or "NitrogenPermeabilityRatio" in params:
            raise ValueError("Nitrogen film permeability is available only for the variable-headspace package model.")
    from calculations import validate_temperature_profile
    validate_temperature_profile(params)
    return model


FILM_INPUTS = ("FilmArea", "ThicknessMM", "OxygenP", "CarbonP", "EthyleneP")


def resolve_transport(model, params):
    film = REGISTRY["package_transports"].get(model.get("package_transport_key"))
    material = params.get("FilmMaterial", "PP")
    if params.get("PackageBasis") != "shared" or material not in ("HDPE", "Other"):
        return film
    area, thickness, *values = [finite(params.get(key), key) for key in FILM_INPUTS]
    if min(area, thickness, *values) <= 0:
        raise ValueError("Supply positive film area, thickness and all three permeabilities.")
    config = {"thickness_mm": thickness,
              "permeability_cm3_mm_m2_day_atm": dict(zip(("o2", "co2", "ethylene"), values))}
    return {**film, "effective_area_m2": area, "materials": {material: config},
            "source_table": "User film inputs; shared avocado perforation equations"}




def simulate_case(params):
    """Constant-memory one-second package solver; <=1200 sampled output rows."""
    model = validate_case(params)
    profile = params.get("TemperatureProfile") or [{"day": 0, "temperature": params["StorageTemperature"]}, {"day": params["Test_days"], "temperature": params["StorageTemperature"]}]
    # Prepare a scalar interpolation closure once, avoiding per-step NumPy arrays.
    from calculations import temperature_slopes
    knots = [point["day"] for point in profile]
    slopes = temperature_slopes(profile).tolist() if params.get("TemperatureInterpolation") == "smooth" else None
    position = 0

    def temperature_at(day):
        nonlocal position
        while position < len(profile) - 2 and knots[position + 1] < day:
            position += 1
        a, b = profile[position], profile[position + 1]
        fraction = min(1, max(0, (day - a["day"]) / (b["day"] - a["day"])))
        if slopes is None:
            return a["temperature"] + fraction * (b["temperature"] - a["temperature"])
        square, cube = fraction * fraction, fraction * fraction * fraction
        width = b["day"] - a["day"]
        value = ((2*cube-3*square+1)*a["temperature"] + (cube-2*square+fraction)*width*slopes[position]
                 + (-2*cube+3*square)*b["temperature"] + (cube-square)*width*slopes[position+1])
        return min(max(a["temperature"], b["temperature"]), max(min(a["temperature"], b["temperature"]), value))

    package = params.get("ScenarioMode", "rates") == "exploratory"
    active_transport = resolve_transport(model, params) if package else None
    steps = math.floor(params["Test_days"] * 86400)
    sample_count = min(1000, steps + 1)
    indices = sorted({math.floor(i * steps / (sample_count - 1)) for i in range(sample_count)})
    if not package:
        indices = sorted(set(indices) | {point["day"] * 86400 for point in profile})
    state = {"o2": params.get("OxygenFraction", 0.209), "co2": params.get("CO2Fraction", 0.0004), "ethylene": 0.0}
    if package and model.get("package_transport_key") and REGISTRY["package_transports"][model["package_transport_key"]].get("variable_headspace"):
        state["headspace_l"] = params["FreeHeadspaceL"]
    rows, rate_rows, warnings = [], [], set()
    valid, stopped_at, sample = True, None, 0
    minimum, maximum, auc, previous = [math.inf]*3, [-math.inf]*3, [0.0]*3, None
    extrema = {}
    last_rates = None

    rq_value = params.get("RQ", 1)
    rq_provenance = params.get("RQProvenance", "user-defined" if "RQ" in params else "assumed")

    def evaluate(day, temperature):
        return evaluate_rate(params["Commodity"], temperature, oxygen=state["o2"], co2=state["co2"],
                             rq=rq_value, rq_provenance=rq_provenance,
                             stage=params.get("Stage"), density=params.get("Density"),
                             elapsed_h=day * 24, experimental=package, package_mode=package)

    def capture(day, temperature, rates, error=None):
        row = [day, state["o2"]*100, state["co2"]*100, state["ethylene"]] if package else [day, *(rates[key] if rates else None for key in ("o2", "co2", "ethylene"))]
        detail = {"day": day, "temperature": temperature, **(rates or {"o2": None, "co2": None, "ethylene": None, "rq": None, "rq_status": "unavailable", "bounds": {}}), "status": "invalid" if error else "valid", "reason": error or ""}
        if package:
            detail["headspace_l"] = state.get("headspace_l", params["FreeHeadspaceL"])
        return row, detail

    # Rates are sampled directly. Packages integrate every second; never increase dt.
    loop_indices = range(steps + 1) if package else indices
    for index in loop_indices:
        day = index / 86400
        temperature = temperature_at(day)
        error = None
        try:
            current_rates = evaluate(day, temperature)
        except ValueError as exc:
            error, current_rates, valid = str(exc), None, False
            warnings.add(error)
            if package:
                stopped_at = day
        row, detail = capture(day, temperature, current_rates, error)
        if not package or index == indices[sample] or error:
            rows.append(row); rate_rows.append(detail)
            sample = min(sample + 1, len(indices) - 1)
        if error and package:
            break
        if package:
            values = row[1:]
            for column, value in enumerate(values):
                # Keep exact extrema for the summary, even on flat plateaus.
                if value < minimum[column]:
                    minimum[column], extrema[(column, "min")] = value, (row, detail)
                if value > maximum[column]:
                    maximum[column], extrema[(column, "max")] = value, (row, detail)
                if previous is not None: auc[column] += (previous[column] + value) / 7200
            previous, last_rates = values, current_rates
            if index < steps:
                try:
                    transport_key = model.get("package_transport_key")
                    if transport_key:
                        transport = active_transport
                        if transport.get("variable_headspace"):
                            next_state = step_with_variable_headspace(
                                state, current_rates, params["Wp"], state["headspace_l"], temperature,
                                params["Perforationdiamicron"], params["NumberofPerfo"], transport,
                                params.get("FilmMaterial", "PP"), params["NitrogenFilmPermeabilityRatio"],
                                pressure_balanced=params["HeadspaceMode"] == "vented")
                        else:
                            next_state = step_with_film(
                                state, current_rates, params["Wp"], params["FreeHeadspaceL"], temperature,
                                params["Perforationdiamicron"], params["NumberofPerfo"], transport,
                                params.get("FilmMaterial", "PP"))
                    else:
                        next_state = step(state, current_rates, params["Wp"], params["FreeHeadspaceL"], temperature,
                                          params["Perforationdiamicron"], params["NumberofPerfo"])
                    # Check gas validity before accepting the next state; no clipping or anoxic continuation.
                    evaluate_rate(params["Commodity"], temperature, oxygen=next_state["o2"], co2=next_state["co2"], rq=rq_value, rq_provenance=rq_provenance, stage=params.get("Stage"), density=params.get("Density"), elapsed_h=(index+1)/3600, experimental=True, package_mode=True)
                    state = next_state
                except ValueError as exc:
                    valid, stopped_at = False, (index + 1) / 86400
                    warnings.add(str(exc))
                    if rows[-1][0] != day: rows.append(row); rate_rows.append(detail)
                    break
    if package:
        merged = {row[0]: (row, detail) for row, detail in zip(rows, rate_rows)}
        for (column, _), (row, detail) in extrema.items():
            # Avoid inserting an arbitrary extra timestamp on an already sampled plateau.
            if not any(abs(sampled[column + 1] - row[column + 1]) <= 1e-8 for sampled in rows):
                merged[row[0]] = (row, detail)
        rows, rate_rows = map(list, zip(*sorted(merged.values(), key=lambda pair: pair[0][0])))
    metadata = copy.deepcopy(model)
    metadata.update(id=params["Commodity"], version=REGISTRY["version"], name=DATA[params["Commodity"]]["name"])
    if model["family"] == "range":
        metadata["limitations"] = "Lower/upper source ranges are not replicates or confidence intervals. Point curves are exploratory range midpoints. RQ=1 is assumed unless edited; derived O₂ is not measured. No ripening or aging kinetics; no modified-atmosphere evidence."
        metadata["native_units"] = "CO₂ mL/kg/h; ethylene µL/kg/h; O₂ derived on an equivalent gas-volume basis using explicit RQ."
    if package:
        metadata["package_balance_basis"] = copy.deepcopy(REGISTRY["package_balance_basis"])
        transport_key = model.get("package_transport_key")
        if transport_key:
            metadata["package_transport"] = copy.deepcopy(active_transport)
            film = metadata["package_transport"]
            basis = metadata["package_balance_basis"]
            basis["pressure_kpa"] = film["pressure_atm"] * 101.325
            basis["notice"] = "Film transfer assumes 0.74 atm and 12 °C coefficients; hole exchange and biological rates follow the temperature profile."
            if film.get("variable_headspace"):
                method = ("Pressure-balanced bulk flow through open perforations." if
                          params["HeadspaceMode"] == "vented" and params["NumberofPerfo"] and params["Perforationdiamicron"]
                          else "Flexible headspace without bulk flow.")
                metadata["engineering"] = " ".join((basis["notice"], method, film["nitrogen_note"]))
            else:
                metadata["engineering"] = basis["notice"] + f" Fixed nominal headspace; {params.get('FilmMaterial', 'PP')} film and perforation transfer."
        elif model["family"] == "range":
            metadata["engineering"] = (REGISTRY["package_balance_basis"]["notice"] + " Package gases use bounded air-reference rate midpoints held constant with gas composition; the reference data contain no gas-response equation. "
                                        "The configured oxygen/carbon-dioxide screening limits stop the run; these are not calibration limits. Perforation-only transfer and fixed biology are engineering assumptions; scavenger is disabled.")
        elif model["family"] == "pear_static":
            metadata["engineering"] = (REGISTRY["package_balance_basis"]["notice"] + " Stage-specific Conference pear static rates are used in an exploratory perforation-only package balance. "
                                        "The run stops at the source-scoped near-air gas limits; this is not the paper's full dynamic enzyme or package-validated model. Scavenger is disabled.")
        else:
            metadata["engineering"] = (REGISTRY["package_balance_basis"]["notice"]
                                        + " Scavenger is disabled; source-package validation is not claimed.")
    return {"kind": "package" if package else "rates", "valid": valid, "model": metadata, "params": copy.deepcopy(params),
            "rows": rows, "rate_rows": rate_rows, "warnings": sorted(warnings), "stopped_at": stopped_at,
            "summary": {"steps": steps if not package or valid else math.floor(stopped_at*86400), "end_rates": last_rates,
                        "minimum": [value if math.isfinite(value) else None for value in minimum] if package else None,
                        "maximum": [value if math.isfinite(value) else None for value in maximum] if package else None, "auc_hours": auc if package else None,
                        "end_headspace_l": state.get("headspace_l", params.get("FreeHeadspaceL")) if package else None}}


def parse_case(values):
    """HTTP adapter; numeric JSON/worker validation remains independently enforced."""
    commodity = values.get("Commodity")
    model_for(commodity)
    params = {"Commodity": commodity, "ScenarioMode": values.get("ScenarioMode", "rates")}
    if "PackageBasis" in values:
        params["PackageBasis"] = values["PackageBasis"]
    if "HeadspaceMode" in values:
        params["HeadspaceMode"] = values["HeadspaceMode"]
    for key in ("ModelCoefficients", "Registry", "Capability", "package_model", "ModelId"):
        if key in values:
            params[key] = values[key]
    defaults = {"Perforationdiamicron": 0, "NumberofPerfo": 0, "mryan": 0, "OxygenFraction": 0.209, "CO2Fraction": 0.0004}
    for key in ("Wp", "StorageTemperature", "Test_days", *defaults, "RQ", "Density", "FreeHeadspaceL", "FilmArea", "ThicknessMM", "OxygenP", "CarbonP", "EthyleneP", "NitrogenFilmPermeabilityRatio", "NitrogenPermeabilityRatio"):
        raw = values.get(key, defaults.get(key))
        if raw is not None and raw != "":
            try:
                params[key] = float(raw)
            except (TypeError, ValueError) as exc:
                raise ValueError(f"Invalid {key}.") from exc
    if model_for(commodity)["family"] == "range":
        supplied_provenance = values.get("RQProvenance")
        if supplied_provenance in (None, ""):
            supplied_provenance = "user-defined" if "RQ" in values and values["RQ"] not in (None, "") else "assumed"
        if not isinstance(supplied_provenance, str):
            raise ValueError("Invalid RQ provenance.")
        params["RQProvenance"] = supplied_provenance
    if "Stage" in values:
        params["Stage"] = values["Stage"]
    transport_key = model_for(commodity).get("package_transport_key")
    if params.get("PackageBasis") == "shared":
        transport_key = "feijoa_map_12c"
    if "FilmMaterial" in values and values["FilmMaterial"] != "":
        params["FilmMaterial"] = values["FilmMaterial"]
    if params["ScenarioMode"] == "exploratory" and transport_key:
        params.setdefault("FilmMaterial", "PP")
        transport = REGISTRY.get("package_transports", {}).get(transport_key, {})
        if transport.get("variable_headspace"):
            defaults = transport.get("nitrogen_film_permeability_ratio_of_oxygen", {})
            params.setdefault("NitrogenFilmPermeabilityRatio", defaults.get(params["FilmMaterial"]))
    elif "NitrogenFilmPermeabilityRatio" in params or "NitrogenPermeabilityRatio" in params:
        raise ValueError("Nitrogen film permeability is available only for the variable-headspace package model.")
    if params["ScenarioMode"] != "exploratory" and ("FilmMaterial" in params or "NitrogenFilmPermeabilityRatio" in params or "NitrogenPermeabilityRatio" in params):
        raise ValueError("Package film settings are only valid for exploratory package scenarios.")
    raw_ack = values.get("EngineeringAcknowledged", False)
    if raw_ack not in (True, False, "true", "false", "on", "1", "0", ""):
        raise ValueError("Invalid engineering acknowledgement.")
    params["EngineeringAcknowledged"] = raw_ack in (True, "true", "on", "1")
    raw_profile = values.get("TemperatureProfile")
    if raw_profile is not None and raw_profile != "":
        if isinstance(raw_profile, str):
            if len(raw_profile) > 20000:
                raise ValueError("Temperature profile is too large.")
            try:
                raw_profile = json.loads(raw_profile)
            except json.JSONDecodeError as exc:
                raise ValueError("Invalid temperature profile.") from exc
        params["TemperatureProfile"] = raw_profile
    params["TemperatureInterpolation"] = values.get("TemperatureInterpolation", "linear")
    validate_case(params)
    return params
