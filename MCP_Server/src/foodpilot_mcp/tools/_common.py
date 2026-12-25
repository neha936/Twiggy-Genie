"""Shared helpers for MCP tool handlers."""

from __future__ import annotations

from typing import Any, Callable

import anyio
from mcp.server.fastmcp import Context
from sqlalchemy.exc import SQLAlchemyError

from foodpilot_mcp.auth import AuthError, authenticate
from foodpilot_mcp.errors import error_response, ok
from foodpilot_mcp.services import backend


def _confirmation_code(message: str) -> str:
    lowered = message.lower()
    if "already been used" in lowered:
        return "CONFIRMATION_USED"
    if "expired" in lowered:
        return "CONFIRMATION_EXPIRED"
    if "changed" in lowered:
        return "CART_CHANGED"
    return "INVALID_CONFIRMATION"


def map_exception(exc: Exception) -> dict[str, Any]:
    """Map Backend/service exceptions to safe MCP error codes."""
    name = type(exc).__name__
    message = str(exc) or "Request failed"
    if name == "BackendUnavailableError":
        return error_response("BACKEND_UNAVAILABLE", "Backend service is unavailable")
    if isinstance(exc, SQLAlchemyError):
        return error_response("DATABASE_UNAVAILABLE", "Database is unavailable")
    if name == "DishNotFoundError":
        return error_response("DISH_NOT_FOUND", message)
    if name == "RestaurantClosedError":
        return error_response("RESTAURANT_CLOSED", message)
    if name == "AllergenConflictError":
        return error_response("ALLERGEN_CONFLICT", message)
    if name == "DietConflictError":
        return error_response("DIET_CONFLICT", message)
    if name == "CartItemNotFoundError":
        return error_response("CART_ITEM_NOT_FOUND", message)
    if name == "CartError":
        return error_response("CART_ERROR", message)
    if name == "EmptyCartError":
        return error_response("EMPTY_CART", message)
    if name == "BudgetExceededError":
        return error_response("BUDGET_EXCEEDED", message)
    if name == "AddressRequiredError":
        return error_response("ADDRESS_REQUIRED", message)
    if name == "OrderConfirmationError":
        return error_response(_confirmation_code(message), message)
    if name == "OrderNotFoundError":
        return error_response("ORDER_NOT_FOUND", message)
    if name == "OrderError":
        return error_response("ORDER_ERROR", message)
    if name == "RestaurantNotFoundError":
        return error_response("RESTAURANT_NOT_FOUND", message)
    if isinstance(exc, LookupError):
        return error_response("NOT_FOUND", message)
    if isinstance(exc, ValueError):
        return error_response("INVALID_ARGUMENT", message)
    return error_response("INTERNAL_ERROR", "Unexpected internal error")


async def run(
    ctx: Context,
    message: str,
    func: Callable,
    *args: Any,
) -> dict[str, Any]:
    """Authenticate, run a Backend service in a worker thread, and shape the result."""
    try:
        user = await anyio.to_thread.run_sync(authenticate, ctx)
    except AuthError as exc:
        return error_response(exc.code, exc.message)
    except Exception:
        return error_response("AUTH_UNAVAILABLE", "Authentication is unavailable")

    try:
        data = await anyio.to_thread.run_sync(func, user, *args)
    except Exception as exc:
        return map_exception(exc)
    return ok(message, data)
