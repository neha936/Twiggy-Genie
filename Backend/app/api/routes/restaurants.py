"""Restaurant discovery routes."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import diet_query, get_current_user, get_db, get_optional_user
from app.models.user import User
from app.schemas.auth import normalize_city
from app.schemas.commerce import DishPage, DishOut, EtaOut, RestaurantOut, RestaurantPage
from app.services import dish_service, eta_service, restaurant_service

router = APIRouter(prefix="/api/v1/restaurants", tags=["restaurants"])


@router.get("", response_model=RestaurantPage)
def list_restaurants(
    q: str | None = Query(default=None, max_length=120),
    city: str | None = Query(default=None, max_length=80),
    cuisine: str | None = Query(default=None, max_length=80),
    veg_only: bool = Query(default=False),
    price_band: int | None = Query(default=None, ge=1, le=4),
    min_rating: float | None = Query(default=None, ge=0, le=5),
    is_open: bool | None = Query(default=None),
    sort: Literal["name", "rating", "price_band", "price"] = Query(default="rating"),
    order: Literal["asc", "desc"] = Query(default="desc"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> RestaurantPage:
    """List restaurants with search, filters, sorting, and pagination.

    Public endpoint. Query params: q, city, cuisine, veg_only, price_band,
    min_rating, is_open, sort, order, limit, offset. Returns 200 with items,
    total, limit, offset; 422 on invalid params.
    """
    items, total = restaurant_service.list_restaurants(
        db,
        q=q,
        city=normalize_city(city),
        cuisine=cuisine,
        veg_only=veg_only,
        price_band=price_band,
        min_rating=min_rating,
        is_open=is_open,
        sort=sort,
        order=order,
        limit=limit,
        offset=offset,
    )
    return RestaurantPage(
        items=[RestaurantOut.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{restaurant_id}", response_model=RestaurantOut)
def get_restaurant(restaurant_id: str, db: Session = Depends(get_db)) -> RestaurantOut:
    """Get one restaurant by id. Public. Returns 200 or 404."""
    restaurant = restaurant_service.get_restaurant(db, restaurant_id)
    if restaurant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    return RestaurantOut.model_validate(restaurant)


@router.get("/{restaurant_id}/dishes", response_model=DishPage)
def list_restaurant_dishes(
    restaurant_id: str,
    q: str | None = Query(default=None, max_length=120),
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
    """List dishes for a restaurant menu. Public; a valid Bearer token applies
    the caller's diet/allergen profile plus explicit filters.
    Returns 200 page, 404 unknown restaurant, 422 invalid params."""
    if restaurant_service.get_restaurant(db, restaurant_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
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


@router.get("/{restaurant_id}/eta", response_model=EtaOut)
def restaurant_eta(
    restaurant_id: str,
    customer_lat: float | None = Query(default=None, ge=-90, le=90),
    customer_lng: float | None = Query(default=None, ge=-180, le=180),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EtaOut:
    """Estimate delivery time for a restaurant. Requires Bearer auth.
    Optional customer_lat/customer_lng enable Haversine distance; otherwise a
    documented fallback is used and approximate is always true.
    Returns 200, 401 unauthenticated, 404 unknown restaurant, 422 bad coords."""
    if (customer_lat is None) != (customer_lng is None):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="customer_lat and customer_lng must be provided together",
        )
    try:
        return eta_service.estimate_restaurant_eta(
            db,
            restaurant_id,
            customer_lat=customer_lat,
            customer_lng=customer_lng,
        )
    except eta_service.RestaurantNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
