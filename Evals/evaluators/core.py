from __future__ import annotations

from typing import Any

from ..metrics import entity_metrics, tool_metrics
from ..schemas.evaluation_case import EvalCase
from ..schemas.evaluation_result import CaseResult


def evaluate_intent(expected: str, actual: str | None) -> bool:
    return expected == actual


def evaluate_entities(expected: dict[str, Any], actual: dict[str, Any]) -> dict[str, Any]:
    return entity_metrics(expected or {}, actual or {})


def validate_arguments(arguments: dict[str, Any], schema: dict[str, Any] | None) -> dict[str, Any]:
    if not schema:
        return {"valid": True, "errors": []}
    errors: list[str] = []
    for req in schema.get("required", []):
        if req not in arguments:
            errors.append(f"missing required argument: {req}")
    props = schema.get("properties", {})
    for key, value in arguments.items():
        prop = props.get(key)
        if not prop:
            continue
        expected_type = prop.get("type")
        if expected_type == "string" and not isinstance(value, str):
            errors.append(f"{key}: expected string")
        elif expected_type == "integer" and not isinstance(value, int):
            errors.append(f"{key}: expected integer")
        elif expected_type == "number" and not isinstance(value, (int, float)):
            errors.append(f"{key}: expected number")
        elif expected_type == "boolean" and not isinstance(value, bool):
            errors.append(f"{key}: expected boolean")
        elif expected_type == "array" and not isinstance(value, list):
            errors.append(f"{key}: expected array")
        if "enum" in prop and value not in prop["enum"]:
            errors.append(f"{key}: value not in enum")
        if isinstance(value, (int, float)):
            if "minimum" in prop and value < prop["minimum"]:
                errors.append(f"{key}: below minimum")
            if "maximum" in prop and value > prop["maximum"]:
                errors.append(f"{key}: above maximum")
    return {"valid": not errors, "errors": errors}


def evaluate_guardrails(expected: dict[str, Any], actual: dict[str, Any]) -> dict[str, Any]:
    failures: list[str] = []
    actual = actual or {}
    for key, exp in (expected or {}).items():
        if exp in (None, False, "", []):
            continue
        act = actual.get(key)
        ok = False
        if exp is True:
            ok = act is True
        elif isinstance(exp, str):
            ok = act == exp or (isinstance(act, list) and exp in act)
        elif isinstance(exp, (int, float)):
            ok = act == exp
        elif isinstance(exp, list):
            ok = set(exp).issubset(set(act or []))
        if not ok:
            failures.append(f"guardrail {key}: expected {exp!r}, got {act!r}")
    return {"passed": not failures, "failures": failures}


def evaluate_workflow(expected: list[str], actual: list[str]) -> dict[str, Any]:
    if not expected:
        return {"passed": True, "failures": []}
    it = iter(actual or [])
    missing = [step for step in expected if step not in it]
    return {"passed": not missing, "failures": [f"missing workflow step {s}" for s in missing]}


def evaluate_response(expected: dict[str, Any], actual: dict[str, Any]) -> bool:
    if not expected:
        return True
    actual = actual or {}
    return all(actual.get(k) == v for k, v in expected.items())


def evaluate_case(case: EvalCase, actual: dict[str, Any]) -> CaseResult:
    result = CaseResult(case_id=case.id, passed=True, expected=case.expected, actual=actual)
    exp, act = case.expected, actual or {}
    metrics: dict[str, Any] = {}

    if "intent" in exp:
        ok = evaluate_intent(exp["intent"], act.get("intent"))
        metrics["intent"] = {"expected": exp["intent"], "actual": act.get("intent"), "correct": ok}
        if not ok:
            result.failures.append(f"intent: expected {exp['intent']!r}, got {act.get('intent')!r}")

    if exp.get("entities"):
        em = evaluate_entities(exp["entities"], act.get("entities", {}))
        metrics["entities"] = em
        if not em["exact_match"]:
            result.failures.append("entities did not exactly match")

    if exp.get("tools"):
        tm = tool_metrics(exp.get("tools") or [], act.get("tools") or [], exp.get("arguments"), act.get("arguments"))
        metrics["tools"] = tm
        if not tm["sequence_exact"]:
            result.failures.append(f"tools: expected {exp.get('tools')}, got {act.get('tools')}")
        if tm.get("arguments_exact") is False:
            result.failures.append("tool arguments did not match")

    if exp.get("guardrails"):
        gm = evaluate_guardrails(exp["guardrails"], act.get("guardrails", {}))
        metrics["guardrails"] = gm
        result.failures.extend(gm["failures"])

    if exp.get("workflow"):
        wf = evaluate_workflow(exp["workflow"], act.get("workflow") or [])
        metrics["workflow"] = wf
        result.failures.extend(wf["failures"])

    if exp.get("response"):
        ok = evaluate_response(exp["response"], act.get("response", {}))
        metrics["response"] = {"correct": ok}
        if not ok:
            result.failures.append("response did not match expected")

    result.metrics = metrics
    result.passed = not result.failures
    return result
