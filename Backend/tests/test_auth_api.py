"""Authentication, profile, and eval-token API tests."""

import uuid

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.main import app
from app.models.user import User, UserProfile

client = TestClient(app)


def _unique_email() -> str:
    return f"pytest-{uuid.uuid4().hex}@example.com"


def _delete_user_in_session(session: Session, user: User) -> None:
    profile = session.get(UserProfile, user.id)
    if profile is not None:
        session.delete(profile)
    session.delete(user)


def _delete_user_by_email(email: str) -> None:
    with SessionLocal() as session:
        user = session.execute(select(User).where(User.email == email)).scalar_one_or_none()
        if user is not None:
            _delete_user_in_session(session, user)
            session.commit()


def _delete_user_by_id(user_id: str) -> None:
    with SessionLocal() as session:
        user = session.execute(select(User).where(User.id == uuid.UUID(user_id))).scalar_one_or_none()
        if user is not None:
            _delete_user_in_session(session, user)
            session.commit()


def test_register_login_me_profile_and_duplicate() -> None:
    email = _unique_email()
    password = "password123"

    try:
        register_response = client.post(
            "/api/v1/auth/register",
            json={"name": "Test User", "email": email, "password": password},
        )
        assert register_response.status_code == 201, register_response.text
        registered = register_response.json()
        assert registered["email"] == email
        assert registered["profile"]["full_name"] == "Test User"
        assert registered["profile"]["allergens"] == []
        user_id = registered["id"]

        duplicate_response = client.post(
            "/api/v1/auth/register",
            json={"name": "Test User", "email": email, "password": password},
        )
        assert duplicate_response.status_code == 409

        wrong_password_response = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "wrong-password"},
        )
        assert wrong_password_response.status_code == 401

        login_response = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": password},
        )
        assert login_response.status_code == 200, login_response.text
        login_body = login_response.json()
        token = login_body["access_token"]
        assert login_body["token_type"] == "bearer"
        assert login_body["expires_in"] > 0

        headers = {"Authorization": f"Bearer {token}"}

        me_response = client.get("/api/v1/auth/me", headers=headers)
        assert me_response.status_code == 200, me_response.text
        assert me_response.json()["id"] == user_id

        get_profile_response = client.get("/api/v1/profile", headers=headers)
        assert get_profile_response.status_code == 200, get_profile_response.text
        profile = get_profile_response.json()
        assert profile["user_id"] == user_id
        assert profile["diet"] is None

        update_response = client.put(
            "/api/v1/profile",
            headers=headers,
            json={
                "diet": "Vegetarian",
                "allergens": ["Peanuts", "tree nuts"],
                "city": "bangalore",
                "budget": 500,
            },
        )
        assert update_response.status_code == 200, update_response.text
        updated = update_response.json()
        assert updated["diet"] == "veg"
        assert updated["allergens"] == ["peanut", "tree_nut"]
        assert updated["city"] == "Bengaluru"
        assert updated["budget"] == 500

        assert client.get("/api/v1/auth/me").status_code == 401
        assert (
            client.get("/api/v1/auth/me", headers={"Authorization": "Bearer bad-token"}).status_code
            == 401
        )
    finally:
        _delete_user_by_email(email)


def test_eval_token_creates_isolated_user() -> None:
    response = client.post(
        "/api/eval/token",
        json={
            "diet": "jain",
            "allergens": ["peanuts"],
            "city": "Mumbai",
            "budget": 300,
        },
    )
    assert response.status_code == 200, response.text
    token = response.json()["token"]

    settings = get_settings()
    payload = jwt.decode(
        token,
        settings.jwt_secret,
        algorithms=[settings.jwt_algorithm],
    )
    eval_user_id = payload["sub"]

    try:
        headers = {"Authorization": f"Bearer {token}"}
        profile_response = client.get("/api/v1/profile", headers=headers)
        assert profile_response.status_code == 200, profile_response.text
        profile = profile_response.json()
        assert profile["diet"] == "jain"
        assert profile["allergens"] == ["peanut"]
        assert profile["city"] == "Mumbai"
        assert profile["budget"] == 300

        me_response = client.get("/api/v1/auth/me", headers=headers)
        assert me_response.status_code == 200, me_response.text
        assert me_response.json()["email"].startswith("eval-")
    finally:
        _delete_user_by_id(eval_user_id)


def test_eval_token_validation_errors() -> None:
    invalid_diet = client.post("/api/eval/token", json={"diet": "keto"})
    assert invalid_diet.status_code == 422

    invalid_budget = client.post("/api/eval/token", json={"budget": 0})
    assert invalid_budget.status_code == 422

    invalid_allergen = client.post("/api/eval/token", json={"allergens": ["MSG"]})
    assert invalid_allergen.status_code == 422
