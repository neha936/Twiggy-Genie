"""Pydantic schemas for commerce APIs."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, model_validator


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


class RestaurantSubtotal(BaseModel):
    restaurant_id: str
    restaurant_name: str
    subtotal: int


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


class OrderPreviewIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    delivery_address: str | None = Field(default=None, min_length=3, max_length=500)
    customer_lat: float | None = Field(default=None, ge=-90, le=90)
    customer_lng: float | None = Field(default=None, ge=-180, le=180)

    @model_validator(mode="after")
    def validate_coordinates_pair(self) -> "OrderPreviewIn":
        if (self.customer_lat is None) != (self.customer_lng is None):
            raise ValueError("customer_lat and customer_lng must be provided together")
        return self


class OrderPreviewOut(BaseModel):
    confirmation_id: str | None = None
    expires_at: datetime | None = None
    delivery_address: str
    cart_id: uuid.UUID
    items: list[CartItemOut]
    restaurant_subtotals: list[RestaurantSubtotal]
    subtotal: int
    delivery_fee: int = 0
    grand_total: int
    budget: int | None = None
    budget_exceeded: bool = False
    eta: CartEtaOut | None = None
    ready: bool
    errors: list[str] = []
    warnings: list[str] = []


class OrderConfirmIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    confirmation_id: str = Field(min_length=1, max_length=64)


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
    status_history: list[dict[str, Any]] = []
    items: list[OrderItemOut]
    created_at: datetime
    updated_at: datetime


class OrderPage(BaseModel):
    items: list[OrderOut]
    total: int
    limit: int
    offset: int
