"""Cart routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.user import User
from app.schemas.commerce import (
    AddCartItemIn,
    CartEtaOut,
    CartOut,
    UpdateCartItemIn,
)
from app.services import cart_service, eta_service

router = APIRouter(prefix="/api/v1/cart", tags=["cart"])


def _raise_cart_error(exc: Exception) -> None:
    if isinstance(exc, (cart_service.DishNotFoundError, cart_service.CartItemNotFoundError)):
        code = status.HTTP_404_NOT_FOUND
    elif isinstance(exc, cart_service.RestaurantClosedError):
        code = status.HTTP_409_CONFLICT
    else:
        code = status.HTTP_400_BAD_REQUEST
    raise HTTPException(status_code=code, detail=str(exc)) from exc


@router.get("", response_model=CartOut)
def get_cart(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    return cart_service.get_cart(db, current_user)


@router.get("/eta", response_model=CartEtaOut)
def cart_eta(
    customer_lat: float | None = Query(default=None, ge=-90, le=90),
    customer_lng: float | None = Query(default=None, ge=-180, le=180),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartEtaOut:
    if (customer_lat is None) != (customer_lng is None):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="customer_lat and customer_lng must be provided together",
        )
    cart = cart_service.get_or_create_cart(db, current_user, for_update=False)
    return eta_service.estimate_cart_eta(
        db, cart, customer_lat=customer_lat, customer_lng=customer_lng
    )


@router.post("/items", response_model=CartOut)
def add_cart_item(
    data: AddCartItemIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    try:
        return cart_service.add_item(db, current_user, data.dish_id, data.quantity)
    except cart_service.CartError as exc:
        _raise_cart_error(exc)


@router.put("/items/{item_id}", response_model=CartOut)
def update_cart_item(
    item_id: uuid.UUID,
    data: UpdateCartItemIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    try:
        return cart_service.update_item(db, current_user, item_id, data.quantity)
    except cart_service.CartError as exc:
        _raise_cart_error(exc)


@router.delete("/items/{item_id}", response_model=CartOut)
def remove_cart_item(
    item_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    try:
        return cart_service.remove_item(db, current_user, item_id)
    except cart_service.CartError as exc:
        _raise_cart_error(exc)


@router.delete("", response_model=CartOut)
def clear_cart(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    return cart_service.clear_cart(db, current_user)
