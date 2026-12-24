"""Idempotent importer for the read-only Twiggy Genie dataset."""

from __future__ import annotations

import json
import logging
import re
from pathlib import Path
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session, sessionmaker

from app.core.database import SessionLocal
from app.models import Dish, Restaurant

logger = logging.getLogger(__name__)

DATASET_DIR = Path(__file__).resolve().parents[3] / "dataset"
EXPECTED_RESTAURANTS = 120
EXPECTED_DISHES = 3000
BATCH_SIZE = 500

_RESTAURANT_ID = re.compile(r"^R\d+$")
_DISH_ID = re.compile(r"^D\d+$")
_VEG_TYPES = {"veg", "egg", "nonveg"}


def _non_empty_str(value: Any) -> str | None:
    if isinstance(value, str) and value.strip():
        return value.strip()
    return None


def _as_bool(value: Any) -> bool | None:
    return value if isinstance(value, bool) else None


def _as_int(value: Any, *, minimum: int | None = None) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        result = value
    elif isinstance(value, float) and value.is_integer():
        result = int(value)
    else:
        return None
    if minimum is not None and result < minimum:
        return None
    return result


def _as_float(value: Any, *, minimum: float | None = None, maximum: float | None = None) -> float | None:
    if isinstance(value, bool):
        return None
    if not isinstance(value, (int, float)):
        return None
    result = float(value)
    if minimum is not None and result < minimum:
        return None
    if maximum is not None and result > maximum:
        return None
    return result


def _as_allergens(value: Any) -> list[str] | None:
    if value is None:
        return []
    if isinstance(value, str):
        return [item.strip() for item in value.split(";") if item.strip()]
    if isinstance(value, list) and all(isinstance(item, str) for item in value):
        return [item.strip() for item in value if item.strip()]
    return None


def map_restaurant(record: dict[str, Any]) -> dict[str, Any] | None:
    """Map and validate one restaurant record for insertion."""
    record_id = record.get("id")
    if not isinstance(record_id, str) or not _RESTAURANT_ID.match(record_id):
        logger.warning("Skipping restaurant with invalid id: %r", record_id)
        return None

    name = _non_empty_str(record.get("name"))
    city = _non_empty_str(record.get("city"))
    cuisine = _non_empty_str(record.get("cuisine"))
    open_hours = _non_empty_str(record.get("open_hours"))
    description = record.get("description")
    lat = _as_float(record.get("lat"), minimum=-90, maximum=90)
    lng = _as_float(record.get("lng"), minimum=-180, maximum=180)
    rating = _as_float(record.get("rating"), minimum=0, maximum=5)
    is_open = _as_bool(record.get("is_open"))
    price_band = _as_int(record.get("price_band"), minimum=1)

    if price_band is not None and price_band > 4:
        price_band = None
    if description is not None and not isinstance(description, str):
        description = None

    if not all([name, city, cuisine, open_hours]) or any(
        value is None for value in [lat, lng, rating, is_open, price_band]
    ):
        logger.warning("Skipping restaurant %s due to invalid fields", record_id)
        return None

    return {
        "id": record_id,
        "name": name,
        "city": city,
        "cuisine": cuisine,
        "description": description,
        "lat": lat,
        "lng": lng,
        "rating": rating,
        "open_hours": open_hours,
        "is_open": is_open,
        "price_band": price_band,
    }


def map_dish(record: dict[str, Any]) -> dict[str, Any] | None:
    """Map and validate one dish record for insertion."""
    record_id = record.get("id")
    restaurant_id = record.get("restaurant_id")
    if not isinstance(record_id, str) or not _DISH_ID.match(record_id):
        logger.warning("Skipping dish with invalid id: %r", record_id)
        return None
    if not isinstance(restaurant_id, str) or not _RESTAURANT_ID.match(restaurant_id):
        logger.warning("Skipping dish %s with invalid restaurant_id: %r", record_id, restaurant_id)
        return None

    name = _non_empty_str(record.get("name"))
    veg_type = record.get("veg_type")
    jain_friendly = _as_bool(record.get("jain_friendly"))
    spice_level = _as_int(record.get("spice_level"), minimum=0)
    if spice_level is not None and spice_level > 5:
        spice_level = None
    allergens = _as_allergens(record.get("allergens"))
    price = _as_int(record.get("price"), minimum=1)
    prep_minutes = _as_int(record.get("prep_minutes"), minimum=1)
    rating = _as_float(record.get("rating"), minimum=0, maximum=5)

    if veg_type not in _VEG_TYPES:
        veg_type = None

    if not name or any(
        value is None
        for value in [veg_type, jain_friendly, spice_level, allergens, price, prep_minutes, rating]
    ):
        logger.warning("Skipping dish %s due to invalid fields", record_id)
        return None

    return {
        "id": record_id,
        "restaurant_id": restaurant_id,
        "name": name,
        "veg_type": veg_type,
        "jain_friendly": jain_friendly,
        "spice_level": spice_level,
        "allergens": allergens,
        "price": price,
        "prep_minutes": prep_minutes,
        "rating": rating,
    }


def _load_json(path: Path) -> list[dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list) or not all(isinstance(item, dict) for item in data):
        raise ValueError(f"{path.name} must contain a JSON array of objects")
    return data


def _insert_in_batches(
    session: Session,
    model: type[Restaurant] | type[Dish],
    rows: list[dict[str, Any]],
) -> None:
    conflict_column = model.__table__.c.id
    for start in range(0, len(rows), BATCH_SIZE):
        chunk = rows[start : start + BATCH_SIZE]
        statement = (
            pg_insert(model.__table__)
            .values(chunk)
            .on_conflict_do_nothing(index_elements=[conflict_column])
        )
        session.execute(statement)


def import_dataset(
    session_factory: sessionmaker[Session] | None = None,
    dataset_dir: Path = DATASET_DIR,
) -> dict[str, int]:
    """Import restaurants then dishes into the foodpilot schema."""
    if session_factory is None:
        if SessionLocal is None:
            raise RuntimeError("DATABASE_URL is not configured")
        session_factory = SessionLocal

    restaurants_path = dataset_dir / "restaurants.json"
    dishes_path = dataset_dir / "dishes.json"
    restaurant_records = _load_json(restaurants_path)
    dish_records = _load_json(dishes_path)

    if len(restaurant_records) != EXPECTED_RESTAURANTS:
        raise RuntimeError(
            f"restaurants.json count mismatch: expected {EXPECTED_RESTAURANTS}, got {len(restaurant_records)}"
        )
    if len(dish_records) != EXPECTED_DISHES:
        raise RuntimeError(
            f"dishes.json count mismatch: expected {EXPECTED_DISHES}, got {len(dish_records)}"
        )

    restaurant_rows = [row for row in (map_restaurant(r) for r in restaurant_records) if row]
    dish_rows = [row for row in (map_dish(d) for d in dish_records) if row]
    restaurant_ids = {row["id"] for row in restaurant_rows}
    valid_dish_rows = [row for row in dish_rows if row["restaurant_id"] in restaurant_ids]
    skipped_dishes = len(dish_rows) - len(valid_dish_rows)

    with session_factory() as session:
        restaurant_count_before = session.scalar(
            select(func.count()).select_from(Restaurant)
        ) or 0
        _insert_in_batches(session, Restaurant, restaurant_rows)

        dish_count_before = session.scalar(select(func.count()).select_from(Dish)) or 0
        _insert_in_batches(session, Dish, valid_dish_rows)

        restaurant_count_after = session.scalar(
            select(func.count()).select_from(Restaurant)
        ) or 0
        dish_count_after = session.scalar(select(func.count()).select_from(Dish)) or 0
        session.commit()

    restaurants_inserted = restaurant_count_after - restaurant_count_before
    dishes_inserted = dish_count_after - dish_count_before
    summary = {
        "restaurants_source": len(restaurant_records),
        "restaurants_valid": len(restaurant_rows),
        "restaurants_inserted": restaurants_inserted,
        "dishes_source": len(dish_records),
        "dishes_valid": len(valid_dish_rows),
        "dishes_inserted": dishes_inserted,
        "dishes_skipped_invalid_or_missing_restaurant": skipped_dishes,
    }
    logger.info("Dataset import complete: %s", summary)
    return summary


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    import_dataset()


if __name__ == "__main__":
    main()
