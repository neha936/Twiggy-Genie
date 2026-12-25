from __future__ import annotations

import uuid
from types import SimpleNamespace

import jwt
import pytest

from foodpilot_mcp import auth


def _ctx(token: str | None = "token", scheme: str = "Bearer"):
    headers = {} if token is None else {"authorization": f"{scheme} {token}"}
    return SimpleNamespace(
        request_context=SimpleNamespace(request=SimpleNamespace(headers=headers))
    )


def _patch_user(monkeypatch, user):
    monkeypatch.setattr(auth, "SessionLocal", lambda: SimpleNamespace(close=lambda: None))
    monkeypatch.setattr(auth.auth_service, "get_user_by_id", lambda db, user_id: user)


def test_missing_token_rejected(monkeypatch):
    with pytest.raises(auth.AuthError) as exc:
        auth.authenticate(_ctx(token=None))
    assert exc.value.code == "UNAUTHENTICATED"


def test_malformed_token_rejected(monkeypatch):
    with pytest.raises(auth.AuthError) as exc:
        auth.authenticate(_ctx(scheme="Token"))
    assert exc.value.code == "UNAUTHENTICATED"


def test_invalid_signature_rejected(monkeypatch):
    monkeypatch.setattr(
        auth,
        "decode_access_token",
        lambda token: (_ for _ in ()).throw(jwt.PyJWTError("bad signature")),
    )
    with pytest.raises(auth.AuthError) as exc:
        auth.authenticate(_ctx())
    assert exc.value.code == "INVALID_TOKEN"


def test_expired_token_rejected(monkeypatch):
    monkeypatch.setattr(
        auth,
        "decode_access_token",
        lambda token: (_ for _ in ()).throw(jwt.ExpiredSignatureError("expired")),
    )
    with pytest.raises(auth.AuthError) as exc:
        auth.authenticate(_ctx())
    assert exc.value.code == "INVALID_TOKEN"


def test_wrong_token_type_rejected(monkeypatch):
    user_id = uuid.uuid4()
    monkeypatch.setattr(
        auth,
        "decode_access_token",
        lambda token: {"sub": str(user_id), "token_type": "refresh"},
    )
    with pytest.raises(auth.AuthError) as exc:
        auth.authenticate(_ctx())
    assert exc.value.code == "INVALID_TOKEN"


def test_inactive_user_rejected(monkeypatch):
    user_id = uuid.uuid4()
    monkeypatch.setattr(
        auth,
        "decode_access_token",
        lambda token: {"sub": str(user_id), "token_type": "bearer"},
    )
    _patch_user(monkeypatch, SimpleNamespace(id=user_id, is_active=False, profile=None))
    with pytest.raises(auth.AuthError) as exc:
        auth.authenticate(_ctx())
    assert exc.value.code == "USER_INACTIVE"


def test_valid_token_returns_user(monkeypatch):
    user_id = uuid.uuid4()
    user = SimpleNamespace(id=user_id, is_active=True, profile=None)
    monkeypatch.setattr(
        auth,
        "decode_access_token",
        lambda token: {"sub": str(user_id), "token_type": "bearer"},
    )
    _patch_user(monkeypatch, user)
    assert auth.authenticate(_ctx()) is user
