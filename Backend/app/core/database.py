"""SQLAlchemy database configuration."""

from collections.abc import Iterator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.engine.url import URL, make_url
from sqlalchemy.exc import ArgumentError, SQLAlchemyError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


class DatabaseUnavailableError(RuntimeError):
    """Raised when the configured database cannot be used."""


class Base(DeclarativeBase):
    """Declarative base for future application models."""


def _ensure_supabase_ssl(database_url: str) -> URL:
    """Require SSL for Supabase PostgreSQL connections."""
    parsed_url = make_url(database_url)
    host = (parsed_url.host or "").lower()
    is_supabase = host == "supabase.com" or host.endswith(".supabase.com")

    if is_supabase and "sslmode" not in parsed_url.query:
        return parsed_url.set(query={**parsed_url.query, "sslmode": "require"})
    return parsed_url


settings = get_settings()
engine: Engine | None = None
SessionLocal: sessionmaker[Session] | None = None

if settings.database_url:
    try:
        database_url = _ensure_supabase_ssl(settings.database_url)
        engine = create_engine(
            database_url,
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


def verify_connection() -> bool:
    """Verify connectivity by executing SELECT 1."""
    if engine is None:
        raise DatabaseUnavailableError("DATABASE_URL is not configured")

    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise DatabaseUnavailableError("Database connection failed") from exc

    return True
