"""Evaluation configuration."""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATASET_DIR = ROOT / "dataset"
SCENARIO_DIR = ROOT / "Evals" / "scenarios"
REPORT_DIR = ROOT / "Evals" / "reports"
SEED = 7
DATASET_FILES = [
    DATASET_DIR / "restaurants.json",
    DATASET_DIR / "restaurants.csv",
    DATASET_DIR / "dishes.json",
    DATASET_DIR / "dishes.csv",
    DATASET_DIR / "intents.json",
]
