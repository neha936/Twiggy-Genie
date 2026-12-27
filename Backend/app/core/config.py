"""Application configuration."""

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=str(_ENV_FILE),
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
    mcp_server_url: str | None = None
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-2.5-flash"
    gemini_api_base: str = "https://generativelanguage.googleapis.com/v1beta"
    gemini_timeout_seconds: float = 30.0
    sarvam_api_key: str | None = None
    sarvam_model: str = "sarvam-105b"
    sarvam_api_base: str = "https://api.sarvam.ai/v2"
    sarvam_timeout_seconds: float = 30.0
    agent_max_tool_iterations: int = 8
    agent_max_history_messages: int = 40
    agent_high_value_threshold: int = 2000
    agent_conversation_ttl_seconds: int = 86400
    agent_provider_retries: int = 2
    agent_provider_backoff_seconds: float = 0.5

    @field_validator("database_url", "jwt_secret", "gemini_api_key", "sarvam_api_key", "mcp_server_url", mode="before")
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
