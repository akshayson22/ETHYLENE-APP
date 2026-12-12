"""Synthetic local timing; no production requests and no biological validation."""
import json
from pathlib import Path
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from commodity_models import simulate_case, REGISTRY  # noqa: E402

BASE = {"Wp": 0.0001, "StorageTemperature": 10, "Test_days": 15, "ScenarioMode": "exploratory",
        "FreeHeadspaceL": 10000, "EngineeringAcknowledged": True, "mryan": 0,
        "Perforationdiamicron": 0, "NumberofPerfo": 0}


for commodity in ("apple", "banana", "feijoa"):
    model = REGISTRY["models"][commodity]
    params = BASE | {"Commodity": commodity, "Test_days": model.get("max_package_hours", 360)/24,
                     "StorageTemperature": sum(model["temperature"])/2}
    start = time.perf_counter()
    result = simulate_case(params)
    print(json.dumps({"commodity": commodity, "seconds": time.perf_counter()-start,
                      "valid": result["valid"], "rows": len(result["rows"]), "steps": result["summary"]["steps"]}), flush=True)
    assert len(result["rows"]) <= 1200
