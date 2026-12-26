# FoodPilot AI — Local Integration Guide

Verified ports on this machine:

- Frontend: `http://localhost:5173`
- FastAPI Backend: `http://127.0.0.1:8000` (`/docs`, `/health`, `/health/db`)
- MCP Server: `http://127.0.0.1:8001/mcp` (Streamable HTTP)

## PowerShell startup commands

Frontend:

```powershell
cd Frontend
npm run dev
```

Backend:

```powershell
cd Backend
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

MCP server:

```powershell
cd MCP_Server
.\venv\Scripts\python.exe run_server.py
```

Deterministic evals:

```powershell
Backend\venv\Scripts\python.exe Evals\run_evals.py --suite deterministic
```

LLM evals are explicit opt-in only and require a running backend plus `GEMINI_API_KEY`; they are not run by default.

## Configuration

- `Backend/.env` holds `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, and related settings. Never commit it.
- `MCP_Server/.env` must use the same `DATABASE_URL`, `JWT_SECRET`, and `JWT_ALGORITHM` as Backend. Optional `MCP_HOST`/`MCP_PORT` default to `127.0.0.1:8001`.
- Frontend uses same-origin `/api` via the Vite proxy or `VITE_API_BASE_URL`; no Gemini key belongs in frontend code.

## Integration notes

- Frontend calls centralized `Frontend/src/services/api.js` with Bearer JWT from `localStorage`.
- `POST /api/v1/agent/chat` is JSON-only; there is no SSE/WebSocket streaming.
- The Backend agent exposes the same eight tool contracts as MCP and executes them through shared Backend services/guardrails. The separate MCP server is for MCP clients and is verified independently.
- Order placement is two-step: `preview_order` creates a single-use confirmation; explicit user approval is required before `place_order`.
