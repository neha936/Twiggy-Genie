"""Reuse Backend services without duplicating commerce logic."""

from __future__ import annotations

import uuid
from collections.abc import Iterator
from contextlib import contextmanager

from app.core.database import SessionLocal
from app.guardrails import check_dish, screen_untrusted_text
from app.models.user import User
from app.schemas.commerce import (
    DishOut,
    OrderConfirmIn,
    OrderPreviewIn,
    RestaurantOut,
)
from app.services import cart_service, dish_service, order_service, restaurant_service


class BackendUnavailableError(RuntimeError):
    """Raised when the Backend database session cannot be created."""


@contextmanager
def db_session() -> Iterator:
    """Yield a Backend SQLAlchemy session and always close it."""
    if SessionLocal is None:
        raise BackendUnavailableError("Backend database is unavailable")
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


def search_restaurants(user: User, params: dict) -> dict:
    """Search restaurants using the existing SQL-level service."""
    with db_session() as session:
        items, total = restaurant_service.list_restaurants(
            session,
            q=params.get("q"),
            city=params.get("city") or (user.profile.city if user.profile else None),
            cuisine=params.get("cuisine"),
            veg_only=bool(params.get("veg_only", False)),
            price_band=params.get("price_band"),
            min_rating=params.get("min_rating"),
            is_open=params.get("is_open"),
            sort=params.get("sort", "rating"),
            order=params.get("order", "desc"),
            limit=int(params.get("limit", 20)),
            offset=int(params.get("offset", 0)),
        )
        results = []
        for item in items:
            payload = RestaurantOut.model_validate(item).model_dump(mode="json")
            screen = screen_untrusted_text(payload.get("description"))
            payload["prompt_injection_risk"] = bool(screen["injection_flags"])
            payload["injection_flags"] = screen["injection_flags"]
            results.append(payload)
        return {
            "items": results,
            "total": total,
            "limit": int(params.get("limit", 20)),
            "offset": int(params.get("offset", 0)),
        }


def get_menu(user: User, restaurant_id: str) -> dict:
    """Return a restaurant menu annotated with per-user guardrail decisions."""
    with db_session() as session:
        restaurant = restaurant_service.get_restaurant(session, restaurant_id)
        if restaurant is None:
            raise LookupError("Restaurant not found")
        dishes, total = dish_service.list_dishes(
            session,
            restaurant_id=restaurant_id,
            profile=None,
            sort="rating",
            order="desc",
            limit=100,
            offset=0,
        )
        items = []
        for dish in dishes:
            check = check_dish(user.profile, dish)
            payload = DishOut.model_validate(dish).model_dump(mode="json")
            payload["allowed_for_you"] = check.allowed
            payload["blocked_reasons"] = check.reasons
            payload["can_order"] = bool(restaurant.is_open and check.allowed)
            items.append(payload)
        return {
            "restaurant": RestaurantOut.model_validate(restaurant).model_dump(mode="json"),
            "can_order": bool(restaurant.is_open),
            "items": items,
            "total": total,
        }


def add_to_cart(user: User, dish_id: str, quantity: int) -> dict:
    """Add a dish through the existing cart service."""
    with db_session() as session:
        return cart_service.add_item(session, user, dish_id, quantity).model_dump(mode="json")


def view_cart(user: User) -> dict:
    """Return the caller's active cart through the existing cart service."""
    with db_session() as session:
        return cart_service.get_cart(session, user).model_dump(mode="json")


def preview_order(
    user: User,
    delivery_address: str | None,
    customer_lat: float | None,
    customer_lng: float | None,
) -> dict:
    """Create an order preview confirmation through the existing order service."""
    with db_session() as session:
        preview = order_service.preview_order(
            session,
            user,
            OrderPreviewIn(
                delivery_address=delivery_address,
                customer_lat=customer_lat,
                customer_lng=customer_lng,
            ),
        )
        return preview.model_dump(mode="json")


def place_order(user: User, confirmation_id: str) -> dict:
    """Consume a confirmation and checkout through the existing order service."""
    with db_session() as session:
        order = order_service.place_confirmed_order(
            session, user, OrderConfirmIn(confirmation_id=confirmation_id)
        )
        return order.model_dump(mode="json")


def _order_uuid(order_id: uuid.UUID | str) -> uuid.UUID:
    return order_id if isinstance(order_id, uuid.UUID) else uuid.UUID(str(order_id))


def track_order(user: User, order_id: uuid.UUID | str) -> dict:
    """Return one owned order through the existing order service."""
    with db_session() as session:
        order = order_service.get_order(session, user, _order_uuid(order_id))
        return order.model_dump(mode="json")


def cancel_order(user: User, order_id: uuid.UUID | str) -> dict:
    """Cancel one owned order through the existing order service."""
    with db_session() as session:
        order = order_service.cancel_order(session, user, _order_uuid(order_id))
        return order.model_dump(mode="json")
