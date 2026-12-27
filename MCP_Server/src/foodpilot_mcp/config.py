"""MCP server settings."""

from __future__ import annotations

import os
from functools import lru_cache


@lru_cache
def get_settings() -> "McpSettings":
    """Return MCP server settings from environment variables."""
    return McpSettings()


class McpSettings:
    """Lightweight settings; Backend owns JWT/database configuration."""

    def __init__(self) -> None:
        self.mcp_host = os.environ.get("MCP_HOST", "0.0.0.0")
        self.mcp_port = int(os.environ.get("PORT") or os.environ.get("MCP_PORT") or "8001")
        self.mcp_log_level = os.environ.get("MCP_LOG_LEVEL", "INFO").upper()
