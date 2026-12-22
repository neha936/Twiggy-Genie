"""Backend health and startup tests."""

from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from app.core import database
from app.core.database import get_db
from app.main import app

client = TestClient(app)


def test_application_startup() -> None:
    """Verify the FastAPI application initializes with expected metadata."""
    assert app.title == "FoodPilot AI API"
    assert app.version == "0.1.0"


def test_root_endpoint() -> None:
    """Verify the root endpoint returns the welcome response."""
    response = client.get("/")

    assert response.status_code == 200
    assert response.json() == {"message": "Welcome to FoodPilot AI", "status": "running"}


def test_health_endpoint() -> None:
    """Verify the health endpoint returns service status."""
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "healthy", "service": "FoodPilot AI API"}


def test_health_db_without_configuration(monkeypatch) -> None:
    """Verify the database health endpoint fails safely without DATABASE_URL."""
    monkeypatch.setattr(database, "SessionLocal", None)

    response = client.get("/health/db")

    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable"}


def test_health_db_with_mocked_session() -> None:
    """Verify the database health endpoint accepts a working session."""
    db = MagicMock()
    db.execute.return_value.scalar.return_value = 1

    def override_get_db():
        yield db

    app.dependency_overrides[get_db] = override_get_db
    try:
        response = client.get("/health/db")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json() == {"status": "healthy", "database": "connected"}
    db.execute.assert_called_once()
