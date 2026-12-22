# Backend

FastAPI backend for FoodPilot AI.

## Requirements

- Python 3.12
- PostgreSQL for the real database connection check
- Dependencies from `requirements.txt`

## Setup

From this directory in PowerShell:

```powershell
py -3.12 -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `.env` and set `DATABASE_URL`, `JWT_SECRET`, and other values as needed. Never commit `.env`.

## Run

```powershell
uvicorn app.main:app --reload
```

Endpoints:

- `GET /`
- `GET /health`
- `GET /health/db`
- `GET /docs`

## Test

```powershell
pytest
```

## Migrations

```powershell
alembic revision --autogenerate -m "description"
alembic upgrade head
```

Business migrations will be added in later phases.
