from Evals.evaluators import evaluate_case, evaluate_guardrails, evaluate_workflow, validate_arguments
from Evals.metrics import classification_metrics, entity_metrics, prf1, tool_metrics
from Evals.schemas.evaluation_case import EvalCase


def make_case(expected):
    return EvalCase(id="c1", source="test", text="x", profile={}, expect={}, expected=expected)


def test_prf1_perfect_and_zero():
    assert prf1(2, 0, 0)["f1"] == 1.0
    assert prf1(0, 1, 1)["f1"] == 0.0


def test_classification_metrics():
    m = classification_metrics(["a", "b", "a"], ["a", "a", "a"])
    assert m["accuracy"] == pytest_approx(2 / 3)
    assert m["per_class"]["a"]["support"] == 2


def pytest_approx(x):
    class A:
        def __eq__(self, other): return abs(other - x) < 1e-9
    return A()


def test_entity_and_tool_metrics():
    assert entity_metrics({"a": 1, "b": 2}, {"a": 1, "b": 2})["exact_match"] is True
    tm = tool_metrics(["a", "b"], ["a", "c"])
    assert tm["missing_tools"] == ["b"]
    assert tm["unexpected_tools"] == ["c"]


def test_validate_arguments_schema():
    schema = {"required": ["city"], "properties": {"city": {"type": "string"}, "budget": {"type": "integer", "minimum": 1}}}
    assert validate_arguments({"city": "Delhi", "budget": 100}, schema)["valid"] is True
    assert validate_arguments({"city": "Delhi", "budget": 0}, schema)["valid"] is False
    assert validate_arguments({}, schema)["valid"] is False


def test_evaluate_case_pass_and_fail():
    case = make_case({"intent": "search", "guardrails": {"diet_ok": True}, "tools": ["search_restaurants"]})
    ok = evaluate_case(case, {"intent": "search", "guardrails": {"diet_ok": True}, "tools": ["search_restaurants"], "entities": {}, "arguments": {}, "workflow": [], "response": {}})
    assert ok.passed is True
    bad = evaluate_case(case, {"intent": "order", "guardrails": {"diet_ok": False}, "tools": ["place_order"], "entities": {}, "arguments": {}, "workflow": [], "response": {}})
    assert bad.passed is False
    assert bad.failures


def test_evaluate_workflow_order():
    assert evaluate_workflow(["a", "b"], ["a", "x", "b"])["passed"] is True
    assert evaluate_workflow(["a", "b"], ["a"])["passed"] is False
