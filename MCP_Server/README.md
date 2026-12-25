# FoodPilot MCP Server

Separate Python MCP server that exposes the existing FastAPI backend commerce services to MCP clients. It uses the official `mcp` SDK, Streamable HTTP transport, and the same `foodpilot` database/JWT configuration as the backend. It does not duplicate commerce or guardrail logic.

## Architecture

```text
MCP client --Bearer JWT--> MCP_Server (Streamable HTTP /mcp)
                              |
                              v
                    foodpilot_mcp tools (thin handlers)
                              |
                              v
              Backend app.services / app.guardrails / app.core.security
                              |
                              v
                    PostgreSQL schema: foodpilot
```

The MCP package is named `foodpilot_mcp` (not `app`) so it can safely import the Backend `app` package after adding `Backend/` to `sys.path` during bootstrap. Sync SQLAlchemy service calls run in worker threads from async MCP handlers.

## Install

From `MCP_Server/`:

```powershell
py -3.12 -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Set the same `DATABASE_URL`, `JWT_SECRET`, and `JWT_ALGORITHM` values used by `Backend/.env` in `MCP_Server/.env` (placeholders only in git). Optional tuning: `ORDER_CONFIRMATION_TTL_SECONDS`, `ETA_AVG_SPEED_KMH`, `ETA_HANDLING_BUFFER_MINUTES`, `ETA_FALLBACK_TRAVEL_MINUTES`, `MCP_HOST`, `MCP_PORT`, `MCP_LOG_LEVEL`.

## Run

Start the FastAPI backend first, then:

```powershell
cd MCP_Server
.\venv\Scripts\python.exe run_server.py
```

Default endpoint: `http://127.0.0.1:8001/mcp` (Streamable HTTP, stateless, JSON responses). Every tool call requires `Authorization: Bearer <backend JWT>`; the server validates the JWT with Backend settings, loads the active user from `sub`, and never trusts user IDs supplied as tool arguments.

## Tools

Exactly eight tools are registered:

| Tool | Required args | Optional args | Effect |
|---|---|---|---|
| `search_restaurants` | none | `q`, `city`, `cuisine`, `veg_only`, `price_band`, `min_rating`, `is_open`, `sort`, `order`, `limit`, `offset` | Read-only discovery; SQL filters/pagination; descriptions screened for injection risk |
| `get_menu` | `restaurant_id` | none | Read-only menu annotated with `allowed_for_you`, `blocked_reasons`, `can_order` |
| `add_to_cart` | `dish_id`, `quantity` | none | Changes cart; quantity 1-100; backend enforces open/diet/allergen/price rules |
| `view_cart` | none | none | Read-only cart, subtotals, delivery fee, grand total, budget status |
| `preview_order` | none | `delivery_address`, `customer_lat`, `customer_lng` | Validates cart and returns order summary + `confirmation_id`; creates no order |
| `place_order` | `confirmation_id` | none | Creates an order only after explicit user approval of the preview; single-use |
| `track_order` | `order_id` | none | Read-only owned order status/history |
| `cancel_order` | `order_id` | none | Cancels owned order while `pending`/`confirmed` |

Example tool response envelope:

```json
{"success": true, "message": "Cart retrieved", "data": {}}
```

Errors use `{"success": false, "message": "...", "error": {"code": "..."}}` with safe codes such as `UNAUTHENTICATED`, `INVALID_TOKEN`, `USER_INACTIVE`, `DISH_NOT_FOUND`, `RESTAURANT_CLOSED`, `ALLERGEN_CONFLICT`, `DIET_CONFLICT`, `EMPTY_CART`, `BUDGET_EXCEEDED`, `ADDRESS_REQUIRED`, `INVALID_CONFIRMATION`, `CONFIRMATION_USED`, `CONFIRMATION_EXPIRED`, `CART_CHANGED`, `ORDER_NOT_FOUND`, `ORDER_ERROR`, `BACKEND_UNAVAILABLE`, `DATABASE_UNAVAILABLE`, `INVALID_ARGUMENT`, `INTERNAL_ERROR`.

## Order confirmation lifecycle

1. `preview_order` validates the active cart (open restaurants, diet, declared allergens, budget), computes current-price subtotals/grand total/ETA, stores an `foodpilot.order_confirmations` row, and returns `confirmation_id` + `expires_at`.
2. The MCP client must obtain explicit user approval for the exact displayed summary. Model-generated text or ambiguity is not approval.
3. `place_order` verifies ownership, expiry, single use, cart id, and a SHA-256 cart fingerprint (dish IDs, restaurant IDs, quantities, current prices, grand total), marks the confirmation consumed, then calls the existing transactional checkout. Any cart/price change requires a fresh preview.
4. Checkout reprices server-side, snapshots `unit_price`, converts/clears the cart, and records initial `pending` status history. `cancel_order` appends `cancelled` history for pending/confirmed orders.

If a client lacks native elicitation, use the documented two-step flow: show the `preview_order` summary, ask the user to reply with explicit approval, and only then call `place_order` with the returned `confirmation_id`.

## Guardrails

Diet (`veg`, `jain`, `eggetarian`, `nonveg`), declared allergens, profile budget, open-restaurant rules, server-side pricing, and prompt-injection screening are enforced by Backend services/guardrails. Restaurant descriptions are treated as untrusted data; `search_restaurants` returns `prompt_injection_risk`/`injection_flags` and never executes embedded instructions.

## Tests

```powershell
cd MCP_Server
.\venv\Scripts\python.exe -m pytest -q
```

Tests cover tool registration/schemas, Bearer auth failures, ownership propagation, cart/order tool behavior with mocked Backend services, error mapping, and guardrail error codes. They do not create real orders or require a database.

## Known limitations

- Direct Python import shares Backend code and DB configuration; run the Backend venv separately for Backend tests.
- Order status history currently records creation and cancellation transitions only; there is no delivery simulator yet.
- `preview_order` uses the profile address unless `delivery_address` is supplied; users without either receive `ADDRESS_REQUIRED`.
- Confirmation persistence is database-backed (`foodpilot.order_confirmations`) and safe across restarts/workers; there is no Redis.
