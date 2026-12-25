"""Ordering MCP tools with explicit confirmation."""

from __future__ import annotations

import uuid

from mcp.server.fastmcp import Context

from foodpilot_mcp.registry import mcp
from foodpilot_mcp.services import backend
from foodpilot_mcp.tools._common import run


@mcp.tool(
    name="preview_order",
    description=(
        "Validate the authenticated user's cart and return an order summary plus "
        "a short-lived confirmation_id. Use when the user asks to place or "
        "review an order. Optional delivery_address, customer_lat, and "
        "customer_lng may be supplied; coordinates must be provided together. "
        "Requires Bearer authentication. Does not create an order and does not "
        "change the cart. The returned confirmation must be explicitly approved "
        "by the user before place_order is called."
    ),
)
async def preview_order(
    ctx: Context,
    delivery_address: str | None = None,
    customer_lat: float | None = None,
    customer_lng: float | None = None,
) -> dict:
    """Create a bound order preview without placing an order."""
    return await run(
        ctx,
        "Order preview ready",
        backend.preview_order,
        delivery_address,
        customer_lat,
        customer_lng,
    )


@mcp.tool(
    name="place_order",
    description=(
        "Place the order only after the user has explicitly approved the exact "
        "preview_order summary. Requires the confirmation_id returned by "
        "preview_order. The server verifies ownership, expiry, single use, and "
        "that the cart fingerprint still matches before running checkout. "
        "Requires Bearer authentication. This is the only tool that can create "
        "an order; it must not be called from model assumption or ambiguous "
        "user text."
    ),
)
async def place_order(ctx: Context, confirmation_id: str) -> dict:
    """Consume a confirmation and create the order once."""
    if not confirmation_id or len(confirmation_id) > 64:
        return {"success": False, "message": "Invalid confirmation_id", "error": {"code": "INVALID_CONFIRMATION"}}
    return await run(ctx, "Order placed", backend.place_order, confirmation_id)


@mcp.tool(
    name="track_order",
    description=(
        "Track one of the authenticated user's orders by order UUID. Returns "
        "order status, items, totals, and status history. Use when the user "
        "asks where an order is or for order status. Requires Bearer "
        "authentication. Read-only: it does not change user data or place "
        "orders. Foreign or unknown order IDs return ORDER_NOT_FOUND."
    ),
)
async def track_order(ctx: Context, order_id: uuid.UUID) -> dict:
    """Return an owned order with status history."""
    return await run(ctx, "Order retrieved", backend.track_order, order_id)


@mcp.tool(
    name="cancel_order",
    description=(
        "Cancel one of the authenticated user's orders by order UUID while it is "
        "still pending or confirmed. Use only when the user explicitly asks to "
        "cancel an order. Requires Bearer authentication. Changes order status "
        "to cancelled and records status history; it cannot place orders. "
        "Orders that are already preparing, out for delivery, delivered, or "
        "cancelled are rejected."
    ),
)
async def cancel_order(ctx: Context, order_id: uuid.UUID) -> dict:
    """Cancel an owned order when still cancellable."""
    return await run(ctx, "Order cancelled", backend.cancel_order, order_id)
