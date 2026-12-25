"""FoodPilot MCP server entrypoint."""

from __future__ import annotations

from foodpilot_mcp.registry import mcp
from foodpilot_mcp.tools import cart, discovery, ordering  # noqa: F401 - register tools


def main() -> None:
    """Run the MCP server with Streamable HTTP transport."""
    mcp.run(transport="streamable-http")


if __name__ == "__main__":
    main()
