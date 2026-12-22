"""SQLAlchemy database configuration."""

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.exc import ArgumentError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class DatabaseUnavailableError(RuntimeError):
    """Raised when the configured database cannot be used."""


class Base(DeclarativeBase):
    """Declarative base for future application models."""


settings = get_settings()
engine: Engine | None = None
SessionLocal: sessionmaker[Session] | None = None

if settings.database_url:
    try:
        engine = create_engine(
            settings.database_url,
            pool_pre_ping=True,
            pool_size=5,
            max_overflow=10,
            pool_timeout=10,
        )
    except ArgumentError as exc:
        raise RuntimeError("DATABASE_URL is not a valid SQLAlchemy database URL") from exc
    SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def get_db() -> Iterator[Session]:
    """Yield a database session for request handlers."""
    if SessionLocal is None:
        raise DatabaseUnavailableError("DATABASE_URL is not configured")

    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
