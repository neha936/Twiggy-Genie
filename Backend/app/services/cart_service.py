"""Cart business logic service."""

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.models.cart import Cart, CartItem
from app.models.dish import Dish
from app.models.user import User
from app.schemas.commerce import CartItemOut, CartOut
from app.services import dish_service


class CartError(Exception):
    pass


class DishNotFoundError(CartError):
    pass


class RestaurantClosedError(CartError):
    pass


class DietConflictError(CartError):
    pass


class AllergenConflictError(CartError):
    pass


class CartItemNotFoundError(CartError):
    pass


def _cart_options():
    return selectinload(Cart.items).selectinload(CartItem.dish).selectinload(Dish.restaurant)


def _active_cart_stmt(user: User, *, for_update: bool = False):
    stmt = (
        select(Cart)
        .where(Cart.user_id == user.id, Cart.status == "active")
        .options(_cart_options())
    )
    if for_update:
        stmt = stmt.with_for_update()
    return stmt


def get_or_create_cart(session: Session, user: User, *, for_update: bool = False) -> Cart:
    cart = session.execute(_active_cart_stmt(user, for_update=for_update)).scalar_one_or_none()
    if cart is not None:
        return cart

    cart = Cart(user_id=user.id, status="active")
    session.add(cart)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        cart = session.execute(_active_cart_stmt(user, for_update=for_update)).scalar_one()
    else:
        session.refresh(cart)
    return cart


def _load_cart(session: Session, cart_id: uuid.UUID) -> Cart:
    return session.execute(
        select(Cart).where(Cart.id == cart_id).options(_cart_options())
    ).scalar_one()


def _load_dish(session: Session, dish_id: str) -> Dish | None:
    return session.execute(
        select(Dish)
        .where(Dish.id == dish_id)
        .options(selectinload(Dish.restaurant))
    ).scalar_one_or_none()


def _validate_dish_for_user(user: User, dish: Dish) -> None:
    restaurant = dish.restaurant
    if restaurant is None or not restaurant.is_open:
        raise RestaurantClosedError("Restaurant is currently closed")
    ok, conflicts = dish_service.dish_allows_profile(user.profile, dish)
    if conflicts:
        raise AllergenConflictError(
            f"Dish contains declared allergens: {', '.join(conflicts)}"
        )
    if not ok:
        raise DietConflictError("Dish does not match your dietary preference")


def _cart_out(cart: Cart, user: User) -> CartOut:
    items: list[CartItemOut] = []
    subtotal = 0
    restaurant_ids: set[str] = set()
    for item in cart.items:
        dish = item.dish
        restaurant = dish.restaurant
        restaurant_ids.add(restaurant.id)
        unit_price = item.unit_price
        line_subtotal = unit_price * item.quantity
        subtotal += line_subtotal
        diet_ok, conflicts = dish_service.dish_allows_profile(user.profile, dish)
        items.append(
            CartItemOut(
                id=item.id,
                dish_id=dish.id,
                dish_name=dish.name,
                restaurant_id=restaurant.id,
                restaurant_name=restaurant.name,
                quantity=item.quantity,
                unit_price=unit_price,
                subtotal=line_subtotal,
                veg_type=dish.veg_type,
                jain_friendly=dish.jain_friendly,
                spice_level=dish.spice_level,
                allergens=list(dish.allergens or []),
                restaurant_is_open=restaurant.is_open,
                diet_compatible=(diet_ok if user.profile is not None else None),
                allergen_conflicts=conflicts,
            )
        )
    budget = user.profile.budget if user.profile else None
    return CartOut(
        id=cart.id,
        status=cart.status,
        items=items,
        item_count=sum(i.quantity for i in items),
        subtotal=subtotal,
        delivery_fee=0,
        grand_total=subtotal,
        restaurant_ids=sorted(restaurant_ids),
        budget=budget,
        budget_exceeded=budget is not None and subtotal > budget,
    )


def get_cart(session: Session, user: User) -> CartOut:
    cart = get_or_create_cart(session, user, for_update=False)
    return _cart_out(cart, user)


def add_item(session: Session, user: User, dish_id: str, quantity: int) -> CartOut:
    if quantity <= 0:
        raise CartError("Quantity must be a positive integer")
    cart = get_or_create_cart(session, user, for_update=True)
    dish = _load_dish(session, dish_id)
    if dish is None:
        raise DishNotFoundError("Dish not found")
    _validate_dish_for_user(user, dish)

    existing = next((i for i in cart.items if i.dish_id == dish.id), None)
    if existing is not None:
        existing.quantity += quantity
        existing.unit_price = dish.price
    else:
        cart.items.append(
            CartItem(dish_id=dish.id, quantity=quantity, unit_price=dish.price)
        )
    session.commit()
    return _cart_out(_load_cart(session, cart.id), user)


def _get_item_in_active_cart(
    session: Session, user: User, item_id: uuid.UUID
) -> tuple[Cart, CartItem]:
    cart = get_or_create_cart(session, user, for_update=True)
    item = next((i for i in cart.items if i.id == item_id), None)
    if item is None:
        raise CartItemNotFoundError("Cart item not found")
    return cart, item


def update_item(
    session: Session, user: User, item_id: uuid.UUID, quantity: int
) -> CartOut:
    if quantity <= 0:
        raise CartError("Quantity must be a positive integer; use DELETE to remove")
    cart, item = _get_item_in_active_cart(session, user, item_id)
    dish = _load_dish(session, item.dish_id)
    if dish is None:
        raise DishNotFoundError("Dish not found")
    _validate_dish_for_user(user, dish)
    item.quantity = quantity
    item.unit_price = dish.price
    session.commit()
    return _cart_out(_load_cart(session, cart.id), user)


def remove_item(session: Session, user: User, item_id: uuid.UUID) -> CartOut:
    cart, item = _get_item_in_active_cart(session, user, item_id)
    session.delete(item)
    session.commit()
    return _cart_out(_load_cart(session, cart.id), user)


def clear_cart(session: Session, user: User) -> CartOut:
    cart = get_or_create_cart(session, user, for_update=True)
    for item in list(cart.items):
        session.delete(item)
    session.commit()
    return _cart_out(_load_cart(session, cart.id), user)
