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

Edit `.env` and set `DATABASE_URL`, `JWT_SECRET`, and other values as needed. Never commit `.env`. `JWT_EXPIRE_MINUTES` controls access-token lifetime (default `60`).

For Supabase, use the Session Pooler URI from the dashboard and change the scheme to `postgresql+psycopg://`. The app enforces `sslmode=require` for Supabase hosts.

## Run

```powershell
uvicorn app.main:app --reload
```

Endpoints:

- `GET /`
- `GET /health`
- `GET /health/db`
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`
- `GET /api/v1/profile`
- `PUT /api/v1/profile`
- `POST /api/eval/token`
- `GET /api/v1/restaurants`
- `GET /api/v1/restaurants/{restaurant_id}`
- `GET /api/v1/restaurants/{restaurant_id}/dishes`
- `GET /api/v1/restaurants/{restaurant_id}/eta`
- `GET /api/v1/dishes`
- `GET /api/v1/dishes/{dish_id}`
- `GET /api/v1/cart`
- `GET /api/v1/cart/eta`
- `POST /api/v1/cart/items`
- `PUT /api/v1/cart/items/{item_id}`
- `DELETE /api/v1/cart/items/{item_id}`
- `DELETE /api/v1/cart`
- `POST /api/v1/orders`
- `GET /api/v1/orders`
- `GET /api/v1/orders/{order_id}`
- `GET /docs`

## Database schema

SQLAlchemy models live in `app/models/` and all tables use the PostgreSQL `foodpilot` schema:

- `users` → `user_profiles` (one-to-one)
- `users` → `carts` (many carts allowed; one active cart enforced by partial unique index)
- `carts` → `cart_items` → `dishes`
- `restaurants` → `dishes`
- `users` → `orders` → `order_items` → `dishes`

Dataset restaurant/dish IDs are preserved (`R001`…`R120`, `D0001`…`D3000`). User/cart/order IDs are UUIDs.

## Migrations

Alembic targets only `foodpilot` and stores its version in `foodpilot.alembic_version`.

```powershell
.\venv\Scripts\python.exe -m alembic upgrade head
.\venv\Scripts\python.exe -m alembic revision --autogenerate -m "description"
```

Autogenerate is filtered to the `foodpilot` schema so unrelated Supabase schemas are not touched.

## Dataset import

The dataset is read-only under `../dataset/`.

```powershell
.\venv\Scripts\python.exe -m app.seed.import_dataset
.\venv\Scripts\python.exe -m app.seed.verify_import
```

The importer is idempotent (`INSERT ... ON CONFLICT DO NOTHING`), validates records, preserves IDs, and imports restaurants before dishes.

## Test

```powershell
pytest
```

Tests cover health endpoints, model metadata/relationships/constraints, dataset import validation, password hashing/JWT handling, auth/profile/eval API flows, schema normalization, and commerce flows for restaurants, dishes, ETA, cart, and orders.
