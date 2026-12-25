from __future__ import annotations

import asyncio
import uuid
from types import SimpleNamespace
from unittest.mock import Mock

import pytest

from foodpilot_mcp.services import backend
from foodpilot_mcp.tools import cart, discovery, ordering
from foodpilot_mcp.tools import _common


def _auth(monkeypatch, user):
    monkeypatch.setattr(_common, "authenticate", lambda ctx: user)


def test_search_restaurants_uses_authenticated_user(monkeypatch, ctx, user):
    _auth(monkeypatch, user)
    seen = {}

    def fake(user_arg, params):
        seen["user"] = user_arg
        seen["params"] = params
        return {"items": [], "total": 0, "limit": 20, "offset": 0}

    monkeypatch.setattr(backend, "search_restaurants", fake)
    result = asyncio.run(discovery.search_restaurants(ctx, q="biryani", limit=5))
    assert result["success"] is True
    assert seen["user"] is user
    assert seen["params"]["q"] == "biryani"
    assert seen["params"]["limit"] == 5


def test_get_menu_returns_backend_payload(monkeypatch, ctx, user):
    _auth(monkeypatch, user)
    payload = {"restaurant": {"id": "R001"}, "can_order": True, "items": [], "total": 0}
    monkeypatch.setattr(backend, "get_menu", lambda user_arg, rid: payload)
    result = asyncio.run(discovery.get_menu(ctx, "R001"))
    assert result == {"success": True, "message": "Menu retrieved", "data": payload}


def test_add_to_cart_rejects_invalid_quantity_before_backend(monkeypatch, ctx):
    _auth(monkeypatch, SimpleNamespace(id=uuid.uuid4(), is_active=True, profile=None))
    spy = Mock()
    monkeypatch.setattr(backend, "add_to_cart", spy)
    result = asyncio.run(cart.add_to_cart(ctx, "D0001", 0))
    assert result["success"] is False
    assert result["error"]["code"] == "INVALID_ARGUMENT"
    spy.assert_not_called()


def test_add_to_cart_calls_backend_with_user(monkeypatch, ctx, user):
    _auth(monkeypatch, user)
    seen = {}

    def fake(user_arg, dish_id, quantity):
        seen.update(user=user_arg, dish_id=dish_id, quantity=quantity)
        return {"id": "cart"}

    monkeypatch.setattr(backend, "add_to_cart", fake)
    result = asyncio.run(cart.add_to_cart(ctx, "D0001", 2))
    assert result["success"] is True
    assert seen == {"user": user, "dish_id": "D0001", "quantity": 2}


def test_view_cart(monkeypatch, ctx, user):
    _auth(monkeypatch, user)
    monkeypatch.setattr(backend, "view_cart", lambda user_arg: {"items": []})
    result = asyncio.run(cart.view_cart(ctx))
    assert result["success"] is True
    assert result["data"] == {"items": []}


def test_preview_order_does_not_place_order(monkeypatch, ctx, user):
    _auth(monkeypatch, user)
    place_spy = Mock()
    monkeypatch.setattr(backend, "place_order", place_spy)
    preview = {"confirmation_id": "cnf", "ready": True, "grand_total": 100}
    monkeypatch.setattr(
        backend,
        "preview_order",
        lambda user_arg, address, lat, lng: preview,
    )
    result = asyncio.run(ordering.preview_order(ctx))
    assert result["success"] is True
    assert result["data"]["confirmation_id"] == "cnf"
    place_spy.assert_not_called()


def test_place_order_requires_confirmation_id(ctx):
    result = asyncio.run(ordering.place_order(ctx, ""))
    assert result["success"] is False
    assert result["error"]["code"] == "INVALID_CONFIRMATION"


def test_place_order_uses_authenticated_user_and_confirmation(monkeypatch, ctx, user):
    _auth(monkeypatch, user)
    seen = {}

    def fake(user_arg, confirmation_id):
        seen.update(user=user_arg, confirmation_id=confirmation_id)
        return {"id": "ord", "status": "pending"}

    monkeypatch.setattr(backend, "place_order", fake)
    result = asyncio.run(ordering.place_order(ctx, "cnf_123"))
    assert result["success"] is True
    assert seen == {"user": user, "confirmation_id": "cnf_123"}


def test_track_and_cancel_use_authenticated_user(monkeypatch, ctx, user):
    _auth(monkeypatch, user)
    order_id = uuid.uuid4()
    seen = {}

    def track(user_arg, oid):
        seen["track"] = (user_arg, oid)
        return {"id": str(oid), "status": "pending"}

    def cancel(user_arg, oid):
        seen["cancel"] = (user_arg, oid)
        return {"id": str(oid), "status": "cancelled"}

    monkeypatch.setattr(backend, "track_order", track)
    monkeypatch.setattr(backend, "cancel_order", cancel)
    assert asyncio.run(ordering.track_order(ctx, order_id))["success"] is True
    assert asyncio.run(ordering.cancel_order(ctx, order_id))["success"] is True
    assert seen["track"] == (user, order_id)
    assert seen["cancel"] == (user, order_id)
