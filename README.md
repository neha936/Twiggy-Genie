# FoodPilot AI

FoodPilot AI is an AI-powered food ordering platform built for the AccioJobHackathon. It combines a React/Vite frontend, a modular FastAPI backend, PostgreSQL persistence in the `foodpilot` schema, a separate MCP server, dataset-driven restaurant/menu data, AI agent orchestration, guardrails, and automated evaluations.

## Planned features

- User authentication and profiles
- Restaurant and menu browsing
- Cart and order management
- AI-assisted food ordering through Gemini
- Guardrailed agent behavior
- Dataset seeding from the original Twiggy Genie assessment data
- Order lifecycle simulation
- MCP tools for external AI assistants (eight Streamable HTTP tools)
- Automated evaluation scripts and reports

## Technology stack

- Backend: Python 3.12, FastAPI, Uvicorn, SQLAlchemy 2.0, Psycopg 3, Alembic, Pydantic v2, Pydantic Settings
- Database: PostgreSQL, configured for Supabase Session Pooler and compatible with other PostgreSQL providers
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
│   │   ├── core/             # Settings and database configuration
│   │   ├── models/           # SQLAlchemy models for the foodpilot schema
│   │   ├── schemas/          # Pydantic request/response schemas
│   │   ├── services/         # Business services
│   │   ├── agent/            # AI agent orchestration
│   │   ├── guardrails/       # AI safety controls
│   │   ├── seed/             # Dataset import and verification scripts
│   │   └── simulator/        # Order lifecycle simulation
│   ├── alembic/              # Database migrations
│   ├── tests/                # Pytest test suite
│   ├── requirements.txt
│   ├── .env.example
│   └── README.md
├── Frontend/                 # React + Vite application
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

## MCP server setup

From `MCP_Server/`:

```powershell
py -3.12 -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
.\venv\Scripts\python.exe run_server.py
```

The MCP server uses Streamable HTTP at `http://127.0.0.1:8001/mcp` by default and requires the same `DATABASE_URL`/`JWT_SECRET` configuration as the backend. It exposes exactly eight tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, and `cancel_order`. `place_order` requires the single-use `confirmation_id` returned by `preview_order` after explicit user approval. See `MCP_Server/README.md` for schemas, auth, confirmation lifecycle, guardrails, errors, and tests.

## Evals

From the repo root:

```powershell
.\Backend\venv\Scripts\python.exe -m pytest Evals\tests -q
.\Backend\venv\Scripts\python.exe -c "from Evals.runners import run_dataset, run_scenarios; run_dataset(); run_scenarios()"
```

`Evals/` provides deterministic dataset/scenario evaluation by default, metrics, JSON/CSV/Markdown reports under `Evals/reports/`, and regression comparison. It does not modify `dataset/` or place real orders. Live Gemini evals are explicit opt-in only via `Evals/run_evals.py --suite llm` against a running backend. See `Evals/README.md`.

## Agent chat

The backend exposes `POST /api/v1/agent/chat` and `GET /api/v1/agent/health`. The React frontend includes a FoodPilot AI chat UI with login/register, conversation management, tool status, order preview display, and explicit order confirmation. Gemini keys stay server-side only.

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

For Supabase, use the **Session Pooler** connection string from the dashboard's Connect dialog and change only the scheme to `postgresql+psycopg://`. The backend automatically enforces `sslmode=require` for Supabase hosts. Never commit `.env` or real credentials.

`GET /health/db` performs a real `SELECT 1` connection check and returns HTTP 503 when PostgreSQL is unavailable.

## Database schema

All application tables live in the PostgreSQL `foodpilot` schema:

- `users`, `user_profiles`
- `restaurants`, `dishes`
- `carts`, `cart_items`
- `orders`, `order_items`, `order_confirmations`

Dataset restaurant and dish IDs (`R001`…`R120`, `D0001`…`D3000`) are preserved as primary keys. User/cart/order records use UUID primary keys.

## Environment variables

See `Backend/.env.example` and `MCP_Server/.env.example`:

```text
APP_NAME=FoodPilot AI API
APP_ENV=development
DEBUG=true
DATABASE_URL=
JWT_SECRET=
JWT_ALGORITHM=HS256
JWT_EXPIRE_MINUTES=60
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
- Auth: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- Profile: `GET /api/v1/profile`, `PUT /api/v1/profile`
- Eval token: `POST /api/eval/token`
- Restaurants: `GET /api/v1/restaurants`, `GET /api/v1/restaurants/{id}`, `GET /api/v1/restaurants/{id}/dishes`, `GET /api/v1/restaurants/{id}/eta`
- Dishes: `GET /api/v1/dishes`, `GET /api/v1/dishes/{id}`
- Cart: `GET /api/v1/cart`, `GET /api/v1/cart/eta`, `POST /api/v1/cart/items`, `PUT/DELETE /api/v1/cart/items/{id}`, `DELETE /api/v1/cart`
- Orders: `POST /api/v1/orders`, `GET /api/v1/orders`, `GET /api/v1/orders/{id}`
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- OpenAPI JSON: `http://localhost:8000/openapi.json`

## Database migrations

Alembic is configured in `Backend/` and targets only the `foodpilot` schema. The Alembic version table is `foodpilot.alembic_version`.

```powershell
cd Backend
.\venv\Scripts\python.exe -m alembic upgrade head
```

To generate a future migration after model changes:

```powershell
.\venv\Scripts\python.exe -m alembic revision --autogenerate -m "description"
```

Autogenerate is limited to the `foodpilot` schema, so unrelated Supabase schemas are not compared or modified.

## Dataset import and verification

The dataset in `dataset/` is read-only. Import it with:

```powershell
cd Backend
.\venv\Scripts\python.exe -m app.seed.import_dataset
```

Verify counts and relationships with:

```powershell
.\venv\Scripts\python.exe -m app.seed.verify_import
```

Expected verified counts: 120 restaurants and 3,000 dishes.

## Run tests

From `Backend/`:

```powershell
pytest
```

Tests cover health endpoints, model metadata/relationships, dataset import validation, password hashing/JWT handling, auth/profile/eval API flows, schema normalization, commerce flows for restaurants, dishes, ETA, cart, and orders, and guardrails for diet/allergen/budget/injection checks. API tests use the configured `DATABASE_URL` and clean up the temporary users they create.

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
