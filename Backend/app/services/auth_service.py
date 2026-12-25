"""Authentication and profile service layer."""

from __future__ import annotations

import secrets
import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User, UserProfile
from app.schemas.auth import EvalTokenIn, LoginIn, ProfileUpdate, RegisterIn


class AuthError(Exception):
    """Base authentication service error."""


class EmailAlreadyRegisteredError(AuthError):
    pass


class InvalidCredentialsError(AuthError):
    pass


class UserInactiveError(AuthError):
    pass


class UserNotFoundError(AuthError):
    pass


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def get_user_by_id(session: Session, user_id: uuid.UUID) -> User | None:
    stmt = select(User).options(selectinload(User.profile)).where(User.id == user_id)
    return session.execute(stmt).scalar_one_or_none()


def get_user_by_email(session: Session, email: str) -> User | None:
    stmt = select(User).options(selectinload(User.profile)).where(
        User.email == _normalize_email(email)
    )
    return session.execute(stmt).scalar_one_or_none()


def ensure_profile(session: Session, user: User) -> UserProfile:
    if user.profile is not None:
        return user.profile
    profile = UserProfile(user_id=user.id)
    session.add(profile)
    session.commit()
    session.refresh(profile)
    return profile


def register_user(session: Session, data: RegisterIn) -> User:
    email = _normalize_email(str(data.email))
    existing = get_user_by_email(session, email)
    if existing is not None:
        raise EmailAlreadyRegisteredError("Email is already registered")

    user = User(
        email=email,
        hashed_password=hash_password(data.password),
        is_active=True,
    )
    session.add(user)
    session.flush()
    session.add(
        UserProfile(user_id=user.id, full_name=data.name, allergens=[])
    )
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise EmailAlreadyRegisteredError("Email is already registered") from exc

    session.refresh(user)
    return user


def authenticate_user(session: Session, data: LoginIn) -> User:
    user = get_user_by_email(session, str(data.email))
    if user is None or not verify_password(data.password, user.hashed_password):
        raise InvalidCredentialsError("Invalid email or password")
    if not user.is_active:
        raise UserInactiveError("User account is inactive")
    return user


def update_profile(session: Session, user: User, data: ProfileUpdate) -> UserProfile:
    profile = ensure_profile(session, user)
    updates = data.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(profile, field, value)
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise ValueError("Profile update violates a database constraint") from exc
    session.refresh(profile)
    return profile


def create_eval_user(session: Session, data: EvalTokenIn) -> tuple[User, str]:
    """Create a fresh isolated evaluation user and return it with a JWT."""
    email = f"eval-{uuid.uuid4().hex}@foodpilot.local"
    user = User(
        email=email,
        hashed_password=hash_password(secrets.token_urlsafe(32)),
        is_active=True,
    )
    session.add(user)
    session.flush()
    session.add(
        UserProfile(
            user_id=user.id,
            full_name="Evaluation User",
            diet=data.diet,
            allergens=data.allergens or [],
            city=data.city or "Bengaluru",
            budget=data.budget,
        )
    )
    session.commit()
    session.refresh(user)
    token = create_access_token(user.id)
    return user, token
