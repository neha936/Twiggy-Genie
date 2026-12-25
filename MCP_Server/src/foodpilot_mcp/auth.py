"""Bearer authentication for MCP tool calls."""

from __future__ import annotations

import uuid

import jwt
from mcp.server.fastmcp import Context
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.security import decode_access_token
from app.models.user import User
from app.services import auth_service


class AuthError(Exception):
    """Authentication failure with a safe public code."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def _request_headers(ctx: Context) -> dict[str, str]:
    request_context = getattr(ctx, "request_context", None)
    request = getattr(request_context, "request", None) if request_context else None
    headers = getattr(request, "headers", None) if request is not None else None
    if headers is None:
        return {}
    return {str(key).lower(): str(value) for key, value in headers.items()}


def authenticate(ctx: Context) -> User:
    """Validate the caller's Bearer JWT and return the active Backend user."""
    authorization = _request_headers(ctx).get("authorization")
    if not authorization:
        raise AuthError("UNAUTHENTICATED", "Missing bearer token")

    scheme, _, token = authorization.partition(" ")
    token = token.strip()
    if scheme.lower() != "bearer" or not token:
        raise AuthError("UNAUTHENTICATED", "Malformed bearer token")

    try:
        payload = decode_access_token(token)
    except jwt.PyJWTError as exc:
        raise AuthError("INVALID_TOKEN", "Invalid or expired token") from exc
    except RuntimeError as exc:
        raise AuthError("AUTH_UNAVAILABLE", "Authentication is not configured") from exc

    token_type = payload.get("token_type")
    if token_type is not None and token_type != "bearer":
        raise AuthError("INVALID_TOKEN", "Invalid token type")

    try:
        user_id = uuid.UUID(str(payload.get("sub")))
    except (TypeError, ValueError) as exc:
        raise AuthError("INVALID_TOKEN", "Invalid token subject") from exc

    if SessionLocal is None:
        raise AuthError("AUTH_UNAVAILABLE", "Authentication database is unavailable")

    db: Session = SessionLocal()
    try:
        user = auth_service.get_user_by_id(db, user_id)
    finally:
        db.close()

    if user is None:
        raise AuthError("USER_NOT_FOUND", "User not found")
    if not user.is_active:
        raise AuthError("USER_INACTIVE", "User account is inactive")
    return user
