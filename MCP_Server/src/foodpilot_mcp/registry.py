"""FastMCP registry shared by tool modules."""

from __future__ import annotations

from mcp.server.fastmcp import FastMCP

from foodpilot_mcp.config import get_settings

settings = get_settings()
mcp = FastMCP(
    "FoodPilot AI",
    host=settings.mcp_host,
    port=settings.mcp_port,
    json_response=True,
    stateless_http=True,
)
