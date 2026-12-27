"""Tool declarations and safe execution for the eight FoodPilot MCP tools."""

from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy.orm import Session

from app.guardrails import check_dish, screen_untrusted_text
from app.models.user import User
from app.schemas.commerce import DishOut, OrderConfirmIn, OrderPreviewIn, RestaurantOut
from app.services import cart_service, dish_service, order_service, restaurant_service

FUNCTION_DECLARATIONS: list[dict[str, Any]] = [
    {
        "name": "search_restaurants",
        "description": "Search restaurants with optional q, city, cuisine, veg_only, price_band, min_rating, is_open, sort, order, limit, offset.",
        "parameters": {
            "type": "object",
            "properties": {
                "q": {"type": "string"}, "city": {"type": "string"}, "cuisine": {"type": "string"},
                "veg_only": {"type": "boolean"}, "price_band": {"type": "integer"}, "min_rating": {"type": "number"},
                "is_open": {"type": "boolean"}, "sort": {"type": "string", "enum": ["name", "rating", "price_band", "price"]},
                "order": {"type": "string", "enum": ["asc", "desc"]}, "limit": {"type": "integer"}, "offset": {"type": "integer"},
            },
        },
    },
    {
        "name": "get_menu",
        "description": "Get a restaurant menu by restaurant_id such as R001 with per-user diet/allergen annotations.",
        "parameters": {"type": "object", "properties": {"restaurant_id": {"type": "string"}}, "required": ["restaurant_id"]},
    },
    {
        "name": "search_menu",
        "description": "Search the real dish catalog by name/cuisine/diet/price. Returns exact dish_id, restaurant, price, veg_type, allergens and per-user safety flags. Never invent dishes or prices.",
        "parameters": {
            "type": "object",
            "properties": {
                "q": {"type": "string"},
                "restaurant_id": {"type": "string"},
                "diet": {"type": "string"},
                "veg_type": {"type": "string", "enum": ["veg", "egg", "nonveg"]},
                "jain_only": {"type": "boolean"},
                "max_price": {"type": "integer"},
                "min_price": {"type": "integer"},
                "sort": {"type": "string", "enum": ["name", "price", "rating", "prep_minutes"]},
                "order": {"type": "string", "enum": ["asc", "desc"]},
                "limit": {"type": "integer"},
                "offset": {"type": "integer"},
            },
        },
    },
    {
        "name": "add_to_cart",
        "description": "Add dish_id such as D0001 to the user's cart with quantity.",
        "parameters": {
            "type": "object",
            "properties": {"dish_id": {"type": "string"}, "quantity": {"type": "integer", "minimum": 1, "maximum": 100}},
            "required": ["dish_id", "quantity"],
        },
    },
    {
        "name": "update_cart",
        "description": "Update the quantity of an existing cart line item. item_id is the cart item UUID returned by view_cart.",
        "parameters": {
            "type": "object",
            "properties": {"item_id": {"type": "string"}, "quantity": {"type": "integer", "minimum": 1, "maximum": 100}},
            "required": ["item_id", "quantity"],
        },
    },
    {
        "name": "remove_from_cart",
        "description": "Remove a cart line item by item_id (cart item UUID from view_cart).",
        "parameters": {"type": "object", "properties": {"item_id": {"type": "string"}}, "required": ["item_id"]},
    },
    {"name": "view_cart", "description": "View the user's active cart, prices, totals, and budget status.", "parameters": {"type": "object", "properties": {}}},
    {
        "name": "preview_order",
        "description": "Validate cart and return order preview plus confirmation_id. Does not place an order.",
        "parameters": {
            "type": "object",
            "properties": {
                "delivery_address": {"type": "string"}, "customer_lat": {"type": "number"}, "customer_lng": {"type": "number"},
            },
        },
    },
    {
        "name": "place_order",
        "description": "Place order only with a confirmation_id after explicit user approval.",
        "parameters": {"type": "object", "properties": {"confirmation_id": {"type": "string"}}, "required": ["confirmation_id"]},
    },
    {
        "name": "track_order",
        "description": "Track one of the user's orders by order UUID.",
        "parameters": {"type": "object", "properties": {"order_id": {"type": "string"}}, "required": ["order_id"]},
    },
    {
        "name": "cancel_order",
        "description": "Cancel one of the user's orders by order UUID when explicitly requested and still cancellable.",
        "parameters": {"type": "object", "properties": {"order_id": {"type": "string"}}, "required": ["order_id"]},
    },
]

GEMINI_TOOLS = [{"functionDeclarations": FUNCTION_DECLARATIONS}]
TOOL_NAMES = {d["name"] for d in FUNCTION_DECLARATIONS}


def validate_arguments(name: str, args: dict[str, Any]) -> list[str]:
    spec = next((d for d in FUNCTION_DECLARATIONS if d["name"] == name), None)
    if spec is None:
        return ["unknown tool"]
    errors: list[str] = []
    props = spec.get("parameters", {}).get("properties", {})
    for req in spec.get("parameters", {}).get("required", []):
        if req not in args:
            errors.append(f"missing required argument: {req}")
    for key, value in args.items():
        prop = props.get(key)
        if prop is None:
            errors.append(f"unexpected argument: {key}")
            continue
        expected = prop.get("type")
        ok = {"string": isinstance(value, str), "integer": isinstance(value, int) and not isinstance(value, bool), "number": isinstance(value, (int, float)) and not isinstance(value, bool), "boolean": isinstance(value, bool)}.get(expected, True)
        if not ok:
            errors.append(f"{key}: expected {expected}")
        if "enum" in prop and value not in prop["enum"]:
            errors.append(f"{key}: invalid enum value")
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            if "minimum" in prop and value < prop["minimum"]:
                errors.append(f"{key}: below minimum")
            if "maximum" in prop and value > prop["maximum"]:
                errors.append(f"{key}: above maximum")
    return errors


def _restaurant_brief(item) -> dict[str, Any]:
    payload = RestaurantOut.model_validate(item).model_dump(mode="json")
    screen = screen_untrusted_text(payload.get("description"))
    payload["prompt_injection_risk"] = bool(screen["injection_flags"])
    payload["injection_flags"] = screen["injection_flags"]
    keep = {"id", "name", "city", "cuisine", "rating", "price_band", "is_open", "veg_only", "prompt_injection_risk", "injection_flags"}
    return {k: payload.get(k) for k in keep if k in payload}


def execute_tool(name: str, user: User, session: Session, args: dict[str, Any]) -> dict[str, Any]:
    if name == "search_restaurants":
        items, total = restaurant_service.list_restaurants(
            session,
            q=args.get("q"),
            city=args.get("city") or (user.profile.city if user.profile else None),
            cuisine=args.get("cuisine"),
            veg_only=bool(args.get("veg_only", False)),
            price_band=args.get("price_band"),
            min_rating=args.get("min_rating"),
            is_open=args.get("is_open"),
            sort=args.get("sort", "rating"),
            order=args.get("order", "desc"),
            limit=min(int(args.get("limit", 5)), 10),
            offset=int(args.get("offset", 0)),
        )
        return {"items": [_restaurant_brief(i) for i in items], "total": total}

    if name == "get_menu":
        restaurant = restaurant_service.get_restaurant(session, str(args["restaurant_id"]))
        if restaurant is None:
            raise LookupError("Restaurant not found")
        dishes, total = dish_service.list_dishes(session, restaurant_id=restaurant.id, profile=None, sort="rating", order="desc", limit=50, offset=0)
        menu = []
        for dish in dishes:
            check = check_dish(user.profile, dish)
            payload = DishOut.model_validate(dish).model_dump(mode="json")
            payload["allowed_for_you"] = check.allowed
            payload["blocked_reasons"] = check.reasons
            payload["can_order"] = bool(restaurant.is_open and check.allowed)
            menu.append(payload)
        return {"restaurant_id": restaurant.id, "restaurant_name": restaurant.name, "can_order": bool(restaurant.is_open), "items": menu, "total": total}

    if name == "search_menu":
        dishes, total = dish_service.list_dishes(
            session,
            restaurant_id=args.get("restaurant_id"),
            q=args.get("q"),
            diet=args.get("diet"),
            veg_type=args.get("veg_type"),
            jain_only=bool(args.get("jain_only", False)),
            min_price=args.get("min_price"),
            max_price=args.get("max_price"),
            profile=user.profile,
            sort=args.get("sort", "rating"),
            order=args.get("order", "desc"),
            limit=min(int(args.get("limit", 8)), 20),
            offset=int(args.get("offset", 0)),
        )
        items = []
        for dish in dishes:
            check = check_dish(user.profile, dish)
            restaurant = dish.restaurant
            items.append(
                {
                    "id": dish.id,
                    "name": dish.name,
                    "restaurant_id": dish.restaurant_id,
                    "restaurant_name": restaurant.name if restaurant else None,
                    "price": dish.price,
                    "veg_type": dish.veg_type,
                    "jain_friendly": dish.jain_friendly,
                    "spice_level": dish.spice_level,
                    "rating": dish.rating,
                    "prep_minutes": dish.prep_minutes,
                    "allergens": list(dish.allergens or []),
                    "allowed_for_you": check.allowed,
                    "blocked_reasons": check.reasons,
                    "can_order": bool(restaurant and restaurant.is_open and check.allowed),
                }
            )
        return {"items": items, "total": total}

    if name == "add_to_cart":
        return cart_service.add_item(session, user, str(args["dish_id"]), int(args["quantity"])).model_dump(mode="json")

    if name == "update_cart":
        return cart_service.update_item(session, user, uuid.UUID(str(args["item_id"])), int(args["quantity"])).model_dump(mode="json")

    if name == "remove_from_cart":
        return cart_service.remove_item(session, user, uuid.UUID(str(args["item_id"]))).model_dump(mode="json")

    if name == "view_cart":
        return cart_service.get_cart(session, user).model_dump(mode="json")

    if name == "preview_order":
        preview = order_service.preview_order(
            session,
            user,
            OrderPreviewIn(
                delivery_address=args.get("delivery_address"),
                customer_lat=args.get("customer_lat"),
                customer_lng=args.get("customer_lng"),
            ),
        )
        return preview.model_dump(mode="json")

    if name == "place_order":
        return order_service.place_confirmed_order(session, user, OrderConfirmIn(confirmation_id=str(args["confirmation_id"]))).model_dump(mode="json")

    if name == "track_order":
        return order_service.get_order(session, user, uuid.UUID(str(args["order_id"]))).model_dump(mode="json")

    if name == "cancel_order":
        return order_service.cancel_order(session, user, uuid.UUID(str(args["order_id"]))).model_dump(mode="json")

    raise ValueError(f"Unsupported tool: {name}")
