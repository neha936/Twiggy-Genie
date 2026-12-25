from __future__ import annotations

from app.services import cart_service
from foodpilot_mcp.tools._common import map_exception


def test_guardrail_errors_map_to_safe_codes():
    cases = [
        (cart_service.AllergenConflictError("allergen"), "ALLERGEN_CONFLICT"),
        (cart_service.DietConflictError("diet"), "DIET_CONFLICT"),
        (cart_service.RestaurantClosedError("closed"), "RESTAURANT_CLOSED"),
        (cart_service.DishNotFoundError("missing"), "DISH_NOT_FOUND"),
    ]
    for exc, code in cases:
        result = map_exception(exc)
        assert result["success"] is False
        assert result["error"]["code"] == code
        assert "token" not in result["message"].lower()


def test_unexpected_error_is_internal():
    result = map_exception(RuntimeError("secret database details"))
    assert result["error"]["code"] == "INTERNAL_ERROR"
    assert result["message"] == "Unexpected internal error"
