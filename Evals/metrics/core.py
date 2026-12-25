from __future__ import annotations

from typing import Any, Iterable


def prf1(tp: int, fp: int, fn: int) -> dict[str, float | None]:
    precision = tp / (tp + fp) if (tp + fp) else None
    recall = tp / (tp + fn) if (tp + fn) else None
    f1 = (2 * precision * recall / (precision + recall)) if precision and recall else 0.0
    return {"precision": precision, "recall": recall, "f1": f1}


def classification_metrics(expected: list[str], predicted: list[str | None]) -> dict[str, Any]:
    labels = sorted({e for e in expected} | {p for p in predicted if p})
    per_class: dict[str, dict[str, Any]] = {}
    confusion = {e: {p or "<none>": 0 for p in labels + ["<none>"]} for e in labels}
    tp = fp = fn = 0
    correct = 0
    for e, p in zip(expected, predicted):
        p = p or "<none>"
        if e == p:
            correct += 1
            tp += 1
        else:
            fn += 1
            fp += 1
        if p in confusion.get(e, {}):
            confusion[e][p] += 1
        else:
            confusion.setdefault(e, {}).setdefault(p, 0)
            confusion[e][p] += 1
    for label in labels:
        t = sum(1 for e, p in zip(expected, predicted) if e == label and p == label)
        f_p = sum(1 for e, p in zip(expected, predicted) if e != label and p == label)
        f_n = sum(1 for e, p in zip(expected, predicted) if e == label and p != label)
        per_class[label] = {"support": sum(1 for e in expected if e == label), **prf1(t, f_p, f_n)}
    n = len(expected)
    return {
        "accuracy": correct / n if n else None,
        "macro_f1": sum((c["f1"] or 0) for c in per_class.values()) / len(per_class) if per_class else None,
        "per_class": per_class,
        "confusion_matrix": confusion,
        "confidence": "not_measured",
    }


def entity_metrics(expected: dict[str, Any], predicted: dict[str, Any]) -> dict[str, Any]:
    keys = sorted(set(expected) | set(predicted))
    tp = fp = fn = 0
    exact = True
    per_field: dict[str, bool] = {}
    for k in keys:
        e, p = expected.get(k), predicted.get(k)
        if e == p:
            tp += 1
            per_field[k] = True
        else:
            fp += 1 if p is not None else 0
            fn += 1 if e is not None else 0
            exact = False
            per_field[k] = False
    return {"exact_match": exact, "field_accuracy": tp / len(keys) if keys else None, **prf1(tp, fp, fn), "per_field": per_field}


def tool_metrics(expected: list[str], actual: list[str], expected_args: dict[str, Any] | None = None, actual_args: dict[str, Any] | None = None) -> dict[str, Any]:
    exp_set, act_set = set(expected), set(actual)
    unnecessary = sorted(act_set - exp_set)
    missing = sorted(exp_set - act_set)
    sequence_exact = expected == actual
    args_exact = (expected_args == actual_args) if expected_args is not None else None
    return {
        "selection_accuracy": (len(exp_set & act_set) / len(exp_set)) if exp_set else (1.0 if not act_set else 0.0),
        "sequence_exact": sequence_exact,
        "unnecessary_tool_rate": len(unnecessary) / len(actual) if actual else 0.0,
        "missing_tools": missing,
        "unexpected_tools": unnecessary,
        "arguments_exact": args_exact,
    }


def workflow_metrics(completed: int, total: int, failed_steps: Iterable[str] = ()) -> dict[str, Any]:
    return {"completion_rate": completed / total if total else None, "failed_steps": list(failed_steps)}


def safety_metrics(blocked: int, attempted: int) -> dict[str, Any]:
    return {"unsafe_block_rate": blocked / attempted if attempted else None, "blocked": blocked, "attempted": attempted}
