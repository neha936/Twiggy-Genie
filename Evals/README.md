# FoodPilot Evals

Deterministic evaluation framework for FoodPilot AI. It loads the read-only `dataset/` files, runs dataset and scenario cases through pluggable predictors, scores intent/entities/tools/arguments/guardrails/workflows/responses, and writes JSON/CSV/Markdown reports under `Evals/reports/`.

## Scope

- Deterministic mode is the default and never calls Gemini.
- `--suite llm` is explicit opt-in only: it calls a running backend's `/api/v1/agent/chat`, uses real Gemini, and records latency/tool/confirmation/provider metrics without keys.
- No real orders are placed by evals; predictors are deterministic rules, scenario `actual` outputs, or live agent responses.
- `dataset/` is never modified.

## Layout

- `datasets/`: read-only loaders, validation, normalization, expectation derivation, fingerprints.
- `schemas/`: `EvalCase`, `CaseResult`, `RunReport`.
- `evaluators/`: intent, entity, tool/argument, guardrail, workflow, response checks.
- `metrics/`: classification P/R/F1, entity, tool, workflow, safety metrics.
- `runners/`: dataset runner, scenario runner, deterministic predictor, regression comparison.
- `reports/`: JSON/CSV/Markdown report writer.
- `scenarios/`: intent, guardrail, workflow, adversarial JSON scenarios.
- `fixtures/`: baseline expectations.
- `tests/`: pytest coverage.

## Commands

From the repo root, using the Backend virtualenv:

```powershell
.\Backend\venv\Scripts\python.exe -m pytest Evals\tests -q
.\Backend\venv\Scripts\python.exe Evals\run_evals.py --suite deterministic
# Live Gemini evals require a running backend and are explicit opt-in:
# .\Backend\venv\Scripts\python.exe Evals\run_evals.py --suite llm --limit 5 --base-url http://127.0.0.1:8000
```

Reports are written to `Evals/reports/latest.json`, `latest.md`, and timestamped `eval_*` files.

## Regression

Compare two report JSON files:

```powershell
.\Backend\venv\Scripts\python.exe -c "from Evals.runners import compare_reports; import json; print(json.dumps(compare_reports('Evals/reports/latest.json','Evals/reports/baseline.json'), indent=2))"
```

`compare_reports` reports `newly_failing`, `fixed`, `metric_deltas`, and whether a regression exists.
