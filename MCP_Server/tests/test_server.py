from __future__ import annotations

import asyncio

EXPECTED_TOOLS = {
    "search_restaurants",
    "get_menu",
    "add_to_cart",
    "view_cart",
    "preview_order",
    "place_order",
    "track_order",
    "cancel_order",
}


def test_exactly_eight_tools_registered(mcp_server):
    tools = asyncio.run(mcp_server.list_tools())
    names = {tool.name for tool in tools}
    assert names == EXPECTED_TOOLS
    assert len(tools) == 8
    for tool in tools:
        assert tool.description
        assert isinstance(tool.inputSchema, dict)


def test_tool_input_schemas(mcp_server):
    tools = {tool.name: tool for tool in asyncio.run(mcp_server.list_tools())}
    assert tools["get_menu"].inputSchema.get("required") == ["restaurant_id"]
    assert set(tools["add_to_cart"].inputSchema.get("required", [])) == {"dish_id", "quantity"}
    assert tools["place_order"].inputSchema.get("required") == ["confirmation_id"]
    assert tools["track_order"].inputSchema.get("required") == ["order_id"]
    assert tools["cancel_order"].inputSchema.get("required") == ["order_id"]
    assert tools["view_cart"].inputSchema.get("required", []) == []
    assert tools["preview_order"].inputSchema.get("required", []) == []
