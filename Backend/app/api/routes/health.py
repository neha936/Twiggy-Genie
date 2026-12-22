"""Health check routes."""

from fastapi import APIRouter

from app.core.database import verify_connection

router = APIRouter(tags=["health"])


@router.get("/health")
def health_check() -> dict[str, str]:
    """Return basic service health."""
    return {"status": "healthy", "service": "FoodPilot AI API"}


@router.get("/health/db")
def database_health_check() -> dict[str, str]:
    """Verify the configured PostgreSQL connection."""
    verify_connection()
    return {"status": "healthy", "database": "connected"}
