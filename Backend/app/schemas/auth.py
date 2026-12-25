"""Pydantic schemas for authentication and profiles."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

DIET_VALUES = {"veg", "jain", "eggetarian", "nonveg"}
ALLERGEN_VALUES = {"dairy", "egg", "gluten", "peanut", "shellfish", "soy", "tree_nut"}
ALLERGEN_SYNONYMS = {
    "milk": "dairy",
    "peanuts": "peanut",
    "tree nut": "tree_nut",
    "tree nuts": "tree_nut",
    "tree_nuts": "tree_nut",
    "tree-nut": "tree_nut",
    "tree-nuts": "tree_nut",
    "soya": "soy",
    "soybean": "soy",
    "soybeans": "soy",
    "eggs": "egg",
    "prawn": "shellfish",
    "prawns": "shellfish",
    "shrimp": "shellfish",
    "crab": "shellfish",
    "lobster": "shellfish",
}
DIET_SYNONYMS = {
    "vegetarian": "veg",
    "veg": "veg",
    "jain": "jain",
    "egg": "eggetarian",
    "eggetarian": "eggetarian",
    "nonveg": "nonveg",
    "non-veg": "nonveg",
    "non vegetarian": "nonveg",
}
CITY_CANONICAL = {
    "bengaluru": "Bengaluru",
    "bangalore": "Bengaluru",
    "mumbai": "Mumbai",
    "bombay": "Mumbai",
    "delhi": "Delhi",
    "new delhi": "Delhi",
    "hyderabad": "Hyderabad",
    "secunderabad": "Hyderabad",
    "chennai": "Chennai",
    "madras": "Chennai",
    "pune": "Pune",
}


def normalize_diet(value: str | None) -> str | None:
    if value is None:
        return None
    key = str(value).strip().lower()
    if not key:
        return None
    normalized = DIET_SYNONYMS.get(key, key)
    if normalized not in DIET_VALUES:
        raise ValueError("diet must be one of: veg, jain, eggetarian, nonveg")
    return normalized


def normalize_allergens(values: list[str] | None) -> list[str]:
    if values is None:
        return []
    normalized: list[str] = []
    for value in values:
        key = str(value).strip().lower()
        if not key:
            continue
        allergen = ALLERGEN_SYNONYMS.get(key, key)
        if allergen not in ALLERGEN_VALUES:
            raise ValueError(
                "allergens must use dataset values: dairy, egg, gluten, peanut, shellfish, soy, tree_nut"
            )
        if allergen not in normalized:
            normalized.append(allergen)
    return normalized


def normalize_city(value: str | None) -> str | None:
    if value is None:
        return None
    city = str(value).strip()
    if not city:
        return None
    return CITY_CANONICAL.get(city.lower(), city)


class RegisterIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class ProfileFields(BaseModel):
    """Shared optional profile preference fields."""

    model_config = ConfigDict(str_strip_whitespace=True)

    diet: str | None = None
    allergens: list[str] | None = None
    city: str | None = None
    budget: int | None = Field(default=None, gt=0, le=100000)

    @field_validator("diet")
    @classmethod
    def validate_diet(cls, value: str | None) -> str | None:
        return normalize_diet(value)

    @field_validator("allergens")
    @classmethod
    def validate_allergens(cls, value: list[str] | None) -> list[str] | None:
        return normalize_allergens(value)

    @field_validator("city")
    @classmethod
    def validate_city(cls, value: str | None) -> str | None:
        return normalize_city(value)


class ProfileUpdate(ProfileFields):
    """Partial profile update payload."""


class EvalTokenIn(ProfileFields):
    """Evaluation token request payload."""


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: uuid.UUID
    full_name: str | None = None
    diet: str | None = None
    allergens: list[str]
    city: str | None = None
    budget: int | None = None
    address: str | None = None
    phone: str | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    is_active: bool
    created_at: datetime
    profile: ProfileOut | None = None


class EvalTokenOut(BaseModel):
    token: str
