"""Read-only audit of a locally supplied scientific evidence directory.

No model code is imported or executed, no fitting is performed, and no files or
network resources are written. Generated prediction rows remain predictions.
Run with the extracted Fresh_Produce_Complete_Gas_Database directory; optionally
pass --archive to record the original ZIP checksum. Output is sanitized JSON.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
from collections import Counter
from pathlib import Path


FILES = {
    "selected_models": "selected/01_selected_model_registry.csv",
    "generated_predictions": "selected/02_predicted_rates_and_RQ.csv",
    "parameters": "selected/03_parameters_long.csv",
    "published_anchor_checks": "selected/04_published_anchor_checks.csv",
    "summary_rate_evidence": "supporting/05_UC_Davis_rate_evidence.csv",
    "plum_ranges": "supporting/06_plum_reported_ranges.csv",
    "other_primary_summaries": "supporting/09_other_primary_data.csv",
    "all_references": "supporting/11_all_evidence_references.csv",
    "screened_labels": "supporting/13_screening_audit.csv",
}


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(65536), b""):
            digest.update(block)
    return digest.hexdigest()


def read_rows(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))


def number(raw: str | None) -> float | None:
    if raw is None:
        raise ValueError("Missing scientific numeric field")
    if raw.strip() == "":
        return None
    value = float(raw)
    if not math.isfinite(value):
        raise ValueError("Non-finite scientific numeric value")
    return value


def audit(directory: Path, archive: Path | None = None) -> dict:
    rows = {name: read_rows(directory / relative) for name, relative in FILES.items()}
    evidence = rows["summary_rate_evidence"]
    numeric_issues = []
    unit_issues = []
    for index, row in enumerate(evidence, start=2):
        expected_unit = {"CO2": "mL/kg/h", "C2H4": "uL/kg/h"}.get(row.get("gas"))
        if expected_unit is None or row.get("unit") != expected_unit:
            unit_issues.append({"row": index, "reason": "unknown gas or unexpected source unit"})
        try:
            low, high = number(row["low"]), number(row["high"])
            t_low, t_high = number(row["temperature_low_C"]), number(row["temperature_high_C"])
            if (low is not None and low < 0) or (high is not None and high < 0):
                numeric_issues.append({"row": index, "reason": "negative rate"})
            if low is not None and high is not None and low > high:
                numeric_issues.append({"row": index, "reason": "reversed rate interval"})
            if t_low is not None and t_high is not None and t_low > t_high:
                numeric_issues.append({"row": index, "reason": "reversed temperature interval"})
        except (ValueError, KeyError):
            numeric_issues.append({"row": index, "reason": "invalid numeric evidence"})
    report = {
        "audit_kind": "offline structure and numeric screening; not publication verification",
        "counts": {name: len(records) for name, records in rows.items()},
        "selected_commodity_labels": sorted({row["commodity"] for row in rows["selected_models"]}),
        "summary_commodity_scope_count": len({(row["commodity"], row["scope"]) for row in evidence}),
        "summary_rate_units": dict(Counter(row["unit"] for row in evidence)),
        "summary_qualifiers": dict(Counter(row["qualifier"] for row in evidence)),
        "numeric_issues": numeric_issues,
        "unit_issues": unit_issues,
        "file_sha256": {name: sha256(directory / relative) for name, relative in FILES.items()},
        "scientific_warnings": [
            "Generated predictions are not experimental observations or a validation dataset.",
            "UC Davis summary ranges are not paired independent biological replicates.",
            "Guava low-temperature ethylene summaries and 21 C endpoint have different ages.",
            "Plum ethylene unit remains unresolved in the indexed original abstract.",
            "Cantaloupe intact and fresh-cut observations cannot supply one temperature series.",
            "Pear tissue-volume rates need an explicit compatible mass conversion.",
            "Archive selection and PASS labels do not establish original-publication verification.",
        ],
    }
    if archive is not None:
        report["archive_sha256"] = sha256(archive)
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--archive", type=Path)
    arguments = parser.parse_args()
    print(json.dumps(audit(arguments.directory, arguments.archive), indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
