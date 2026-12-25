"""Application configuration."""

from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "FoodPilot AI API"
    app_env: str = "development"
    debug: bool = True
    database_url: str | None = None
    jwt_secret: str | None = None
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60
    frontend_url: str = "http://localhost:5173"
    eta_avg_speed_kmh: float = 25.0
    eta_handling_buffer_minutes: int = 10
    eta_fallback_travel_minutes: int = 20
    order_confirmation_ttl_seconds: int = 300

    @field_validator("database_url", "jwt_secret", mode="before")
    @classmethod
    def empty_values_become_none(cls, value: object) -> object:
        if value == "":
            return None
        return value

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.frontend_url.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
