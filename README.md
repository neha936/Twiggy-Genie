<<<<<<< HEAD
# FoodPilot AI

FoodPilot AI is an AI-powered food ordering platform built for the AccioJobHackathon. It will combine a React/Vite frontend, a modular FastAPI backend, PostgreSQL persistence, a separate MCP server, dataset-driven restaurant/menu data, AI agent orchestration, guardrails, and automated evaluations.

## Planned features

- User authentication and profiles
- Restaurant and menu browsing
- Cart and order management
- AI-assisted food ordering through Gemini
- Guardrailed agent behavior
- Dataset seeding from the original Twiggy Genie assessment data
- Order lifecycle simulation
- MCP tools for external AI assistants
- Automated evaluation scripts and reports

## Technology stack

- Backend: Python 3.12, FastAPI, Uvicorn, SQLAlchemy 2.0, Psycopg 3, Alembic, Pydantic v2, Pydantic Settings
- Database: PostgreSQL, compatible with local PostgreSQL and managed providers such as Supabase or Neon
- Frontend: React, Vite, JavaScript, JSX
- MCP: Separate Python MCP server application
- Evaluation: Python scripts under `Evals/`
- Development: Git, GitHub, VS Code

## Project structure

```text
FoodPilot AI/
├── Backend/
│   ├── app/
│   │   ├── api/routes/       # FastAPI routers
│   │   ├── core/             # Settings, database, security foundation
│   │   ├── models/           # Future SQLAlchemy models
│   │   ├── schemas/          # Future Pydantic schemas
│   │   ├── services/         # Future business services
│   │   ├── agent/            # Future AI agent orchestration
│   │   ├── guardrails/       # Future AI safety controls
│   │   ├── seed/             # Future dataset seeding
│   │   └── simulator/        # Future order lifecycle simulation
│   ├── alembic/              # Database migrations
│   ├── tests/                # Pytest test suite
│   ├── requirements.txt
│   ├── .env.example
│   └── README.md
├── Frontend/                 # Existing React + Vite application
├── MCP_Server/               # Separate MCP server application
├── Evals/                    # Automated evaluation scripts and reports
├── dataset/                  # Original Twiggy Genie dataset — read-only
├── README.md
└── ARCHITECTURE.md
```

## Backend setup

Open PowerShell in `Backend/` and run:

```powershell
py -3.12 -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

Verify the environment:

```powershell
python --version
pip --version
```

The Python interpreter should be inside `Backend\venv`.

## Frontend setup

The existing frontend uses npm. From `Frontend/`:

```powershell
npm install
npm run dev
```

The Vite development server is expected at `http://localhost:5173`.

## PostgreSQL configuration

1. Create a PostgreSQL database locally or through Supabase/Neon.
2. Copy `Backend/.env.example` to `Backend/.env`.
3. Set `DATABASE_URL` using this format:

```text
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/DATABASE
```

For managed providers, include the provider's required SSL/query parameters in the URL when applicable. Never commit `.env` or real credentials.

`GET /health/db` performs a real `SELECT 1` connection check and returns HTTP 503 when PostgreSQL is unavailable.

## Environment variables

See `Backend/.env.example`:

```text
APP_NAME=FoodPilot AI API
APP_ENV=development
DEBUG=true
DATABASE_URL=
JWT_SECRET=
JWT_ALGORITHM=HS256
FRONTEND_URL=http://localhost:5173
```

## Run the backend

From `Backend/` with the virtual environment activated:

```powershell
uvicorn app.main:app --reload
```

API URLs:

- API root: `http://localhost:8000/`
- Health check: `http://localhost:8000/health`
- Database health check: `http://localhost:8000/health/db`
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- OpenAPI JSON: `http://localhost:8000/openapi.json`

## Database migrations

Alembic is configured in `Backend/`. After `DATABASE_URL` is configured and models are added in a later phase, use:

```powershell
alembic revision --autogenerate -m "description"
alembic upgrade head
```

No business tables are created during Phase 1.

## Run tests

From `Backend/`:

```powershell
pytest
```

Tests use mocks for database behavior and do not require production credentials.

## Dataset policy

The files in `dataset/` are the original assessment dataset and are read-only. Do not modify, reformat, regenerate, delete, or overwrite JSON, CSV, or README files. Preserve the original restaurant and dish IDs.

## GitHub setup

The local Git repository is rooted at the project folder. Do not create nested repositories inside `Backend/` or `Frontend/`.

After approval to publish, create a public repository named `foodpilot-ai` or another suitable lowercase equivalent, then connect it:

```powershell
git remote add origin https://github.com/YOUR_USERNAME/foodpilot-ai.git
git branch -M main
git push -u origin main
```

If GitHub CLI is installed and approved, the equivalent is:

```powershell
gh repo create foodpilot-ai --public --source=. --remote=origin --push
```
=======
# Twiggy-Genie
>>>>>>> 8d693a10e85156149666e169b393861a71533259
