"""Pydantic schemas for commerce APIs."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class RestaurantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    city: str
    cuisine: str
    description: str | None = None
    lat: float
    lng: float
    rating: float
    open_hours: str
    is_open: bool
    price_band: int


class RestaurantPage(BaseModel):
    items: list[RestaurantOut]
    total: int
    limit: int
    offset: int


class DishOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    restaurant_id: str
    name: str
    veg_type: str
    jain_friendly: bool
    spice_level: int
    allergens: list[str]
    price: int
    prep_minutes: int
    rating: float


class DishPage(BaseModel):
    items: list[DishOut]
    total: int
    limit: int
    offset: int


class EtaOut(BaseModel):
    restaurant_id: str
    prep_minutes: int
    travel_minutes: int | None = None
    distance_km: float | None = None
    total_minutes: int
    approximate: bool = True
    note: str = "Estimate only; not a guaranteed delivery time."


class CartEtaRestaurant(BaseModel):
    restaurant_id: str
    restaurant_name: str
    prep_minutes: int
    travel_minutes: int | None = None
    distance_km: float | None = None
    total_minutes: int
    approximate: bool = True


class CartEtaOut(BaseModel):
    cart_id: uuid.UUID
    approximate: bool = True
    overall_total_minutes: int
    restaurants: list[CartEtaRestaurant]
    note: str = "Estimate only; not a guaranteed delivery time."


class CartItemOut(BaseModel):
    id: uuid.UUID
    dish_id: str
    dish_name: str
    restaurant_id: str
    restaurant_name: str
    quantity: int
    unit_price: int
    subtotal: int
    veg_type: str
    jain_friendly: bool
    spice_level: int
    allergens: list[str]
    restaurant_is_open: bool
    diet_compatible: bool | None = None
    allergen_conflicts: list[str] = []


class CartOut(BaseModel):
    id: uuid.UUID
    status: str
    items: list[CartItemOut]
    item_count: int
    subtotal: int
    delivery_fee: int = 0
    grand_total: int
    restaurant_ids: list[str]
    budget: int | None = None
    budget_exceeded: bool = False


class AddCartItemIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    dish_id: str = Field(min_length=1, max_length=16)
    quantity: int = Field(gt=0, le=100)


class UpdateCartItemIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    quantity: int = Field(gt=0, le=100)


class CheckoutIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    delivery_address: str = Field(min_length=3, max_length=500)


class OrderItemOut(BaseModel):
    id: uuid.UUID
    dish_id: str
    dish_name: str
    restaurant_id: str
    restaurant_name: str
    quantity: int
    unit_price: int
    subtotal: int
    veg_type: str


class OrderOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    status: str
    delivery_address: str
    total_amount: int
    items: list[OrderItemOut]
    created_at: datetime
    updated_at: datetime


class OrderPage(BaseModel):
    items: list[OrderOut]
    total: int
    limit: int
    offset: int
