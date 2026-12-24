"""Tests for dataset import mapping and validation."""

import json

from app.seed.import_dataset import (
    DATASET_DIR,
    EXPECTED_DISHES,
    EXPECTED_RESTAURANTS,
    map_dish,
    map_restaurant,
)


def _restaurant_record(**overrides):
    record = {
        "id": "R001",
        "name": "Chaat Hub 1",
        "city": "Bengaluru",
        "cuisine": "South Indian",
        "description": "South Indian favourites in Bengaluru, cooked fresh.",
        "lat": 13.04221,
        "lng": 77.61355,
        "rating": 4.7,
        "open_hours": "10:00-23:00",
        "is_open": True,
        "price_band": 2,
    }
    record.update(overrides)
    return record


def _dish_record(**overrides):
    record = {
        "id": "D0001",
        "restaurant_id": "R001",
        "name": "Mysore Masala Dosa",
        "veg_type": "veg",
        "jain_friendly": False,
        "spice_level": 4,
        "allergens": [],
        "price": 343,
        "prep_minutes": 10,
        "rating": 4.1,
    }
    record.update(overrides)
    return record


def test_map_restaurant_valid_record():
    row = map_restaurant(_restaurant_record())
    assert row is not None
    assert row["id"] == "R001"
    assert row["city"] == "Bengaluru"
    assert row["is_open"] is True
    assert row["price_band"] == 2


def test_map_restaurant_rejects_invalid_id():
    assert map_restaurant(_restaurant_record(id="X001")) is None


def test_map_restaurant_rejects_missing_required_field():
    assert map_restaurant(_restaurant_record(name="")) is None
    assert map_restaurant(_restaurant_record(price_band=5)) is None


def test_map_dish_valid_record():
    row = map_dish(_dish_record())
    assert row is not None
    assert row["id"] == "D0001"
    assert row["restaurant_id"] == "R001"
    assert row["allergens"] == []


def test_map_dish_allows_zero_spice_level():
    assert map_dish(_dish_record(spice_level=0)) is not None


def test_map_dish_rejects_invalid_values():
    assert map_dish(_dish_record(id="BAD")) is None
    assert map_dish(_dish_record(restaurant_id="BAD")) is None
    assert map_dish(_dish_record(veg_type="vegan")) is None
    assert map_dish(_dish_record(spice_level=6)) is None
    assert map_dish(_dish_record(price=0)) is None


def test_map_dish_validates_restaurant_id_format_only():
    assert map_dish(_dish_record(restaurant_id="R9999")) is not None


def test_map_dish_parses_semicolon_allergens():
    row = map_dish(_dish_record(allergens="dairy; egg ;"))
    assert row is not None
    assert row["allergens"] == ["dairy", "egg"]


def test_dataset_source_counts_match_targets():
    restaurants = json.loads((DATASET_DIR / "restaurants.json").read_text(encoding="utf-8"))
    dishes = json.loads((DATASET_DIR / "dishes.json").read_text(encoding="utf-8"))
    assert len(restaurants) == EXPECTED_RESTAURANTS
    assert len(dishes) == EXPECTED_DISHES
