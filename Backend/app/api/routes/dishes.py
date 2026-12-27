"""Dish discovery routes."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import diet_query, get_current_user, get_db, get_optional_user
from app.models.user import User
from app.schemas.commerce import DishOut, DishPage
from app.services import dish_service

router = APIRouter(prefix="/api/v1/dishes", tags=["dishes"])


@router.get("", response_model=DishPage)
def list_dishes(
    q: str | None = Query(default=None, max_length=120),
    restaurant_id: str | None = Query(default=None, max_length=16),
    diet: str | None = Depends(diet_query),
    veg_type: Literal["veg", "egg", "nonveg"] | None = Query(default=None),
    jain_only: bool = Query(default=False),
    spice_level: int | None = Query(default=None, ge=0, le=5),
    max_spice_level: int | None = Query(default=None, ge=0, le=5),
    min_price: int | None = Query(default=None, ge=0),
    max_price: int | None = Query(default=None, ge=0),
    price_band: int | None = Query(default=None, ge=1, le=4),
    sort: Literal["name", "price", "rating", "prep_minutes"] = Query(default="rating"),
    order: Literal["asc", "desc"] = Query(default="desc"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> DishPage:
    """List dishes with dietary, spice, price, restaurant, and text filters.

    Public endpoint; a valid Bearer token additionally applies the caller's
    diet/allergen profile. Query params: q, restaurant_id, diet, veg_type,
    jain_only, spice_level, max_spice_level, min_price, max_price, price_band,
    sort, order, limit, offset. Returns 200 page, 401 unauthenticated,
    422 invalid params."""
    items, total = dish_service.list_dishes(
        db,
        restaurant_id=restaurant_id,
        q=q,
        diet=diet,
        veg_type=veg_type,
        jain_only=jain_only,
        spice_level=spice_level,
        max_spice_level=max_spice_level,
        min_price=min_price,
        max_price=max_price,
        price_band=price_band,
        profile=current_user.profile if current_user else None,
        sort=sort,
        order=order,
        limit=limit,
        offset=offset,
    )
    return DishPage(
        items=[DishOut.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{dish_id}", response_model=DishOut)
def get_dish(
    dish_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DishOut:
    """Get one dish by id. Requires Bearer auth. Returns 200, 401
    unauthenticated, or 404 unknown dish."""
    dish = dish_service.get_dish(db, dish_id)
    if dish is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dish not found")
    return DishOut.model_validate(dish)
