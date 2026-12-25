"""Authentication schema validation tests."""

import pytest
from pydantic import ValidationError

from app.schemas.auth import (
    EvalTokenIn,
    ProfileUpdate,
    normalize_allergens,
    normalize_city,
    normalize_diet,
)


def test_diet_normalization() -> None:
    assert normalize_diet("Vegetarian") == "veg"
    assert normalize_diet("veg") == "veg"
    assert normalize_diet("Jain") == "jain"
    assert normalize_diet("egg") == "eggetarian"
    assert normalize_diet("non vegetarian") == "nonveg"
    assert normalize_diet(None) is None

    with pytest.raises(ValueError):
        normalize_diet("keto")


def test_allergen_normalization() -> None:
    assert normalize_allergens(["Peanuts", "tree nuts", "milk"]) == [
        "peanut",
        "tree_nut",
        "dairy",
    ]
    assert normalize_allergens(None) == []
    assert normalize_allergens([]) == []

    with pytest.raises(ValueError):
        normalize_allergens(["MSG"])


def test_city_normalization() -> None:
    assert normalize_city("bangalore") == "Bengaluru"
    assert normalize_city("new delhi") == "Delhi"
    assert normalize_city("  Mumbai  ") == "Mumbai"
    assert normalize_city("Nashik") == "Nashik"
    assert normalize_city(None) is None


def test_budget_validation() -> None:
    assert ProfileUpdate(budget=500).budget == 500
    assert ProfileUpdate(budget=None).budget is None

    with pytest.raises(ValidationError):
        ProfileUpdate(budget=0)
    with pytest.raises(ValidationError):
        ProfileUpdate(budget=100001)


def test_eval_token_defaults_are_optional() -> None:
    payload = EvalTokenIn()

    assert payload.diet is None
    assert payload.allergens is None
    assert payload.city is None
    assert payload.budget is None
