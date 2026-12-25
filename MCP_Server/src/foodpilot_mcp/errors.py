"""Consistent safe tool responses."""

from __future__ import annotations

from typing import Any


def ok(message: str, data: Any) -> dict[str, Any]:
    """Return a successful structured tool response."""
    return {"success": True, "message": message, "data": data}


def error_response(code: str, message: str) -> dict[str, Any]:
    """Return a safe structured error response."""
    return {
        "success": False,
        "message": message,
        "error": {"code": code},
    }
