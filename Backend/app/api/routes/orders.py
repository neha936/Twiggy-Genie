"""Order routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.user import User
from app.schemas.commerce import CheckoutIn, OrderOut, OrderPage
from app.services import cart_service, order_service

router = APIRouter(prefix="/api/v1/orders", tags=["orders"])


def _raise_order_error(exc: Exception) -> None:
    if isinstance(exc, order_service.OrderNotFoundError):
        code = status.HTTP_404_NOT_FOUND
    elif isinstance(exc, order_service.EmptyCartError):
        code = status.HTTP_400_BAD_REQUEST
    elif isinstance(exc, cart_service.RestaurantClosedError):
        code = status.HTTP_409_CONFLICT
    else:
        code = status.HTTP_400_BAD_REQUEST
    raise HTTPException(status_code=code, detail=str(exc)) from exc


@router.post("", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def create_order(
    data: CheckoutIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    """Place an order from the caller's active cart. Requires Bearer auth.
    Body: delivery_address. Runs checkout in one transaction, recomputes prices,
    snapshots unit_price, sets status pending, converts and clears the cart.
    Returns 201 OrderOut; 400 empty cart/invalid rules; 409 closed restaurant;
    401 unauthenticated."""
    try:
        return order_service.create_order(db, current_user, data)
    except (order_service.OrderError, cart_service.CartError) as exc:
        _raise_order_error(exc)


@router.get("", response_model=OrderPage)
def list_orders(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderPage:
    """List the caller's orders newest-first with pagination. Requires Bearer
    auth. Query params: limit, offset. Returns 200 OrderPage; 401
    unauthenticated; 422 invalid params."""
    items, total = order_service.list_orders(db, current_user, limit=limit, offset=offset)
    return OrderPage(items=items, total=total, limit=limit, offset=offset)


@router.get("/{order_id}", response_model=OrderOut)
def get_order(
    order_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    """Get one of the caller's orders by id. Requires Bearer auth. Returns 200
    OrderOut; 401 unauthenticated; 404 unknown or foreign order."""
    try:
        return order_service.get_order(db, current_user, order_id)
    except order_service.OrderError as exc:
        _raise_order_error(exc)
