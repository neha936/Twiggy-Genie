from __future__ import annotations

import sys
import uuid
from pathlib import Path
from types import SimpleNamespace

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

import foodpilot_mcp.server  # noqa: F401,E402 - registers tools
from foodpilot_mcp.registry import mcp  # noqa: E402


@pytest.fixture
def ctx():
    return SimpleNamespace(
        request_context=SimpleNamespace(
            request=SimpleNamespace(headers={"authorization": "Bearer test-token"})
        )
    )


@pytest.fixture
def user():
    return SimpleNamespace(id=uuid.uuid4(), is_active=True, profile=None)


@pytest.fixture
def mcp_server():
    return mcp
