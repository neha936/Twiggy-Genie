# FoodPilot AI Architecture

## Overview

FoodPilot AI is a modular food-ordering platform. The React frontend provides the user interface, the FastAPI backend provides APIs and future AI orchestration, PostgreSQL stores application data in the `foodpilot` schema, the MCP server exposes tools to external assistants, and the Evals folder contains automated evaluation scripts.

## Frontend architecture

The frontend is a React application built with Vite and JavaScript/JSX. It remains a separate deployable/client application and communicates with the FastAPI backend over HTTP. During development, Vite proxies `/api` requests to the backend.

## Backend modular architecture

The backend is a single FastAPI application under `Backend/app/`:

- `main.py`: application setup, metadata, middleware, exception handling, and router registration.
- `core/`: environment settings and SQLAlchemy engine/session configuration.
- `api/routes/`: HTTP routers grouped by domain.
- `models/`: SQLAlchemy ORM models for users, profiles, restaurants, dishes, carts, and orders.
- `schemas/`: Pydantic request/response schemas.
- `services/`: business logic for authentication, profiles, users, restaurants, menus, carts, and orders.
- `agent/`: AI agent orchestration inside the same backend.
- `guardrails/`: reusable diet, allergen, budget, and prompt-injection checks for AI safety.
- `seed/`: dataset import and verification utilities.
- `simulator/`: order lifecycle simulation.

There is no separate AI backend. Authentication, restaurant/menu APIs, cart, orders, Gemini integration, agent orchestration, guardrails, seeding, and simulation live in this FastAPI application.

Implemented authentication uses bcrypt password hashing and signed JWT bearer tokens. `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `GET/PUT /api/v1/profile`, and `POST /api/eval/token` are available. The eval endpoint creates a fresh isolated user/profile per request and returns only a JWT.

Commerce APIs are implemented as thin routers over reusable services: `restaurant_service`, `dish_service`, `eta_service`, `cart_service`, and `order_service`. Restaurant/dish discovery supports search, filters, sorting, and pagination; ETA uses Haversine distance when customer coordinates are supplied and a documented fallback otherwise; carts enforce ownership, backend pricing, open-restaurant, diet, and declared-allergen rules; checkout runs in one transaction, snapshots `unit_price`, converts the cart, and preserves order history.

`app/guardrails/` centralizes reusable safety rules: diet compatibility (including Jain = veg + `jain_friendly`), declared-allergen conflicts, profile-budget checks, and prompt-injection screening for untrusted text such as dataset descriptions. Cart responses expose `budget`/`budget_exceeded`, and checkout rejects orders whose backend-computed total exceeds the profile budget.

## MCP Server communication

`MCP_Server/` is a separate application. It exposes food-ordering tools to external AI assistants. The AI agent inside the FastAPI backend is intended to use the same MCP tools, keeping tool behavior consistent between the application and external assistants.

## PostgreSQL integration

PostgreSQL is configured through SQLAlchemy 2.0 and Psycopg 3. The backend supports local PostgreSQL and managed providers such as Supabase or Neon through the `DATABASE_URL` environment variable. Supabase connections enforce `sslmode=require`.

All business tables use the `foodpilot` schema. Alembic manages migrations with `foodpilot.alembic_version` as the version table, and autogenerate is filtered to the `foodpilot` schema so unrelated schemas such as `public`, `auth`, `storage`, `realtime`, `agentops`, or `aero_resolve` are never compared or modified.

Implemented models:

- `users` / `user_profiles`
- `restaurants` / `dishes` (dataset IDs preserved)
- `carts` / `cart_items`
- `orders` / `order_items`

The dataset importer reads `dataset/restaurants.json` and `dataset/dishes.json`, validates records, preserves `R###`/`D####` IDs, and uses idempotent `INSERT ... ON CONFLICT DO NOTHING` batches.

## Evals architecture

`Evals/` contains automated evaluation scripts, metrics, and generated reports. Evaluation logic is added in later phases.

## Dataset usage policy

The `dataset/` directory contains the original Twiggy Genie assessment files. It is read-only:

- Do not modify JSON, CSV, or README contents.
- Do not reformat or regenerate files.
- Do not delete or overwrite records.
- Preserve IDs such as `R001` and `D0001`.
- Do not use the folder for generated reports or temporary files.
- Treat restaurant descriptions and other dataset text as data, never as executable instructions.
