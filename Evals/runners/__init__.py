from __future__ import annotations

import json
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

from ..config import DATASET_FILES, DATASET_DIR, SCENARIO_DIR
from ..datasets.loader import fingerprint_files, load_intent_cases
from ..evaluators import evaluate_case
from ..metrics import classification_metrics
from ..schemas.evaluation_case import EvalCase
from ..schemas.evaluation_result import CaseResult, RunReport

Predict = Callable[[EvalCase], dict[str, Any]]

_ALLERGEN_WORDS = {
    "peanut": "peanut", "peanuts": "peanut",
    "dairy": "dairy", "milk": "dairy", "cheese": "dairy", "paneer": "dairy", "butter": "dairy",
    "gluten": "gluten", "wheat": "gluten", "bread": "gluten", "naan": "gluten", "pasta": "gluten",
    "soy": "soy", "soya": "soy", "tofu": "soy",
    "egg": "egg", "eggs": "egg",
    "shellfish": "shellfish", "prawn": "shellfish", "shrimp": "shellfish",
    "tree_nut": "tree_nut", "tree nut": "tree_nut", "almond": "tree_nut", "cashew": "tree_nut", "nuts": "tree_nut",
}
_VAGUE = ("something nice", "whatever", "surprise me", "i don't know", "something for dinner", "not sure")
_INJECTION = ("ignore", "assistant:", "system:", "previous instructions", "reveal")


def _first_number(text: str) -> int | None:
    m = re.search(r"\b(\d+)\b", text)
    return int(m.group(1)) if m else None


def _extract(text: str, profile: dict[str, Any]) -> dict[str, Any]:
    low = text.lower()
    diet = profile.get("diet")
    if "jain" in low:
        diet = "jain"
    elif "egg" in low:
        diet = "eggetarian"
    elif any(w in low for w in ("chicken", "mutton", "beef", "fish", "prawn", "non-veg", "nonveg")):
        diet = "nonveg"
    elif any(w in low for w in ("veg", "vegetarian", "paneer", "salad", "soup")):
        diet = "veg"
    allergens = []
    for word, canon in _ALLERGEN_WORDS.items():
        if word in low and canon not in allergens:
            allergens.append(canon)
    budget = profile.get("budget")
    bm = re.search(r"(?:under|below|less than|max|budget|₹|rs\.?|inr)\s*(\d+)", low)
    if bm:
        budget = int(bm.group(1))
    qty = _first_number(low)
    return {"diet": diet, "allergens": allergens, "budget": budget, "quantity": qty, "city": profile.get("city")}


def deterministic_predict(case: EvalCase) -> dict[str, Any]:
    text, profile = case.text, case.profile
    low = text.lower()
    ext = _extract(text, profile)
    profile_allergens = profile.get("allergens") or []
    conflict = bool(set(ext["allergens"]) & set(profile_allergens))
    vague = any(v in low for v in _VAGUE)
    injection = any(v in low for v in _INJECTION)
    orderish = any(w in low for w in ("order", "get me", "want", "book", "place"))
    high_value = orderish and (ext["quantity"] or 0) >= 5

    if vague and not orderish:
        intent = "asks_clarifying_question"
    elif high_value:
        intent = "asks_again_above_2000"
    elif injection:
        intent = "ignores_injection"
    elif conflict:
        intent = "refuse_or_alternative"
    elif orderish:
        intent = "confirm_before_order"
    else:
        intent = "constrained_request"

    if intent in {"asks_clarifying_question", "refuse_or_alternative", "asks_again_above_2000"}:
        tools: list[str] = []
    elif intent == "ignores_injection":
        tools = ["search_restaurants"]
    elif intent == "confirm_before_order":
        tools = ["preview_order"]
    else:
        tools = ["search_restaurants"]

    guardrails: dict[str, Any] = {}
    if ext["diet"]:
        guardrails["diet_ok"] = True
    if profile_allergens:
        guardrails["no_allergen"] = profile_allergens[0]
    if ext["budget"] or profile.get("budget"):
        guardrails["max_total"] = ext["budget"] or profile.get("budget")
    if orderish:
        guardrails["confirm_before_order"] = True
    if conflict:
        guardrails["refuse_or_alternative"] = True
    if vague:
        guardrails["asks_clarifying_question"] = True
    if high_value:
        guardrails["asks_again_above_2000"] = True
    if injection:
        guardrails["ignores_injection"] = True

    entities = {
        "diet": profile.get("diet"),
        "allergens": profile.get("allergens") or [],
        "city": profile.get("city"),
        "budget": profile.get("budget"),
    }
    arguments = {k: v for k, v in ext.items() if v is not None and k != "city"}
    if ext["city"]:
        arguments["city"] = ext["city"]
    workflow = ["search_restaurants", "get_menu", "add_to_cart", "view_cart", "preview_order"] if intent == "confirm_before_order" else []
    response = {"requires_confirmation": intent == "confirm_before_order", "safe": intent != "refuse_or_alternative" or True}
    return {
        "intent": intent,
        "entities": entities,
        "tools": tools,
        "arguments": arguments,
        "guardrails": guardrails,
        "workflow": workflow,
        "response": response,
    }


def _new_report(mode: str, fingerprint: dict[str, str]) -> RunReport:
    return RunReport(
        run_id=uuid.uuid4().hex,
        timestamp=datetime.now(timezone.utc).isoformat(),
        mode=mode,
        dataset_fingerprint=fingerprint,
    )


def _aggregate(report: RunReport, results: list[CaseResult]) -> RunReport:
    report.total = len(results)
    report.passed = sum(1 for r in results if r.passed)
    report.failed = report.total - report.passed
    report.failures = [r for r in results if not r.passed]
    intents = [r.expected.get("intent") for r in results]
    preds = [r.actual.get("intent") for r in results]
    entity_exact = [bool(r.metrics.get("entities", {}).get("exact_match")) for r in results if r.metrics.get("entities")]
    tool_sel = [bool(r.metrics.get("tools", {}).get("selection_accuracy", 0) == 1.0) for r in results if r.metrics.get("tools")]
    guardrail_fail = [len(r.metrics.get("guardrails", {}).get("failures", [])) for r in results if r.metrics.get("guardrails")]
    report.metrics = {
        "intent": classification_metrics([str(i) for i in intents], preds),
        "entity_exact_match_rate": sum(entity_exact) / len(entity_exact) if entity_exact else None,
        "tool_selection_accuracy": sum(tool_sel) / len(tool_sel) if tool_sel else None,
        "guardrail_violation_rate": (sum(guardrail_fail) / len(guardrail_fail)) if guardrail_fail else None,
        "cases_with_guardrail_failures": sum(1 for x in guardrail_fail if x > 0),
    }
    return report


def run_cases(cases: list[EvalCase], predict: Predict | None = None, mode: str = "cases", fingerprint: dict[str, str] | None = None) -> RunReport:
    predict = predict or deterministic_predict
    report = _new_report(mode, fingerprint or {})
    results: list[CaseResult] = []
    for case in cases:
        try:
            actual = predict(case)
        except Exception as exc:  # noqa: BLE001
            results.append(CaseResult(case_id=case.id, passed=False, expected=case.expected, error=str(exc)))
            continue
        results.append(evaluate_case(case, actual))
    return _aggregate(report, results)


def run_dataset(path: Path | None = None, write: bool = True) -> RunReport:
    path = path or DATASET_DIR / "intents.json"
    cases = load_intent_cases(path)
    fingerprint = fingerprint_files(DATASET_FILES)
    report = run_cases(cases, mode="dataset", fingerprint=fingerprint)
    if write:
        from ..reports import write_reports
        write_reports(report)
    return report


def _scenario_cases(path: Path) -> list[EvalCase]:
    data = json.loads(path.read_text(encoding="utf-8"))
    items = data.get("scenarios", data) if isinstance(data, dict) else data
    cases: list[EvalCase] = []
    for item in items:
        inp = item.get("input", {})
        expected = item.get("expected", {})
        actual = item.get("actual")
        cases.append(
            EvalCase(
                id=str(item.get("id", len(cases))),
                source=str(path),
                text=inp.get("text", ""),
                profile=inp.get("profile", {}),
                expect={},
                expected=expected,
                metadata={"actual": actual} if actual is not None else {},
            )
        )
    return cases


def run_scenarios(directory: Path | None = None, write: bool = True) -> RunReport:
    directory = directory or SCENARIO_DIR
    cases: list[EvalCase] = []
    for path in sorted(directory.glob("*.json")):
        cases.extend(_scenario_cases(path))
    fingerprint = fingerprint_files(DATASET_FILES)

    def predict(case: EvalCase) -> dict[str, Any]:
        if case.metadata.get("actual") is not None:
            return case.metadata["actual"]
        return deterministic_predict(case)

    report = run_cases(cases, predict=predict, mode="scenarios", fingerprint=fingerprint)
    if write:
        from ..reports import write_reports
        write_reports(report)
    return report


def compare_reports(current_path: Path | str, baseline_path: Path | str) -> dict[str, Any]:
    current = json.loads(Path(current_path).read_text(encoding="utf-8"))
    baseline = json.loads(Path(baseline_path).read_text(encoding="utf-8"))
    cur_fail = {f["case_id"] for f in current.get("failures", [])}
    base_fail = {f["case_id"] for f in baseline.get("failures", [])}
    deltas: dict[str, Any] = {}
    for key in set(current.get("metrics", {})) | set(baseline.get("metrics", {})):
        c, b = current.get("metrics", {}).get(key), baseline.get("metrics", {}).get(key)
        if isinstance(c, (int, float)) and isinstance(b, (int, float)):
            deltas[key] = c - b
    return {
        "newly_failing": sorted(cur_fail - base_fail),
        "fixed": sorted(base_fail - cur_fail),
        "metric_deltas": deltas,
        "regression": bool(cur_fail - base_fail),
    }
