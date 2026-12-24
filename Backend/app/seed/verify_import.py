"""Verify the imported foodpilot dataset and schema."""

from __future__ import annotations

import json
import logging
import sys

from sqlalchemy import func, select, text

from app.core.database import SessionLocal, engine
from app.models import (
    Cart,
    CartItem,
    Dish,
    Order,
    OrderItem,
    Restaurant,
    User,
    UserProfile,
)

logger = logging.getLogger(__name__)

BUSINESS_TABLES = {
    "users",
    "user_profiles",
    "restaurants",
    "dishes",
    "carts",
    "cart_items",
    "orders",
    "order_items",
}
EXPECTED_RESTAURANTS = 120
EXPECTED_DISHES = 3000


def _count(session, model) -> int:
    return int(session.scalar(select(func.count()).select_from(model)) or 0)


def verify_import(session) -> dict:
    """Return a verification summary for the current database."""
    counts = {
        "users": _count(session, User),
        "user_profiles": _count(session, UserProfile),
        "restaurants": _count(session, Restaurant),
        "dishes": _count(session, Dish),
        "carts": _count(session, Cart),
        "cart_items": _count(session, CartItem),
        "orders": _count(session, Order),
        "order_items": _count(session, OrderItem),
    }

    invalid_dish_refs = session.scalar(
        select(func.count())
        .select_from(Dish)
        .outerjoin(Restaurant, Dish.restaurant_id == Restaurant.id)
        .where(Restaurant.id.is_(None))
    ) or 0

    duplicate_dishes = session.execute(
        select(Dish.id, func.count())
        .group_by(Dish.id)
        .having(func.count() > 1)
    ).all()
    duplicate_restaurants = session.execute(
        select(Restaurant.id, func.count())
        .group_by(Restaurant.id)
        .having(func.count() > 1)
    ).all()

    tables = set(
        session.execute(
            text(
                "SELECT table_name FROM information_schema.tables "
                "WHERE table_schema = 'foodpilot'"
            )
        ).scalars()
    )

    restaurant_r001 = session.get(Restaurant, "R001")
    dish_d0001 = session.get(Dish, "D0001")
    r001_dish_count = len(restaurant_r001.dishes) if restaurant_r001 else None
    d0001_restaurant_id = dish_d0001.restaurant_id if dish_d0001 else None

    checks = {
        "business_tables_present": BUSINESS_TABLES.issubset(tables),
        "restaurant_count_ok": counts["restaurants"] == EXPECTED_RESTAURANTS,
        "dish_count_ok": counts["dishes"] == EXPECTED_DISHES,
        "no_invalid_dish_refs": invalid_dish_refs == 0,
        "no_duplicate_dishes": len(duplicate_dishes) == 0,
        "no_duplicate_restaurants": len(duplicate_restaurants) == 0,
        "r001_has_25_dishes": r001_dish_count == 25,
        "d0001_belongs_to_r001": d0001_restaurant_id == "R001",
    }

    return {
        "ok": all(checks.values()),
        "checks": checks,
        "counts": counts,
        "invalid_dish_refs": invalid_dish_refs,
        "duplicate_dishes": [row[0] for row in duplicate_dishes],
        "duplicate_restaurants": [row[0] for row in duplicate_restaurants],
        "r001_dish_count": r001_dish_count,
        "d0001_restaurant_id": d0001_restaurant_id,
        "foodpilot_tables": sorted(tables),
    }


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    if engine is None or SessionLocal is None:
        raise RuntimeError("DATABASE_URL is not configured")

    with SessionLocal() as session:
        summary = verify_import(session)

    print(json.dumps(summary, indent=2, default=str))
    return 0 if summary["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
