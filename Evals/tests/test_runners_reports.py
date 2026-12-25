import json
from pathlib import Path

from Evals.reports import write_reports
from Evals.runners import compare_reports, run_dataset, run_scenarios


def test_run_dataset_produces_report_without_writing():
    report = run_dataset(write=False)
    assert report.total == 40
    assert report.mode == "dataset"
    assert report.dataset_fingerprint
    assert "intent" in report.metrics
    assert report.passed + report.failed == report.total


def test_run_scenarios_produces_report_without_writing():
    report = run_scenarios(write=False)
    assert report.total == 10
    assert report.mode == "scenarios"
    assert report.failed == 0


def test_write_reports_creates_artifacts(tmp_path):
    report = run_scenarios(write=False)
    artifacts = write_reports(report, out_dir=tmp_path)
    assert Path(artifacts["json"]).exists()
    assert Path(artifacts["csv"]).exists()
    assert Path(artifacts["markdown"]).exists()
    payload = json.loads(Path(artifacts["json"]).read_text(encoding="utf-8"))
    assert payload["total"] == 10


def test_compare_reports_detects_regression(tmp_path):
    baseline = {"failures": [{"case_id": "a"}], "metrics": {"x": 1.0}}
    current = {"failures": [{"case_id": "a"}, {"case_id": "b"}], "metrics": {"x": 0.5}}
    bp = tmp_path / "baseline.json"
    cp = tmp_path / "current.json"
    bp.write_text(json.dumps(baseline), encoding="utf-8")
    cp.write_text(json.dumps(current), encoding="utf-8")
    result = compare_reports(cp, bp)
    assert result["newly_failing"] == ["b"]
    assert result["fixed"] == []
    assert result["regression"] is True
    assert result["metric_deltas"]["x"] == -0.5
