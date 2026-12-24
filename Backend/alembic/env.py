"""Alembic environment configuration."""

import sys
from logging.config import fileConfig
from pathlib import Path

from alembic import context
from sqlalchemy import engine_from_config, pool

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import get_settings
from app.core.database import Base, _ensure_supabase_ssl
import app.models  # noqa: F401 - register model metadata

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

settings = get_settings()
database_url = settings.database_url

if not database_url:
    raise RuntimeError("DATABASE_URL must be configured before running Alembic")

engine_url = _ensure_supabase_ssl(database_url)
database_url_string = engine_url.render_as_string(hide_password=False)
config.set_main_option("sqlalchemy.url", database_url_string)
target_metadata = Base.metadata


def include_object(object, name, type_, reflected, compare_to):
    """Limit autogenerate comparisons to the foodpilot schema."""
    schema = getattr(object, "schema", None)
    if schema is None:
        schema = getattr(getattr(object, "table", None), "schema", None)
    if schema is None and type_ == "schema":
        schema = name
    return schema in (None, "foodpilot")


def run_migrations_offline() -> None:
    """Run migrations without creating an Engine."""
    context.configure(
        url=database_url_string,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
        include_schemas=True,
        include_object=include_object,
        version_table_schema="foodpilot",
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations using a database connection."""
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
            include_schemas=True,
            include_object=include_object,
            version_table_schema="foodpilot",
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
