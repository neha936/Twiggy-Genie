from __future__ import annotations

import csv
import json
from dataclasses import asdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from ..schemas.evaluation_result import RunReport


def _json_default(value: Any) -> Any:
    if isinstance(value, (set, frozenset)):
        return sorted(value)
    return str(value)


def report_to_dict(report: RunReport) -> dict[str, Any]:
    data = asdict(report)
    data["failures"] = [
        {
            "case_id": f.case_id,
            "passed": f.passed,
            "failures": f.failures,
            "error": f.error,
        }
        for f in report.failures
    ]
    return data


def write_reports(report: RunReport, out_dir: Path | None = None) -> dict[str, str]:
    out_dir = out_dir or Path(__file__).resolve().parents[1] / "reports"
    out_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    json_path = out_dir / f"eval_{report.mode}_{stamp}.json"
    csv_path = out_dir / f"eval_{report.mode}_{stamp}.csv"
    md_path = out_dir / f"eval_{report.mode}_{stamp}.md"
    latest_json = out_dir / "latest.json"
    latest_md = out_dir / "latest.md"

    payload = report_to_dict(report)
    json_path.write_text(json.dumps(payload, indent=2, default=_json_default), encoding="utf-8")
    latest_json.write_text(json.dumps(payload, indent=2, default=_json_default), encoding="utf-8")

    with csv_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["case_id", "passed", "failures", "error"])
        for item in payload["failures"]:
            writer.writerow([item["case_id"], item["passed"], " | ".join(item["failures"]), item["error"] or ""])

    lines = [
        f"# Eval Report: {report.mode}",
        "",
        f"- Run ID: `{report.run_id}`",
        f"- Timestamp: `{report.timestamp}`",
        f"- Dataset fingerprint: `{len(report.dataset_fingerprint)} files`",
        f"- Total: **{report.total}** | Passed: **{report.passed}** | Failed: **{report.failed}** | Skipped: **{report.skipped}**",
        "",
        "## Metrics",
        "",
    ]
    for key, value in sorted(report.metrics.items()):
        lines.append(f"- `{key}`: `{value}`")
    if report.failures:
        lines.extend(["", "## Failures", ""])
        for item in report.failures[:50]:
            lines.append(f"- `{item.case_id}`: {'; '.join(item.failures) or item.error or 'failed'}")
        if len(report.failures) > 50:
            lines.append(f"- ... {len(report.failures) - 50} more")
    md = "\n".join(lines) + "\n"
    md_path.write_text(md, encoding="utf-8")
    latest_md.write_text(md, encoding="utf-8")

    report.artifacts = {
        "json": str(json_path),
        "csv": str(csv_path),
        "markdown": str(md_path),
        "latest_json": str(latest_json),
        "latest_markdown": str(latest_md),
    }
    return report.artifacts
