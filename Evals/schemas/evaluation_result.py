from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class CaseResult:
    case_id: str
    passed: bool
    failures: list[str] = field(default_factory=list)
    expected: dict[str, Any] = field(default_factory=dict)
    actual: dict[str, Any] = field(default_factory=dict)
    metrics: dict[str, Any] = field(default_factory=dict)
    error: str | None = None


@dataclass
class RunReport:
    run_id: str
    timestamp: str
    mode: str
    dataset_fingerprint: dict[str, str]
    total: int = 0
    passed: int = 0
    failed: int = 0
    skipped: int = 0
    metrics: dict[str, Any] = field(default_factory=dict)
    failures: list[CaseResult] = field(default_factory=list)
    artifacts: dict[str, str] = field(default_factory=dict)
