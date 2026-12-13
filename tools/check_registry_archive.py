"""Reconcile matching literature data without extracting or running ZIP content."""
import csv
import io
import json
import sys
from pathlib import Path
from zipfile import ZipFile


def rows(archive, member):
    entry = archive.getinfo("Fresh_Produce_Complete_Gas_Database/" + member)
    if entry.file_size > 1_000_000:
        raise ValueError(f"Oversized evidence file: {member}")
    with archive.open(entry) as stream:
        return list(csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig")))


def compare(archive, models):
    expected = {"banana": {}, "feijoa": {}, "conference-pear": {}}
    for row in rows(archive, "selected/03_parameters_long.csv"):
        name = row["commodity"].lower()
        if name == "avocado":  # Different paper, not the legacy app solver
            continue
        if name == "pear":
            params = expected["conference-pear"]
            key = row["parameter"]
        else:
            params = expected[name].setdefault(row["gas"], {})
            key = row["parameter"].replace("Vmax_", "V_").removesuffix("_mol")
        value = json.loads(row["value"])
        if params.setdefault(key, value) != value:
            raise ValueError(f"Conflicting entries for {name} {key}")
    for name, params in expected.items():
        if models[name]["params"] != params:
            raise ValueError(f"Coefficient mismatch: {name}")

    observations = {"mango": {}, "guava": {}, "plum": {}}
    for row in rows(archive, "supporting/09_other_primary_data.csv"):
        name = row["commodity"].lower()
        if name not in ("mango", "guava"):
            continue
        gas = row["gas"]
        unit = "mL/kg/h" if name == "mango" else ("umol/kg/h" if gas == "C2H4" else "mmol/kg/h")
        if row["unit"] != unit:
            raise ValueError(f"Unexpected units for {name} {gas}")
        field = "ethylene" if gas == "C2H4" else gas.lower()
        observations[name].setdefault(float(row["T_C"]), {})[field] = float(row["value"])
    for row in rows(archive, "supporting/06_plum_reported_ranges.csv"):
        if row["O2_CO2_unit"] != "mL/kg/h" or "unresolved" not in row["ethylene_unit"]:
            raise ValueError("Re-review plum units before use")
        observations["plum"][float(row["temperature_C"])] = {
            gas.lower(): [float(row[gas + "_low"]), float(row[gas + "_high"])]
            for gas in ("O2", "CO2")
        } | {"ethylene_reported": [float(row["ethylene_low_reported"]), float(row["ethylene_high_reported"])]}
    for name, series in observations.items():
        actual = models[name]["research_evidence"]["anchors"]
        if len(series) != len(actual) or any(
            series.get(row["temperature_c"]) != {k: v for k, v in row.items() if k not in ("context", "temperature_c")}
            for row in actual
        ):
            raise ValueError(f"Anchor mismatch: {name}")


if __name__ == "__main__":
    registry = Path(__file__).resolve().parents[1] / "static" / "commodity-models.json"
    with ZipFile(sys.argv[1]) as archive:
        compare(archive, json.loads(registry.read_text(encoding="utf-8"))["models"])
    print("Matched banana, feijoa and Conference pear parameters and mango, guava and plum anchors.")
