"""Backend health and startup tests."""

from fastapi.testclient import TestClient

from app.api.routes import health as health_routes
from app.core import database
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
    """Verify the database health endpoint fails safely without an engine."""
    monkeypatch.setattr(database, "engine", None)

    response = client.get("/health/db")

    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable"}


def test_health_db_with_mocked_connection(monkeypatch) -> None:
    """Verify the database health endpoint accepts a working connection."""
    monkeypatch.setattr(health_routes, "verify_connection", lambda: True)

    response = client.get("/health/db")

    assert response.status_code == 200
    assert response.json() == {"status": "healthy", "database": "connected"}
