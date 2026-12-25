"""Order checkout and history service."""

from __future__ import annotations

import hashlib
import json
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.guardrails import check_budget
from app.models.cart import Cart, CartItem
from app.models.dish import Dish
from app.models.order import Order, OrderConfirmation, OrderItem
from app.models.user import User
from app.schemas.commerce import (
    CartItemOut,
    CheckoutIn,
    OrderConfirmIn,
    OrderItemOut,
    OrderOut,
    OrderPreviewIn,
    OrderPreviewOut,
    RestaurantSubtotal,
)
from app.services import cart_service, dish_service, eta_service


class OrderError(Exception):
    pass


class EmptyCartError(OrderError):
    pass


class BudgetExceededError(OrderError):
    pass


class OrderNotFoundError(OrderError):
    pass


class OrderConfirmationError(OrderError):
    pass


class AddressRequiredError(OrderError):
    pass


def _order_options():
    return (
        selectinload(Order.items)
        .selectinload(OrderItem.dish)
        .selectinload(Dish.restaurant)
    )


def _active_cart_for_update(session: Session, user: User) -> Cart | None:
    return session.execute(
        select(Cart)
        .where(Cart.user_id == user.id, Cart.status == "active")
        .options(
            selectinload(Cart.items)
            .selectinload(CartItem.dish)
            .selectinload(Dish.restaurant)
        )
        .with_for_update()
    ).scalar_one_or_none()


def _order_out(order: Order) -> OrderOut:
    items: list[OrderItemOut] = []
    for item in order.items:
        dish = item.dish
        restaurant = dish.restaurant
        items.append(
            OrderItemOut(
                id=item.id,
                dish_id=dish.id,
                dish_name=dish.name,
                restaurant_id=restaurant.id,
                restaurant_name=restaurant.name,
                quantity=item.quantity,
                unit_price=item.unit_price,
                subtotal=item.unit_price * item.quantity,
                veg_type=dish.veg_type,
            )
        )
    return OrderOut(
        id=order.id,
        user_id=order.user_id,
        status=order.status,
        delivery_address=order.delivery_address,
        total_amount=order.total_amount,
        status_history=list(order.status_history or []),
        items=items,
        created_at=order.created_at,
        updated_at=order.updated_at,
    )


def create_order(session: Session, user: User, data: CheckoutIn) -> OrderOut:
    cart = _active_cart_for_update(session, user)
    if cart is None or not cart.items:
        raise EmptyCartError("Cart is empty")

    total = 0
    for item in cart.items:
        dish = item.dish
        cart_service._validate_dish_for_user(user, dish)
        total += dish.price * item.quantity

    if not check_budget(user.profile, total):
        raise BudgetExceededError("Order total exceeds profile budget")

    order = Order(
        user_id=user.id,
        cart_id=cart.id,
        status="pending",
        delivery_address=data.delivery_address,
        total_amount=total,
    )
    session.add(order)
    session.flush()
    order.status_history = [
        {"status": "pending", "at": datetime.now(timezone.utc).isoformat()}
    ]

    for item in cart.items:
        dish = item.dish
        order.items.append(
            OrderItem(
                dish_id=dish.id,
                quantity=item.quantity,
                unit_price=dish.price,
            )
        )

    cart.status = "converted"
    for item in list(cart.items):
        session.delete(item)

    session.commit()
    session.refresh(order)
    return _order_out(_load_order(session, order.id))


def _load_order(session: Session, order_id: uuid.UUID) -> Order:
    return session.execute(
        select(Order).where(Order.id == order_id).options(_order_options())
    ).scalar_one()


def list_orders(
    session: Session, user: User, *, limit: int = 20, offset: int = 0
) -> tuple[list[OrderOut], int]:
    conditions = Order.user_id == user.id
    total = session.execute(
        select(func.count()).select_from(Order).where(conditions)
    ).scalar_one()
    rows = session.execute(
        select(Order)
        .where(conditions)
        .options(_order_options())
        .order_by(Order.created_at.desc(), Order.id.desc())
        .limit(limit)
        .offset(offset)
    ).scalars()
    return [_order_out(order) for order in rows], total


def get_order(session: Session, user: User, order_id: uuid.UUID) -> OrderOut:
    order = session.execute(
        select(Order)
        .where(Order.id == order_id, Order.user_id == user.id)
        .options(_order_options())
    ).scalar_one_or_none()
    if order is None:
        raise OrderNotFoundError("Order not found")
    return _order_out(order)


def _cart_snapshot(cart: Cart) -> list[dict]:
    rows = []
    for item in cart.items:
        dish = item.dish
        rows.append(
            {
                "dish_id": dish.id,
                "restaurant_id": dish.restaurant_id,
                "quantity": item.quantity,
                "unit_price": dish.price,
            }
        )
    rows.sort(key=lambda row: (row["dish_id"], row["quantity"]))
    return rows


def _cart_fingerprint(cart: Cart) -> str:
    items = _cart_snapshot(cart)
    payload = {
        "items": items,
        "delivery_fee": 0,
        "grand_total": sum(row["unit_price"] * row["quantity"] for row in items),
    }
    encoded = json.dumps(payload, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def _preview_item(item: CartItem, user: User) -> tuple[CartItemOut, list[str], bool | None, list[str]]:
    dish = item.dish
    restaurant = dish.restaurant
    unit_price = dish.price
    line_subtotal = unit_price * item.quantity
    errors: list[str] = []
    ok, conflicts = dish_service.dish_allows_profile(user.profile, dish)
    if conflicts:
        errors.append(f"allergen_conflict:{dish.id}:{','.join(conflicts)}")
    elif not ok:
        errors.append(f"diet_conflict:{dish.id}")
    if restaurant is None or not restaurant.is_open:
        errors.append(f"restaurant_closed:{restaurant.id if restaurant else 'unknown'}")
    out = CartItemOut(
        id=item.id,
        dish_id=dish.id,
        dish_name=dish.name,
        restaurant_id=restaurant.id if restaurant else "",
        restaurant_name=restaurant.name if restaurant else "Unknown",
        quantity=item.quantity,
        unit_price=unit_price,
        subtotal=line_subtotal,
        veg_type=dish.veg_type,
        jain_friendly=dish.jain_friendly,
        spice_level=dish.spice_level,
        allergens=list(dish.allergens or []),
        restaurant_is_open=bool(restaurant and restaurant.is_open),
        diet_compatible=(ok if user.profile is not None else None),
        allergen_conflicts=conflicts,
    )
    return out, errors, (ok if user.profile is not None else None), conflicts


def preview_order(session: Session, user: User, data: OrderPreviewIn) -> OrderPreviewOut:
    """Validate the active cart and issue a single-use confirmation."""
    cart = cart_service.get_or_create_cart(session, user, for_update=False)
    if not cart.items:
        raise EmptyCartError("Cart is empty")

    address = data.delivery_address or (user.profile.address if user.profile else None)
    address = (address or "").strip()
    if len(address) < 3:
        raise AddressRequiredError("A delivery address is required before ordering")

    items: list[CartItemOut] = []
    errors: list[str] = []
    subtotals: dict[str, int] = {}
    restaurant_names: dict[str, str] = {}
    grand_total = 0
    for item in cart.items:
        out, item_errors, _, _ = _preview_item(item, user)
        errors.extend(item_errors)
        items.append(out)
        grand_total += out.subtotal
        if out.restaurant_id:
            subtotals[out.restaurant_id] = subtotals.get(out.restaurant_id, 0) + out.subtotal
            restaurant_names[out.restaurant_id] = out.restaurant_name

    budget = user.profile.budget if user.profile else None
    budget_exceeded = budget is not None and grand_total > budget
    if budget_exceeded:
        errors.append("budget_exceeded")

    eta = eta_service.estimate_cart_eta(
        session,
        cart,
        customer_lat=data.customer_lat,
        customer_lng=data.customer_lng,
    )
    warnings = ["eta_is_estimate"] if eta.approximate else []
    ready = not errors
    confirmation_id: str | None = None
    expires_at: datetime | None = None
    if ready:
        confirmation_id = secrets.token_urlsafe(24)
        expires_at = datetime.now(timezone.utc) + timedelta(
            seconds=get_settings().order_confirmation_ttl_seconds
        )

    preview = OrderPreviewOut(
        confirmation_id=confirmation_id,
        expires_at=expires_at,
        delivery_address=address,
        cart_id=cart.id,
        items=items,
        restaurant_subtotals=[
            RestaurantSubtotal(
                restaurant_id=restaurant_id,
                restaurant_name=restaurant_names[restaurant_id],
                subtotal=subtotals[restaurant_id],
            )
            for restaurant_id in sorted(subtotals)
        ],
        subtotal=grand_total,
        delivery_fee=0,
        grand_total=grand_total,
        budget=budget,
        budget_exceeded=budget_exceeded,
        eta=eta,
        ready=ready,
        errors=errors,
        warnings=warnings,
    )

    if ready:
        session.add(
            OrderConfirmation(
                confirmation_id=confirmation_id,
                user_id=user.id,
                cart_id=cart.id,
                cart_fingerprint=_cart_fingerprint(cart),
                delivery_address=address,
                summary=preview.model_dump(mode="json"),
                total_amount=grand_total,
                expires_at=expires_at,
            )
        )
        session.commit()
    return preview


def place_confirmed_order(session: Session, user: User, data: OrderConfirmIn) -> OrderOut:
    """Consume a confirmation and run the authoritative checkout once."""
    confirmation = session.execute(
        select(OrderConfirmation)
        .where(OrderConfirmation.confirmation_id == data.confirmation_id)
        .with_for_update()
    ).scalar_one_or_none()
    now = datetime.now(timezone.utc)
    if confirmation is None or confirmation.user_id != user.id:
        raise OrderConfirmationError("Invalid order confirmation")
    if confirmation.consumed_at is not None:
        raise OrderConfirmationError("Order confirmation has already been used")
    if confirmation.expires_at <= now:
        raise OrderConfirmationError("Order confirmation has expired")

    cart = cart_service.get_or_create_cart(session, user, for_update=True)
    if confirmation.cart_id is not None and cart.id != confirmation.cart_id:
        raise OrderConfirmationError("Cart changed since confirmation")
    if not cart.items or _cart_fingerprint(cart) != confirmation.cart_fingerprint:
        raise OrderConfirmationError("Cart changed since confirmation")

    confirmation.consumed_at = now
    try:
        return create_order(
            session,
            user,
            CheckoutIn(delivery_address=confirmation.delivery_address),
        )
    except Exception:
        session.rollback()
        raise


def cancel_order(session: Session, user: User, order_id: uuid.UUID) -> OrderOut:
    """Cancel an order while it is still pending or confirmed."""
    order = session.execute(
        select(Order)
        .where(Order.id == order_id, Order.user_id == user.id)
        .options(_order_options())
        .with_for_update()
    ).scalar_one_or_none()
    if order is None:
        raise OrderNotFoundError("Order not found")
    if order.status not in {"pending", "confirmed"}:
        raise OrderError("Order cannot be cancelled in its current status")

    order.status = "cancelled"
    order.status_history = [
        *(order.status_history or []),
        {"status": "cancelled", "at": datetime.now(timezone.utc).isoformat()},
    ]
    session.commit()
    session.refresh(order)
    return _order_out(_load_order(session, order.id))
