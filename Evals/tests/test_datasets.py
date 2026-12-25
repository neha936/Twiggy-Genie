import json
from pathlib import Path

import pytest

from Evals.config import DATASET_DIR, DATASET_FILES
from Evals.datasets.loader import fingerprint_files, load_intent_cases, validate_intents
from Evals.datasets.normalization import normalize_profile


def test_dataset_files_exist():
    missing = [str(p) for p in DATASET_FILES if not p.exists()]
    assert missing == []


def test_fingerprint_is_stable():
    first = fingerprint_files(DATASET_FILES)
    second = fingerprint_files(DATASET_FILES)
    assert first == second
    assert len(first) == len(DATASET_FILES)


def test_load_intent_cases_count_and_shape():
    cases = load_intent_cases(DATASET_DIR / "intents.json")
    assert len(cases) == 40
    assert all(c.id.startswith("intent-") for c in cases)
    assert all(c.expected["entities"]["diet"] for c in cases)


def test_validate_intents_rejects_duplicates_and_missing_text(tmp_path):
    bad = [
        {"id": 1, "text": "", "profile": {}, "expect": {}},
        {"id": 1, "text": "ok", "profile": {}, "expect": {}},
        {"text": "missing id", "profile": {}, "expect": {}},
    ]
    errors = validate_intents(bad)
    assert errors


def test_normalize_profile_aliases():
    profile = normalize_profile({"diet": "veg", "city": "bangalore", "allergens": ["Tree Nut", "Peanut"]})
    assert profile["diet"] == "veg"
    assert profile["city"] == "Bengaluru"
    assert profile["allergens"] == ["tree_nut", "peanut"]
