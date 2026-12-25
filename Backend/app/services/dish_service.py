"""Dish and menu discovery service."""

from __future__ import annotations

from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.models.dish import Dish
from app.models.restaurant import Restaurant
from app.models.user import UserProfile

DIET_VEG_TYPES = {
    "veg": ("veg",),
    "jain": ("veg",),
    "eggetarian": ("veg", "egg"),
    "nonveg": ("veg", "egg", "nonveg"),
}


def diet_conditions(diet: str | None) -> list:
    if not diet or diet == "nonveg":
        return []
    if diet == "jain":
        return [Dish.veg_type == "veg", Dish.jain_friendly.is_(True)]
    veg_types = DIET_VEG_TYPES.get(diet)
    if veg_types:
        return [Dish.veg_type.in_(veg_types)]
    return []


def resolve_diet(requested: str | None, profile: UserProfile | None) -> str | None:
    return requested or (profile.diet if profile else None)


def allergen_conflicts(user_allergens: list[str], dish_allergens: list[str]) -> list[str]:
    user_set = set(user_allergens or [])
    return [a for a in (dish_allergens or []) if a in user_set]


def dish_allows_profile(profile: UserProfile | None, dish: Dish) -> tuple[bool, list[str]]:
    """Return (diet_and_allergen_ok, allergen_conflicts) for declared data only."""
    diet = profile.diet if profile else None
    ok = True
    if diet == "jain":
        ok = dish.veg_type == "veg" and dish.jain_friendly
    elif diet == "eggetarian":
        ok = dish.veg_type in {"veg", "egg"}
    elif diet == "veg":
        ok = dish.veg_type == "veg"
    conflicts = allergen_conflicts(profile.allergens if profile else [], dish.allergens)
    return ok and not conflicts, conflicts


def _conditions(
    *,
    restaurant_id: str | None,
    q: str | None,
    diet: str | None,
    veg_type: str | None,
    jain_only: bool,
    spice_level: int | None,
    max_spice_level: int | None,
    min_price: int | None,
    max_price: int | None,
    price_band: int | None,
    profile: UserProfile | None,
) -> tuple[list, str | None]:
    conditions = []
    query = q.strip() if q else None
    if restaurant_id:
        conditions.append(Dish.restaurant_id == restaurant_id)
    if query:
        conditions.append(Dish.name.ilike(f"%{query}%"))

    effective_diet = resolve_diet(diet, profile)
    conditions.extend(diet_conditions(effective_diet))
    if veg_type:
        conditions.append(Dish.veg_type == veg_type)
    if jain_only:
        conditions.append(Dish.veg_type == "veg")
        conditions.append(Dish.jain_friendly.is_(True))
    if spice_level is not None:
        conditions.append(Dish.spice_level == spice_level)
    if max_spice_level is not None:
        conditions.append(Dish.spice_level <= max_spice_level)
    if min_price is not None:
        conditions.append(Dish.price >= min_price)
    if max_price is not None:
        conditions.append(Dish.price <= max_price)
    if price_band is not None:
        conditions.append(
            Dish.restaurant_id.in_(
                select(Restaurant.id).where(Restaurant.price_band == price_band)
            )
        )
    if profile and profile.allergens:
        conditions.append(
            ~or_(*(Dish.allergens.contains([a]) for a in profile.allergens))
        )
    return conditions, query


def _apply_ordering(stmt, *, query: str | None, sort: str, order: str):
    if query:
        q = query.lower()
        return stmt.order_by(
            (func.lower(Dish.name) == q).desc(),
            Dish.name.ilike(f"{query}%").desc(),
            Dish.rating.desc(),
            Dish.id.asc(),
        )
    columns = {
        "name": Dish.name,
        "price": Dish.price,
        "rating": Dish.rating,
        "prep_minutes": Dish.prep_minutes,
    }
    column = columns.get(sort, Dish.rating)
    ordering = column.desc() if order == "desc" else column.asc()
    return stmt.order_by(ordering, Dish.id.asc())


def list_dishes(
    session: Session,
    *,
    restaurant_id: str | None = None,
    q: str | None = None,
    diet: str | None = None,
    veg_type: str | None = None,
    jain_only: bool = False,
    spice_level: int | None = None,
    max_spice_level: int | None = None,
    min_price: int | None = None,
    max_price: int | None = None,
    price_band: int | None = None,
    profile: UserProfile | None = None,
    sort: str = "rating",
    order: str = "desc",
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[Dish], int]:
    conditions, query = _conditions(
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
        profile=profile,
    )
    total = session.execute(
        select(func.count()).select_from(Dish).where(*conditions)
    ).scalar_one()
    stmt = _apply_ordering(
        select(Dish).where(*conditions), query=query, sort=sort, order=order
    )
    items = list(session.execute(stmt.limit(limit).offset(offset)).scalars())
    return items, total


def get_dish(session: Session, dish_id: str) -> Dish | None:
    return session.get(Dish, dish_id)
