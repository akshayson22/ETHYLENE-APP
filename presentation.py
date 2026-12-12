"""Bounded presentation metadata; never changes the reference simulation."""
import json
import math
from pathlib import Path

import numpy as np
from calculations import validate_temperature_profile

PARAMETERS = json.loads((Path(__file__).parent / "static/parameters.json").read_text(encoding="utf-8"))


def parse_parameters(values):
    if values.get("Commodity", "avocado") != "avocado":
        raise ValueError("Package simulation is available for avocado only. Other commodities use the browser reference-rate explorer, not avocado kinetics.")
    params = {}
    for field in PARAMETERS:
        value = float(values.get(field["name"], ""))
        if not math.isfinite(value) or value < field["min"] or (field["max"] is not None and value > field["max"]) or (field.get("integer") and not value.is_integer()):
            raise ValueError(f"Check {field['label'].lower()} and its supported range.")
        params[field["name"]] = value
    raw_profile = values.get("TemperatureProfile")
    if raw_profile is not None and raw_profile != "":
        if isinstance(raw_profile, str):
            if len(raw_profile) > 20000:
                raise ValueError("Temperature profile is too large.")
            try:
                raw_profile = json.loads(raw_profile)
            except json.JSONDecodeError as error:
                raise ValueError("Invalid temperature profile.") from error
        params["TemperatureProfile"] = raw_profile
    params["TemperaturePointsPerDay"] = float(values.get("TemperaturePointsPerDay", 1))
    params["TemperatureInterpolation"] = values.get("TemperatureInterpolation", "linear")
    validate_temperature_profile(params)
    headspace = params["Vl"] * 1000 - params["Wp"] / 0.001
    if not math.isfinite(headspace) or headspace < 100:
        raise ValueError("Headspace must be at least 100 mL. Increase package volume or reduce fruit mass.")
    return params


def summarize(result, params):
    steps = len(result["TimesInDays"]) - 1
    tail_start = max(math.floor(steps * 0.9), steps - 21600)
    tail_hours = (steps - tail_start) / 3600
    gases = []
    for field, key, label, unit, tolerance in (
        ("Oxy_pct", "oxygen", "Oxygen", "%", 0.02),
        ("CO2_pct", "co2", "Carbon dioxide", "%", 0.02),
        ("FinalEthy_ppm", "ethylene", "Ethylene", "ppm", 0.005),
    ):
        values = result[field]
        tail_range = float(np.ptp(values[tail_start:]))
        dose = float(np.trapz(values, dx=1 / 3600))
        gases.append({"key": key, "label": label, "unit": unit, "end": float(values[-1]),
                      "min": float(np.min(values)), "max": float(np.max(values)),
                      "peak_day": float(result["TimesInDays"][int(np.argmax(values))]),
                      "auc_hours": dose, "mean": dose / (steps / 3600), "tail_range": tail_range,
                      "settled": tail_hours >= 1 and tail_range <= max(tolerance, abs(float(values[-1])) * 0.01)})
    return {"gases": gases, "steps": steps, "tail_hours": tail_hours,
            "end_rates": result["end_rates"],
            "headspace_l": params["Vl"] - params["Wp"], "duration_days": params["Test_days"],
            "scavenger": {"active": params["mryan"] > 0, "capacity": float(result["qryanmax_ppm"]),
                          "remaining": float(result["rem_scavenger_capacity_ppm"]),
                          "exhausted_day": None if result["scavenger_done_day"] is None else float(result["scavenger_done_day"])}}
