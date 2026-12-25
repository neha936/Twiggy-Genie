from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

from ..schemas.evaluation_case import EvalCase
from .normalization import derive_expected, normalize_profile


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def fingerprint_files(paths: list[Path]) -> dict[str, str]:
    return {str(p): sha256_file(p) for p in paths if p.exists()}


def load_intents(path: Path) -> list[dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError("intents.json must be a list")
    return data


def validate_intents(data: list[dict[str, Any]]) -> list[str]:
    errors: list[str] = []
    seen: set[int] = set()
    for idx, item in enumerate(data):
        if not isinstance(item, dict):
            errors.append(f"item {idx}: not an object")
            continue
        iid = item.get("id")
        if not isinstance(iid, int) or iid in seen:
            errors.append(f"item {idx}: missing/duplicate id {iid!r}")
        seen.add(iid)
        if not isinstance(item.get("text"), str) or not item["text"].strip():
            errors.append(f"item {idx}: empty text")
        if not isinstance(item.get("profile"), dict):
            errors.append(f"item {idx}: profile must be object")
        if not isinstance(item.get("expect"), dict):
            errors.append(f"item {idx}: expect must be object")
    return errors


def load_intent_cases(path: Path) -> list[EvalCase]:
    data = load_intents(path)
    errors = validate_intents(data)
    if errors:
        raise ValueError("Invalid intents.json: " + "; ".join(errors[:10]))
    cases: list[EvalCase] = []
    for item in data:
        profile = normalize_profile(item.get("profile") or {})
        expect = item.get("expect") or {}
        cases.append(
            EvalCase(
                id=f"intent-{item['id']}",
                source="dataset/intents.json",
                text=item["text"],
                profile=profile,
                expect=expect,
                expected=derive_expected(profile, expect),
                metadata={"dataset_id": item["id"], "raw_expect": expect},
            )
        )
    return cases
