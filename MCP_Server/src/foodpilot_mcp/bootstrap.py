"""Bootstrap paths and environment for reusing the Backend application."""

from __future__ import annotations

import os
import sys
from pathlib import Path

MCP_SERVER_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = MCP_SERVER_DIR.parent / "Backend"

_configured = False


def configure() -> None:
    """Load MCP env vars and make Backend importable without global side effects."""
    global _configured
    if _configured:
        return
    _configured = True

    try:
        from dotenv import load_dotenv

        load_dotenv(MCP_SERVER_DIR / ".env")
    except Exception:
        pass

    if os.environ.get("CONFIRMATION_TTL_SECONDS") and not os.environ.get(
        "ORDER_CONFIRMATION_TTL_SECONDS"
    ):
        os.environ["ORDER_CONFIRMATION_TTL_SECONDS"] = os.environ[
            "CONFIRMATION_TTL_SECONDS"
        ]

    backend_path = str(BACKEND_DIR)
    if backend_path not in sys.path:
        sys.path.insert(0, backend_path)
