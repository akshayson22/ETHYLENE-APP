"""Keep the broader reference library separate from avocado package kinetics."""
import json
from pathlib import Path

import pytest

from calculations import run_simulation
from presentation import PARAMETERS, parse_parameters


def test_catalog_is_bounded_and_only_avocado_has_package_kinetics():
    data = json.loads((Path(__file__).parent / "static/commodities.json").read_text(encoding="utf-8"))
    assert len(data["commodities"]) == 20
    assert [row["id"] for row in data["commodities"] if row.get("package_model")] == ["avocado"]
    assert len(json.dumps(data).encode()) < 20000
    assert next(field for field in PARAMETERS if field["name"] == "StorageTemperature")["default"] == 5


@pytest.mark.parametrize("commodity", ["apple", "banana", "unknown", ""])
def test_non_avocado_cannot_silently_run_avocado_model(commodity):
    params = {field["name"]: field["default"] for field in PARAMETERS} | {"Commodity": commodity}
    with pytest.raises(ValueError, match="avocado"):
        parse_parameters(params)
    with pytest.raises(ValueError, match="avocado"):
        run_simulation(params)
