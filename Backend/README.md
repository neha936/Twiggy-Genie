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

## Commerce API examples

Evaluation token:

```powershell
Invoke-RestMethod -Method Post http://localhost:8000/api/eval/token -ContentType 'application/json' -Body '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Restaurant discovery (public):

```powershell
Invoke-RestMethod 'http://localhost:8000/api/v1/restaurants?q=chaat&city=Bengaluru&limit=5'
Invoke-RestMethod 'http://localhost:8000/api/v1/restaurants/R001'
```

Authenticated dish/menu/cart/order flow:

```powershell
$token = (Invoke-RestMethod -Method Post http://localhost:8000/api/v1/auth/login -ContentType 'application/json' -Body '{"email":"user@example.com","password":"password123"}').access_token
$headers = @{ Authorization = "Bearer $token" }

Invoke-RestMethod 'http://localhost:8000/api/v1/dishes?veg_type=veg&limit=5' -Headers $headers
Invoke-RestMethod 'http://localhost:8000/api/v1/restaurants/R001/dishes?limit=5' -Headers $headers
Invoke-RestMethod 'http://localhost:8000/api/v1/restaurants/R001/eta?customer_lat=13.0&customer_lng=77.6' -Headers $headers
Invoke-RestMethod 'http://localhost:8000/api/v1/cart' -Headers $headers
Invoke-RestMethod -Method Post 'http://localhost:8000/api/v1/cart/items' -Headers $headers -ContentType 'application/json' -Body '{"dish_id":"D0001","quantity":2}'
Invoke-RestMethod 'http://localhost:8000/api/v1/cart/eta' -Headers $headers
Invoke-RestMethod -Method Post 'http://localhost:8000/api/v1/orders' -Headers $headers -ContentType 'application/json' -Body '{"delivery_address":"12 Test Street, Bengaluru"}'
Invoke-RestMethod 'http://localhost:8000/api/v1/orders' -Headers $headers
```

Cart add response shape:

```json
{
  "id": "cart-uuid",
  "status": "active",
  "items": [{"dish_id":"D0001","dish_name":"Mysore Masala Dosa","restaurant_id":"R001","quantity":2,"unit_price":343,"subtotal":686}],
  "item_count": 2,
  "subtotal": 686,
  "delivery_fee": 0,
  "grand_total": 686,
  "restaurant_ids": ["R001"]
}
```

Order response shape:

```json
{
  "id": "order-uuid",
  "status": "pending",
  "delivery_address": "12 Test Street, Bengaluru",
  "total_amount": 686,
  "items": [{"dish_id":"D0001","dish_name":"Mysore Masala Dosa","restaurant_id":"R001","quantity":2,"unit_price":343,"subtotal":686}],
  "created_at": "2026-12-25T00:00:00Z",
  "updated_at": "2026-12-25T00:00:00Z"
}
```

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

## Guardrails

`app/guardrails/` provides reusable safety rules for future agent/MCP use:

- Diet checks: `veg`, `jain` (veg + `jain_friendly`), `eggetarian`, `nonveg`.
- Allergen checks against declared dish allergens only (no ingredient-completeness claims).
- Budget checks: cart responses include `budget`/`budget_exceeded`; checkout rejects totals above the profile budget.
- Injection screening: `detect_prompt_injection`/`screen_untrusted_text` flag prompt-injection patterns in untrusted text such as dataset descriptions; external text is always treated as data, never instructions.

## Agent

`app/agent/` implements the Gemini-powered assistant:

- `provider.py`: HTTPX Gemini `generateContent` client with function calling, typed provider errors, bounded retries for idempotent generate calls, timeout/model config, and safe health checks.
- `prompts.py` / `schemas.py` / `exceptions.py`: system instructions, API schemas, and typed errors.
- `tool_registry.py`: the same eight tools as MCP (`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`) mapped to existing Backend services/guardrails.
- `conversation.py`: in-memory per-user conversation store with ownership checks and history limits.
- `orchestrator.py`: bounded model/tool loop, argument validation, tool summaries, and order-confirmation gating.

Endpoints:

- `POST /api/v1/agent/chat` — Bearer auth; body `{ "message": "...", "conversation_id": null }`; returns `conversation_id`, concise `message`, safe `tool_calls`, `requires_confirmation`, `confirmation_id`, and `confirmation`.
- `GET /api/v1/agent/health` — provider status/model without secrets.

Order safety: `preview_order` creates the existing single-use confirmation; `place_order` executes only after deterministic explicit user approval of the pending preview. High-value previews require the total in the approval text. The model cannot approve orders or invent confirmation IDs.

Configure `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_API_BASE`, `GEMINI_TIMEOUT_SECONDS`, and optional `AGENT_*` tuning in `Backend/.env`. Never commit real keys.

## Test

```powershell
pytest
```

Tests cover health endpoints, model metadata/relationships/constraints, dataset import validation, password hashing/JWT handling, auth/profile/eval API flows, schema normalization, commerce flows for restaurants, dishes, ETA, cart, and orders, and guardrails for diet/allergen/budget/injection checks.
