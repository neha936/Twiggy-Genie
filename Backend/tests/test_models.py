"""Tests for SQLAlchemy model metadata and relationships."""

import uuid

from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import configure_mappers

import app.models  # noqa: F401 - register models
from app.core.database import Base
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

EXPECTED_TABLES = {
    ("foodpilot", "users"),
    ("foodpilot", "user_profiles"),
    ("foodpilot", "restaurants"),
    ("foodpilot", "dishes"),
    ("foodpilot", "carts"),
    ("foodpilot", "cart_items"),
    ("foodpilot", "orders"),
    ("foodpilot", "order_items"),
}


def _tables():
    return {(table.schema, table.name) for table in Base.metadata.tables.values()}


def _fk_target(column):
    return next(iter(column.foreign_keys)).column


def test_all_models_registered_in_foodpilot_schema():
    configure_mappers()
    assert EXPECTED_TABLES.issubset(_tables())
    assert all(table.schema == "foodpilot" for table in Base.metadata.tables.values())


def test_primary_key_types():
    assert User.__table__.c.id.primary_key
    assert isinstance(User.__table__.c.id.type, PG_UUID)
    assert Restaurant.__table__.c.id.primary_key
    assert Dish.__table__.c.id.primary_key
    assert Cart.__table__.c.id.primary_key
    assert CartItem.__table__.c.id.primary_key
    assert Order.__table__.c.id.primary_key
    assert OrderItem.__table__.c.id.primary_key
    assert UserProfile.__table__.c.user_id.primary_key


def test_dataset_id_columns_are_strings():
    assert Restaurant.__table__.c.id.type.length == 16
    assert Dish.__table__.c.id.type.length == 16
    assert Dish.__table__.c.restaurant_id.type.length == 16


def test_foreign_keys_target_foodpilot_schema():
    profile_fk = _fk_target(UserProfile.__table__.c.user_id)
    assert (profile_fk.table.schema, profile_fk.table.name) == ("foodpilot", "users")

    dish_fk = _fk_target(Dish.__table__.c.restaurant_id)
    assert (dish_fk.table.schema, dish_fk.table.name) == ("foodpilot", "restaurants")

    cart_user_fk = _fk_target(Cart.__table__.c.user_id)
    assert (cart_user_fk.table.schema, cart_user_fk.table.name) == ("foodpilot", "users")

    cart_item_cart_fk = _fk_target(CartItem.__table__.c.cart_id)
    assert (cart_item_cart_fk.table.schema, cart_item_cart_fk.table.name) == ("foodpilot", "carts")

    cart_item_dish_fk = _fk_target(CartItem.__table__.c.dish_id)
    assert (cart_item_dish_fk.table.schema, cart_item_dish_fk.table.name) == ("foodpilot", "dishes")

    order_user_fk = _fk_target(Order.__table__.c.user_id)
    assert (order_user_fk.table.schema, order_user_fk.table.name) == ("foodpilot", "users")

    order_cart_fk = _fk_target(Order.__table__.c.cart_id)
    assert (order_cart_fk.table.schema, order_cart_fk.table.name) == ("foodpilot", "carts")

    order_item_order_fk = _fk_target(OrderItem.__table__.c.order_id)
    assert (order_item_order_fk.table.schema, order_item_order_fk.table.name) == ("foodpilot", "orders")

    order_item_dish_fk = _fk_target(OrderItem.__table__.c.dish_id)
    assert (order_item_dish_fk.table.schema, order_item_dish_fk.table.name) == ("foodpilot", "dishes")


def test_relationship_cardinality():
    configure_mappers()
    assert User.__mapper__.relationships["profile"].uselist is False
    assert User.__mapper__.relationships["carts"].uselist is True
    assert User.__mapper__.relationships["orders"].uselist is True
    assert Cart.__mapper__.relationships["items"].uselist is True
    assert Restaurant.__mapper__.relationships["dishes"].uselist is True
    assert Dish.__mapper__.relationships["restaurant"].uselist is False
    assert Order.__mapper__.relationships["items"].uselist is True
    assert OrderItem.__mapper__.relationships["dish"].uselist is False


def test_active_cart_partial_unique_index():
    indexes = {index.name: index for index in Cart.__table__.indexes}
    assert "uq_carts_active_user" in indexes
    assert indexes["uq_carts_active_user"].unique is True


def test_uuid_defaults_are_callable():
    for model in [User, Cart, CartItem, Order, OrderItem]:
        column = model.__table__.c.id
        assert column.default is not None
        assert callable(column.default.arg) or hasattr(column.default.arg, "__call__")
