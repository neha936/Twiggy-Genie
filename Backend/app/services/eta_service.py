"""Reusable delivery ETA estimation service."""

from __future__ import annotations

import math

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.models.cart import Cart, CartItem
from app.models.dish import Dish
from app.models.restaurant import Restaurant
from app.schemas.commerce import CartEtaOut, CartEtaRestaurant, EtaOut

EARTH_RADIUS_KM = 6371.0


class EtaError(Exception):
    pass


class RestaurantNotFoundError(EtaError):
    pass


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Return great-circle distance in kilometres."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lng2 - lng1)
    a = (
        math.sin(dphi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlmb / 2) ** 2
    )
    return 2 * EARTH_RADIUS_KM * math.asin(math.sqrt(a))


def _estimate_minutes(
    *,
    prep_minutes: int,
    restaurant: Restaurant,
    customer_lat: float | None,
    customer_lng: float | None,
) -> tuple[int | None, float | None, int]:
    settings = get_settings()
    if customer_lat is not None and customer_lng is not None:
        distance = haversine_km(
            customer_lat, customer_lng, restaurant.lat, restaurant.lng
        )
        travel = int(round((distance / settings.eta_avg_speed_kmh) * 60))
        total = prep_minutes + travel + settings.eta_handling_buffer_minutes
        return travel, round(distance, 2), total

    total = (
        prep_minutes
        + settings.eta_handling_buffer_minutes
        + settings.eta_fallback_travel_minutes
    )
    return None, None, total


def estimate_restaurant_eta(
    session: Session,
    restaurant_id: str,
    *,
    customer_lat: float | None = None,
    customer_lng: float | None = None,
) -> EtaOut:
    restaurant = session.get(Restaurant, restaurant_id)
    if restaurant is None:
        raise RestaurantNotFoundError("Restaurant not found")

    avg_prep = session.execute(
        select(func.avg(Dish.prep_minutes)).where(Dish.restaurant_id == restaurant_id)
    ).scalar_one()
    prep_minutes = max(1, int(math.ceil(avg_prep or 20)))
    travel, distance, total = _estimate_minutes(
        prep_minutes=prep_minutes,
        restaurant=restaurant,
        customer_lat=customer_lat,
        customer_lng=customer_lng,
    )
    return EtaOut(
        restaurant_id=restaurant.id,
        prep_minutes=prep_minutes,
        travel_minutes=travel,
        distance_km=distance,
        total_minutes=total,
        approximate=True,
    )


def estimate_cart_eta(
    session: Session,
    cart: Cart,
    *,
    customer_lat: float | None = None,
    customer_lng: float | None = None,
) -> CartEtaOut:
    loaded = session.execute(
        select(Cart)
        .where(Cart.id == cart.id)
        .options(
            selectinload(Cart.items)
            .selectinload(CartItem.dish)
            .selectinload(Dish.restaurant)
        )
    ).scalar_one()

    by_restaurant: dict[str, dict] = {}
    for item in loaded.items:
        dish = item.dish
        restaurant = dish.restaurant
        entry = by_restaurant.setdefault(
            restaurant.id, {"restaurant": restaurant, "prep_minutes": 0}
        )
        entry["prep_minutes"] = max(entry["prep_minutes"], dish.prep_minutes)

    restaurants: list[CartEtaRestaurant] = []
    for entry in by_restaurant.values():
        restaurant: Restaurant = entry["restaurant"]
        prep_minutes: int = entry["prep_minutes"]
        travel, distance, total = _estimate_minutes(
            prep_minutes=prep_minutes,
            restaurant=restaurant,
            customer_lat=customer_lat,
            customer_lng=customer_lng,
        )
        restaurants.append(
            CartEtaRestaurant(
                restaurant_id=restaurant.id,
                restaurant_name=restaurant.name,
                prep_minutes=prep_minutes,
                travel_minutes=travel,
                distance_km=distance,
                total_minutes=total,
                approximate=True,
            )
        )

    overall = max((r.total_minutes for r in restaurants), default=0)
    return CartEtaOut(
        cart_id=loaded.id,
        approximate=True,
        overall_total_minutes=overall,
        restaurants=restaurants,
    )
