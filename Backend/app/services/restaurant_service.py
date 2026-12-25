"""Restaurant discovery service."""

from __future__ import annotations

from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session

from app.models.dish import Dish
from app.models.restaurant import Restaurant


def _filters(
    *,
    q: str | None,
    city: str | None,
    cuisine: str | None,
    veg_only: bool,
    price_band: int | None,
    min_rating: float | None,
    is_open: bool | None,
) -> tuple[list, str | None]:
    conditions = []
    query = q.strip() if q else None
    if query:
        pattern = f"%{query}%"
        conditions.append(
            or_(
                Restaurant.name.ilike(pattern),
                Restaurant.city.ilike(pattern),
                Restaurant.cuisine.ilike(pattern),
            )
        )
    if city:
        conditions.append(Restaurant.city == city)
    if cuisine:
        conditions.append(Restaurant.cuisine.ilike(cuisine))
    if veg_only:
        conditions.append(
            exists(
                select(Dish.id).where(
                    Dish.restaurant_id == Restaurant.id,
                    Dish.veg_type == "veg",
                )
            )
        )
    if price_band is not None:
        conditions.append(Restaurant.price_band == price_band)
    if min_rating is not None:
        conditions.append(Restaurant.rating >= min_rating)
    if is_open is not None:
        conditions.append(Restaurant.is_open.is_(is_open))
    return conditions, query


def _apply_ordering(stmt, *, query: str | None, sort: str, order: str):
    direction = "desc" if order == "desc" else "asc"
    if query:
        q = query.lower()
        return stmt.order_by(
            (func.lower(Restaurant.name) == q).desc(),
            Restaurant.name.ilike(f"{query}%").desc(),
            Restaurant.rating.desc(),
            Restaurant.name.asc(),
        )

    columns = {
        "name": Restaurant.name,
        "rating": Restaurant.rating,
        "price": Restaurant.price_band,
        "price_band": Restaurant.price_band,
    }
    column = columns.get(sort, Restaurant.rating)
    ordering = column.desc() if direction == "desc" else column.asc()
    return stmt.order_by(ordering, Restaurant.id.asc())


def list_restaurants(
    session: Session,
    *,
    q: str | None = None,
    city: str | None = None,
    cuisine: str | None = None,
    veg_only: bool = False,
    price_band: int | None = None,
    min_rating: float | None = None,
    is_open: bool | None = None,
    sort: str = "rating",
    order: str = "desc",
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[Restaurant], int]:
    conditions, query = _filters(
        q=q,
        city=city,
        cuisine=cuisine,
        veg_only=veg_only,
        price_band=price_band,
        min_rating=min_rating,
        is_open=is_open,
    )
    base = select(Restaurant).where(*conditions)
    total = session.execute(
        select(func.count()).select_from(Restaurant).where(*conditions)
    ).scalar_one()
    stmt = _apply_ordering(base, query=query, sort=sort, order=order)
    items = list(session.execute(stmt.limit(limit).offset(offset)).scalars())
    return items, total


def get_restaurant(session: Session, restaurant_id: str) -> Restaurant | None:
    return session.get(Restaurant, restaurant_id)
