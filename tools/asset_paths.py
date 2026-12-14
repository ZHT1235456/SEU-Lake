"""Resolve stable survey source identifiers without renaming the evidence records."""
import json
from pathlib import Path

BASE = Path(__file__).resolve().parents[1] / "assets"
FILES = json.loads((BASE / "catalog.json").read_text(encoding="utf-8"))


def asset_path(identifier):
    path = (BASE / FILES[identifier]).resolve()
    if not path.is_relative_to(BASE):
        raise ValueError("Asset path leaves the source directory")
    return path
