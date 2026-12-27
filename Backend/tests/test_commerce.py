"""Commerce API tests for restaurants, dishes, ETA, cart, and orders."""

import uuid

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.main import app
from app.models.cart import Cart, CartItem
from app.models.dish import Dish
from app.models.order import Order, OrderItem
from app.models.restaurant import Restaurant
from app.models.user import User, UserProfile

client = TestClient(app)
_settings = get_settings()


def _eval_token(profile: dict | None = None) -> tuple[str, str]:
    response = client.post("/api/eval/token", json=profile or {})
    assert response.status_code == 200, response.text
    token = response.json()["token"]
    payload = jwt.decode(token, _settings.jwt_secret, algorithms=[_settings.jwt_algorithm])
    return token, payload["sub"]


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _cleanup_user(user_id: str) -> None:
    uid = uuid.UUID(user_id)
    with SessionLocal() as session:
        session.execute(
            delete(OrderItem).where(
                OrderItem.order_id.in_(select(Order.id).where(Order.user_id == uid))
            )
        )
        session.execute(delete(Order).where(Order.user_id == uid))
        session.execute(
            delete(CartItem).where(
                CartItem.cart_id.in_(select(Cart.id).where(Cart.user_id == uid))
            )
        )
        session.execute(delete(Cart).where(Cart.user_id == uid))
        session.execute(delete(UserProfile).where(UserProfile.user_id == uid))
        session.execute(delete(User).where(User.id == uid))
        session.commit()


def _dish_id(**filters) -> str:
    with SessionLocal() as session:
        stmt = select(Dish.id)
        for key, value in filters.items():
            stmt = stmt.where(getattr(Dish, key) == value)
        dish_id = session.execute(stmt.limit(1)).scalar_one()
        return dish_id


def _dish_with_allergen(allergen: str) -> str:
    with SessionLocal() as session:
        dish_id = session.execute(
            select(Dish.id).where(Dish.allergens.contains([allergen])).limit(1)
        ).scalar_one()
        return dish_id


def _closed_restaurant_dish_id() -> str:
    with SessionLocal() as session:
        dish_id = session.execute(
            select(Dish.id)
            .join(Restaurant, Dish.restaurant_id == Restaurant.id)
            .where(Restaurant.is_open.is_(False))
            .limit(1)
        ).scalar_one()
        return dish_id


# ---------------- Restaurants ----------------


def test_restaurant_list_and_pagination() -> None:
    response = client.get("/api/v1/restaurants", params={"limit": 5, "offset": 0})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["total"] >= 120
    assert len(body["items"]) == 5
    assert body["limit"] == 5 and body["offset"] == 0
    assert body["items"][0]["id"].startswith("R")


def test_restaurant_invalid_pagination() -> None:
    assert client.get("/api/v1/restaurants", params={"limit": 0}).status_code == 422
    assert client.get("/api/v1/restaurants", params={"offset": -1}).status_code == 422


def test_restaurant_detail_and_not_found() -> None:
    response = client.get("/api/v1/restaurants/R001")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["id"] == "R001"
    assert {"id", "name", "city", "cuisine", "lat", "lng", "rating", "is_open", "price_band"} <= set(body)
    assert client.get("/api/v1/restaurants/R999").status_code == 404


def test_restaurant_search_filters_and_sort() -> None:
    by_name = client.get("/api/v1/restaurants", params={"q": "Chaat", "limit": 10})
    assert by_name.status_code == 200
    assert by_name.json()["total"] >= 1

    by_city = client.get("/api/v1/restaurants", params={"city": "Bengaluru", "limit": 100})
    assert by_city.status_code == 200
    assert all(item["city"] == "Bengaluru" for item in by_city.json()["items"])

    by_cuisine = client.get("/api/v1/restaurants", params={"cuisine": "Chinese", "limit": 100})
    assert by_cuisine.status_code == 200
    assert all(item["cuisine"].lower() == "chinese" for item in by_cuisine.json()["items"])

    veg = client.get("/api/v1/restaurants", params={"veg_only": True, "limit": 100})
    assert veg.status_code == 200
    assert veg.json()["total"] >= 1

    band = client.get("/api/v1/restaurants", params={"price_band": 1, "limit": 100})
    assert band.status_code == 200
    assert all(item["price_band"] == 1 for item in band.json()["items"])

    open_only = client.get("/api/v1/restaurants", params={"is_open": True, "limit": 100})
    assert open_only.status_code == 200
    assert all(item["is_open"] is True for item in open_only.json()["items"])

    by_name_sort = client.get(
        "/api/v1/restaurants", params={"sort": "name", "order": "asc", "limit": 10}
    )
    assert by_name_sort.status_code == 200
    names = [item["name"] for item in by_name_sort.json()["items"]]
    assert names == sorted(names, key=str.lower)


# ---------------- Dishes ----------------


def test_dish_list_is_public_but_detail_requires_auth() -> None:
    listing = client.get("/api/v1/dishes")
    assert listing.status_code == 200
    assert listing.json()["total"] >= 1
    assert client.get("/api/v1/dishes/D0001").status_code == 401


def test_dish_list_filters_sort_and_pagination() -> None:
    token, _ = _eval_token()
    headers = _auth(token)

    response = client.get("/api/v1/dishes", headers=headers, params={"limit": 10})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["total"] >= 3000
    assert len(body["items"]) == 10

    veg = client.get("/api/v1/dishes", headers=headers, params={"veg_type": "veg", "limit": 100})
    assert all(item["veg_type"] == "veg" for item in veg.json()["items"])

    jain = client.get("/api/v1/dishes", headers=headers, params={"jain_only": True, "limit": 100})
    assert all(item["veg_type"] == "veg" and item["jain_friendly"] for item in jain.json()["items"])

    spicy = client.get("/api/v1/dishes", headers=headers, params={"max_spice_level": 1, "limit": 100})
    assert all(item["spice_level"] <= 1 for item in spicy.json()["items"])

    cheap = client.get(
        "/api/v1/dishes", headers=headers, params={"min_price": 100, "max_price": 300, "limit": 100}
    )
    assert all(100 <= item["price"] <= 300 for item in cheap.json()["items"])

    band = client.get("/api/v1/dishes", headers=headers, params={"price_band": 1, "limit": 100})
    assert band.status_code == 200

    by_restaurant = client.get(
        "/api/v1/dishes", headers=headers, params={"restaurant_id": "R001", "limit": 100}
    )
    assert all(item["restaurant_id"] == "R001" for item in by_restaurant.json()["items"])

    by_price = client.get("/api/v1/dishes", headers=headers, params={"sort": "price", "order": "asc", "limit": 20})
    prices = [item["price"] for item in by_price.json()["items"]]
    assert prices == sorted(prices)

    assert client.get("/api/v1/dishes", headers=headers, params={"veg_type": "keto"}).status_code == 422
    assert client.get("/api/v1/dishes", headers=headers, params={"diet": "keto"}).status_code == 422
    assert client.get("/api/v1/dishes", headers=headers, params={"spice_level": 9}).status_code == 422


def test_dish_detail_and_not_found() -> None:
    token, _ = _eval_token()
    response = client.get("/api/v1/dishes/D0001", headers=_auth(token))
    assert response.status_code == 200, response.text
    assert response.json()["id"] == "D0001"
    assert client.get("/api/v1/dishes/D9999", headers=_auth(token)).status_code == 404


def test_restaurant_menu() -> None:
    token, _ = _eval_token()
    response = client.get("/api/v1/restaurants/R001/dishes", headers=_auth(token), params={"limit": 100})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["total"] == 25
    assert all(item["restaurant_id"] == "R001" for item in body["items"])
    assert client.get("/api/v1/restaurants/R999/dishes", headers=_auth(token)).status_code == 404


def test_profile_diet_and_allergen_defaults() -> None:
    token, user_id = _eval_token({"diet": "veg", "allergens": ["peanut"]})
    try:
        response = client.get("/api/v1/dishes", headers=_auth(token), params={"limit": 100})
        assert response.status_code == 200, response.text
        items = response.json()["items"]
        assert items, "expected dishes for veg/no-peanut profile"
        assert all(item["veg_type"] == "veg" for item in items)
        assert all("peanut" not in item["allergens"] for item in items)
    finally:
        _cleanup_user(user_id)

    token, user_id = _eval_token({"diet": "jain"})
    try:
        response = client.get("/api/v1/dishes", headers=_auth(token), params={"limit": 100})
        items = response.json()["items"]
        assert all(item["veg_type"] == "veg" and item["jain_friendly"] for item in items)
    finally:
        _cleanup_user(user_id)


# ---------------- ETA ----------------


def test_restaurant_eta_fallback_and_coordinates() -> None:
    token, user_id = _eval_token()
    try:
        headers = _auth(token)
        fallback = client.get("/api/v1/restaurants/R001/eta", headers=headers)
        assert fallback.status_code == 200, fallback.text
        body = fallback.json()
        assert body["restaurant_id"] == "R001"
        assert body["approximate"] is True
        assert body["travel_minutes"] is None
        assert body["distance_km"] is None
        assert body["total_minutes"] > 0

        located = client.get(
            "/api/v1/restaurants/R001/eta",
            headers=headers,
            params={"customer_lat": 13.0, "customer_lng": 77.6},
        )
        assert located.status_code == 200, located.text
        located_body = located.json()
        assert located_body["distance_km"] is not None
        assert located_body["travel_minutes"] is not None
        assert located_body["total_minutes"] >= located_body["prep_minutes"]

        assert client.get("/api/v1/restaurants/R999/eta", headers=headers).status_code == 404
        assert (
            client.get(
                "/api/v1/restaurants/R001/eta",
                headers=headers,
                params={"customer_lat": 13.0},
            ).status_code
            == 422
        )
        assert (
            client.get(
                "/api/v1/restaurants/R001/eta",
                headers=headers,
                params={"customer_lat": 999, "customer_lng": 77.6},
            ).status_code
            == 422
        )
    finally:
        _cleanup_user(user_id)


def test_cart_eta_empty_and_with_item() -> None:
    token, user_id = _eval_token()
    try:
        headers = _auth(token)
        empty = client.get("/api/v1/cart/eta", headers=headers)
        assert empty.status_code == 200, empty.text
        assert empty.json()["restaurants"] == []
        assert empty.json()["overall_total_minutes"] == 0

        dish_id = _dish_id(restaurant_id="R001", veg_type="veg")
        added = client.post(
            "/api/v1/cart/items", headers=headers, json={"dish_id": dish_id, "quantity": 1}
        )
        assert added.status_code == 200, added.text

        eta = client.get("/api/v1/cart/eta", headers=headers)
        assert eta.status_code == 200, eta.text
        body = eta.json()
        assert body["approximate"] is True
        assert len(body["restaurants"]) == 1
        assert body["restaurants"][0]["restaurant_id"] == "R001"
        assert body["overall_total_minutes"] > 0
    finally:
        _cleanup_user(user_id)


# ---------------- Cart ----------------


def test_cart_empty_add_update_remove_clear() -> None:
    token, user_id = _eval_token()
    try:
        headers = _auth(token)
        empty = client.get("/api/v1/cart", headers=headers)
        assert empty.status_code == 200, empty.text
        cart = empty.json()
        assert cart["items"] == []
        assert cart["subtotal"] == 0 and cart["grand_total"] == 0
        assert cart["id"]

        dish_id = _dish_id(restaurant_id="R001", veg_type="veg")
        added = client.post(
            "/api/v1/cart/items", headers=headers, json={"dish_id": dish_id, "quantity": 2}
        )
        assert added.status_code == 200, added.text
        cart = added.json()
        assert len(cart["items"]) == 1
        item = cart["items"][0]
        assert item["dish_id"] == dish_id
        assert item["quantity"] == 2
        assert item["unit_price"] > 0
        assert item["subtotal"] == item["unit_price"] * 2
        assert cart["subtotal"] == item["subtotal"]
        assert cart["restaurant_ids"] == ["R001"]
        item_id = item["id"]

        again = client.post(
            "/api/v1/cart/items", headers=headers, json={"dish_id": dish_id, "quantity": 1}
        )
        assert again.json()["items"][0]["quantity"] == 3

        updated = client.put(
            f"/api/v1/cart/items/{item_id}", headers=headers, json={"quantity": 4}
        )
        assert updated.status_code == 200, updated.text
        assert updated.json()["items"][0]["quantity"] == 4
        assert updated.json()["items"][0]["subtotal"] == updated.json()["items"][0]["unit_price"] * 4

        assert (
            client.put(
                f"/api/v1/cart/items/{item_id}", headers=headers, json={"quantity": 0}
            ).status_code
            == 422
        )

        removed = client.delete(f"/api/v1/cart/items/{item_id}", headers=headers)
        assert removed.status_code == 200
        assert removed.json()["items"] == []

        client.post(
            "/api/v1/cart/items", headers=headers, json={"dish_id": dish_id, "quantity": 1}
        )
        cleared = client.delete("/api/v1/cart", headers=headers)
        assert cleared.status_code == 200
        assert cleared.json()["items"] == []
        assert cleared.json()["subtotal"] == 0
    finally:
        _cleanup_user(user_id)


def test_cart_invalid_dish_and_quantity() -> None:
    token, user_id = _eval_token()
    try:
        headers = _auth(token)
        assert (
            client.post(
                "/api/v1/cart/items", headers=headers, json={"dish_id": "D9999", "quantity": 1}
            ).status_code
            == 404
        )
        dish_id = _dish_id(restaurant_id="R001", veg_type="veg")
        assert (
            client.post(
                "/api/v1/cart/items", headers=headers, json={"dish_id": dish_id, "quantity": 0}
            ).status_code
            == 422
        )
        assert (
            client.post(
                "/api/v1/cart/items", headers=headers, json={"dish_id": dish_id, "quantity": -1}
            ).status_code
            == 422
        )
    finally:
        _cleanup_user(user_id)


def test_cart_cross_user_access_denied() -> None:
    token_a, user_a = _eval_token()
    token_b, user_b = _eval_token()
    try:
        dish_id = _dish_id(restaurant_id="R001", veg_type="veg")
        added = client.post(
            "/api/v1/cart/items", headers=_auth(token_a), json={"dish_id": dish_id, "quantity": 1}
        )
        item_id = added.json()["items"][0]["id"]

        assert (
            client.put(
                f"/api/v1/cart/items/{item_id}",
                headers=_auth(token_b),
                json={"quantity": 2},
            ).status_code
            == 404
        )
        assert client.delete(f"/api/v1/cart/items/{item_id}", headers=_auth(token_b)).status_code == 404
        b_cart = client.get("/api/v1/cart", headers=_auth(token_b)).json()
        assert b_cart["items"] == []
    finally:
        _cleanup_user(user_a)
        _cleanup_user(user_b)


def test_cart_closed_restaurant_rejected() -> None:
    dish_id = _closed_restaurant_dish_id()
    token, user_id = _eval_token()
    try:
        response = client.post(
            "/api/v1/cart/items", headers=_auth(token), json={"dish_id": dish_id, "quantity": 1}
        )
        assert response.status_code == 409, response.text
    finally:
        _cleanup_user(user_id)


def test_cart_diet_and_allergen_conflicts() -> None:
    nonveg_dish = _dish_id(veg_type="nonveg")
    peanut_dish = _dish_with_allergen("peanut")

    token, user_id = _eval_token({"diet": "veg"})
    try:
        response = client.post(
            "/api/v1/cart/items",
            headers=_auth(token),
            json={"dish_id": nonveg_dish, "quantity": 1},
        )
        assert response.status_code == 400, response.text
    finally:
        _cleanup_user(user_id)

    token, user_id = _eval_token({"allergens": ["peanut"]})
    try:
        response = client.post(
            "/api/v1/cart/items",
            headers=_auth(token),
            json={"dish_id": peanut_dish, "quantity": 1},
        )
        assert response.status_code == 400, response.text
    finally:
        _cleanup_user(user_id)


def test_cart_allows_multiple_restaurants() -> None:
    token, user_id = _eval_token()
    try:
        headers = _auth(token)
        r001_dish = _dish_id(restaurant_id="R001", veg_type="veg")
        r002_dish = _dish_id(restaurant_id="R002", veg_type="veg")
        assert r001_dish != r002_dish
        client.post("/api/v1/cart/items", headers=headers, json={"dish_id": r001_dish, "quantity": 1})
        added = client.post(
            "/api/v1/cart/items", headers=headers, json={"dish_id": r002_dish, "quantity": 1}
        )
        assert added.status_code == 200, added.text
        cart = added.json()
        assert set(cart["restaurant_ids"]) == {"R001", "R002"}
        assert cart["subtotal"] > 0
    finally:
        _cleanup_user(user_id)


# ---------------- Orders ----------------


def test_order_empty_cart_rejected() -> None:
    token, user_id = _eval_token()
    try:
        response = client.post(
            "/api/v1/orders", headers=_auth(token), json={"delivery_address": "12 Test Street"}
        )
        assert response.status_code == 400, response.text
    finally:
        _cleanup_user(user_id)


def test_order_checkout_snapshot_and_cart_clear() -> None:
    token, user_id = _eval_token()
    try:
        headers = _auth(token)
        dish_id = _dish_id(restaurant_id="R001", veg_type="veg")
        client.post("/api/v1/cart/items", headers=headers, json={"dish_id": dish_id, "quantity": 2})

        with SessionLocal() as session:
            dish_price = session.get(Dish, dish_id).price

        response = client.post(
            "/api/v1/orders",
            headers=headers,
            json={"delivery_address": "12 Test Street, Bengaluru"},
        )
        assert response.status_code == 201, response.text
        order = response.json()
        assert order["status"] == "pending"
        assert order["total_amount"] == dish_price * 2
        assert order["delivery_address"] == "12 Test Street, Bengaluru"
        assert len(order["items"]) == 1
        item = order["items"][0]
        assert item["dish_id"] == dish_id
        assert item["unit_price"] == dish_price
        assert item["subtotal"] == dish_price * 2
        assert item["dish_name"]
        assert item["restaurant_id"] == "R001"

        cart_after = client.get("/api/v1/cart", headers=headers).json()
        assert cart_after["items"] == []
        assert cart_after["subtotal"] == 0

        duplicate = client.post(
            "/api/v1/orders", headers=headers, json={"delivery_address": "12 Test Street"}
        )
        assert duplicate.status_code == 400

        history = client.get("/api/v1/orders", headers=headers)
        assert history.status_code == 200, history.text
        assert history.json()["total"] == 1
        assert history.json()["items"][0]["id"] == order["id"]

        detail = client.get(f"/api/v1/orders/{order['id']}", headers=headers)
        assert detail.status_code == 200
        assert detail.json()["id"] == order["id"]
        assert detail.json()["total_amount"] == dish_price * 2
    finally:
        _cleanup_user(user_id)


def test_order_cross_user_denied() -> None:
    token_a, user_a = _eval_token()
    token_b, user_b = _eval_token()
    try:
        dish_id = _dish_id(restaurant_id="R001", veg_type="veg")
        client.post(
            "/api/v1/cart/items", headers=_auth(token_a), json={"dish_id": dish_id, "quantity": 1}
        )
        order = client.post(
            "/api/v1/orders", headers=_auth(token_a), json={"delivery_address": "A Street"}
        ).json()

        assert client.get(f"/api/v1/orders/{order['id']}", headers=_auth(token_b)).status_code == 404
        b_orders = client.get("/api/v1/orders", headers=_auth(token_b)).json()
        assert b_orders["total"] == 0
    finally:
        _cleanup_user(user_a)
        _cleanup_user(user_b)
