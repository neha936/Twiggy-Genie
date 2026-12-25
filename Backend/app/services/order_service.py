"""Order checkout and history service."""

from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.guardrails import check_budget
from app.models.cart import Cart, CartItem
from app.models.dish import Dish
from app.models.order import Order, OrderItem
from app.models.user import User
from app.schemas.commerce import CheckoutIn, OrderItemOut, OrderOut
from app.services import cart_service


class OrderError(Exception):
    pass


class EmptyCartError(OrderError):
    pass


class BudgetExceededError(OrderError):
    pass


class OrderNotFoundError(OrderError):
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
