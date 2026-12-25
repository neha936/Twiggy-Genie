"""Cart MCP tools."""

from __future__ import annotations

from mcp.server.fastmcp import Context

from foodpilot_mcp.registry import mcp
from foodpilot_mcp.services import backend
from foodpilot_mcp.tools._common import run


@mcp.tool(
    name="add_to_cart",
    description=(
        "Add a dish to the authenticated user's cart by dataset dish ID such as "
        "D0001, or increment its quantity if already present. Use after the user "
        "chooses a dish from get_menu or search results. Accepts dish_id and "
        "quantity (1-100). Requires Bearer authentication. Changes user cart "
        "data but never places an order. Backend services enforce open "
        "restaurants, diet, declared allergens, and server-side prices."
    ),
)
async def add_to_cart(ctx: Context, dish_id: str, quantity: int) -> dict:
    """Add or increment a cart line through the existing cart service."""
    if not dish_id or len(dish_id) > 16:
        return {"success": False, "message": "Invalid dish_id", "error": {"code": "INVALID_ARGUMENT"}}
    if not 1 <= quantity <= 100:
        return {"success": False, "message": "quantity must be between 1 and 100", "error": {"code": "INVALID_ARGUMENT"}}
    return await run(ctx, "Cart updated", backend.add_to_cart, dish_id, quantity)


@mcp.tool(
    name="view_cart",
    description=(
        "View the authenticated user's active cart, current server-side prices, "
        "per-restaurant subtotals, delivery fee, grand total, and budget status. "
        "Use before preview_order or when the user asks what is in the cart. "
        "Accepts no arguments. Requires Bearer authentication. Read-only: it "
        "does not change user data or place orders."
    ),
)
async def view_cart(ctx: Context) -> dict:
    """Return the caller's active cart."""
    return await run(ctx, "Cart retrieved", backend.view_cart)
