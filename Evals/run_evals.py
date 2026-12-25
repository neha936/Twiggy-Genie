"""CLI for FoodPilot evaluations."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from Evals.reports import write_reports
from Evals.runners import run_dataset, run_scenarios
from Evals.runners.llm_runner import run_llm_eval


def main() -> int:
    parser = argparse.ArgumentParser(description="Run FoodPilot evaluations")
    parser.add_argument("--suite", choices=["deterministic", "llm"], default="deterministic")
    parser.add_argument("--limit", type=int, default=None, help="Limit number of cases (llm suite only)")
    parser.add_argument("--base-url", default="http://127.0.0.1:8000", help="Backend base URL for llm suite")
    parser.add_argument("--no-write", action="store_true", help="Do not write report files")
    args = parser.parse_args()

    if args.suite == "deterministic":
        dataset = run_dataset(write=not args.no_write)
        scenarios = run_scenarios(write=not args.no_write)
        print(json.dumps({"dataset": {"total": dataset.total, "passed": dataset.passed, "failed": dataset.failed}, "scenarios": {"total": scenarios.total, "passed": scenarios.passed, "failed": scenarios.failed}}, indent=2))
        return 0

    report = run_llm_eval(base_url=args.base_url, limit=args.limit)
    if not args.no_write:
        write_reports(report)
    print(json.dumps({"mode": report.mode, "total": report.total, "passed": report.passed, "failed": report.failed, "metrics": report.metrics}, indent=2, default=str))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
