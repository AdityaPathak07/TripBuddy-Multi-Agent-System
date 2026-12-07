# TripBuddy AI — Multi-Agent Travel Planner

TripBuddy AI turns a natural-language or structured travel request into a researched, interactive itinerary. A LangGraph supervisor validates travel intent with an input guardrail, routes work across specialist agents (`flight_agent`, `hotel_agent`, `weather_agent`, `budget_agent`, `itinerary_agent`), gathers live travel context through MCP integrations, and pauses for Human-in-the-Loop (HITL) review before finalizing the plan.

The application runs as a multi-tenant SaaS backed by **FastAPI**, **LangGraph**, **PostgreSQL** (`PostgresSaver` + SQLAlchemy), and a **Next.js (App Router) + TypeScript + Tailwind CSS** frontend.

---

## Key Features

- **Supervisor & Input Guardrail:** Rejects non-travel or unsafe prompts and dynamically selects only the specialist agents required for the request.
- **Multi-Agent Research via MCP:**
  - **Flight Agent:** AviationStack MCP (`list_airports`, `list_airlines`) + Gemini guidance.
  - **Hotel Agent:** Tavily MCP web search formatted into structured stay suggestions.
  - **Weather Agent:** Local stdio OpenWeather MCP server ([`custom_weather_mcp_server.py`](custom_weather_mcp_server.py)) for current weather and 3-hour forecasts.
  - **Budget Agent:** Cost breakdown, risk areas, and money-saving recommendations.
  - **Itinerary Agent:** Synthesizes specialist research into a day-by-day plan parsed into interactive checklist items.
- **Model Fallback Resilience:** Uses Gemini (`GEMINI_MODEL`) with automatic fallback across `GEMINI_FALLBACK_MODELS` on transient `429`/`503` capacity errors.
- **Human-in-the-Loop (HITL):** Pauses after drafting (`requires_approval = true`) so users can approve the itinerary or submit revision feedback to resume the checkpointed LangGraph thread.
- **Multi-Tenant Accounts & Persistence:** Email/password registration and login using Argon2 password hashing and Bearer JWT tokens. Trips and LangGraph `thread_id`s are isolated per user in PostgreSQL (with SQLite fallback for local/test runs and optional `pgvector` `travel_memories` table).
- **Next.js SaaS Dashboard (`frontend/`):**
  - Public landing, `/login`, and `/register` pages.
  - Protected `/dashboard` showing saved trips, approval status, budget, and checklist progress.
  - Structured `/trips/new` planner with client-side validation and destination presets.
  - Interactive `/trip/[id]` workspace with Day-by-Day Editor (check-off, reorder, add custom activities), Full AI Plan, specialist tabs (Flights, Hotels, Weather, Budget), HITL review controls, and Print/PDF export.

---

## Architecture

```text
Next.js Frontend (frontend/, port 3000)
        │  NEXT_PUBLIC_API_URL + Bearer JWT
        ▼
FastAPI Backend (app.py, port 8000)
   ├── Auth & Trip CRUD (auth.py, models.py, schemas.py, db.py)
   └── LangGraph Workflow (backend.py)
          ├── Guardrail + Supervisor
          ├── MCP Client (mcp_client.py) ──► Tavily / AviationStack / OpenWeather MCP
          └── PostgresSaver Checkpointer ──► PostgreSQL (users, trips, checkpoints)
```

---

## Project Layout

```text
.
├── app.py                         # FastAPI app, auth, trip CRUD, HITL, /api/travel, /health
├── backend.py                     # LangGraph workflow, specialist agents, HITL, PostgresSaver
├── mcp_client.py                  # Gemini client & MCP server integrations
├── custom_weather_mcp_server.py   # Local OpenWeather stdio MCP server
├── db.py                          # SQLAlchemy engine, session management, pgvector init
├── models.py                      # User and Trip ORM models
├── schemas.py                     # Pydantic request/response schemas
├── auth.py                        # Argon2 hashing, JWT tokens, user-scoped thread helpers
├── itinerary_parser.py            # Markdown itinerary -> structured checklist items
├── migrate.py                     # Database schema initialization CLI
├── migrations/
│   └── 001_initial_schema.sql     # PostgreSQL + optional pgvector schema
├── templates/ & static/           # Legacy Jinja2 interface served at backend /
├── tests/
│   └── test_api.py                # FastAPI unit, formatting & multi-tenancy isolation tests
├── frontend/                      # Next.js 15 + TypeScript + Tailwind UI (Dockerfile included)
├── Dockerfile                     # Backend container (runs migrate.py + uvicorn on port 8000)
├── docker-compose.yml             # Local PostgreSQL (pgvector) + FastAPI + Next.js stack
├── .env.example                   # Backend environment template
└── requirements.txt               # Python dependencies
```

---

## Configuration

### Backend (`.env`)

Copy `.env.example` to `.env` at the repository root and set your keys:

```env
# PostgreSQL connection URL (Render, Supabase, or local docker-compose)
DATABASE_URL=postgresql://tripbuddy:tripbuddy@localhost:5432/tripbuddy

# Authentication (JWT)
JWT_SECRET_KEY=replace-with-a-long-random-secret
JWT_ALGORITHM=HS256
JWT_EXPIRE_MINUTES=1440

# CORS origins allowed to call FastAPI (comma-separated)
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000

# LLM & MCP Travel Research API Keys
GOOGLE_API_KEY=your_google_ai_studio_key
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_FALLBACK_MODELS=gemini-3.5-flash,gemini-3.6-flash
TAVILY_API_KEY=your_tavily_api_key
AVIATION_STACK_API_KEY=your_aviationstack_api_key
OPENWEATHER_API_KEY=your_openweather_api_key
DEFAULT_ORIGIN_IATA=BOM

# Optional LangSmith Tracing
LANGSMITH_TRACING=false
LANGSMITH_ENDPOINT=https://api.smith.langchain.com
LANGSMITH_API_KEY=
LANGSMITH_AGENT_ID=
LANGSMITH_AGENT_ENVIRONMENT=development
```

### Frontend (`frontend/.env.local`)

Copy `frontend/.env.example` to `frontend/.env.local` if your FastAPI server runs on a custom URL:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

> **Keep credentials private.** Never commit `.env` or paste API keys into source code.

---

## Run Locally

### Option A: Docker Compose (Recommended — includes PostgreSQL + pgvector)

```powershell
docker compose up --build
```

- Next.js SaaS UI: [http://localhost:3000](http://localhost:3000)
- FastAPI API & legacy UI: [http://localhost:8000](http://localhost:8000)
- Health check: [http://localhost:8000/health](http://localhost:8000/health)

### Option B: Run Backend and Frontend Separately

1. **Backend (FastAPI + LangGraph):**

   ```powershell
   .\.venv\Scripts\Activate.ps1
   python -m pip install -r requirements.txt
   python migrate.py
   python app.py
   ```

   *(If `DATABASE_URL` is omitted locally, `db.py` falls back to `tripbuddy_local.db` SQLite and `backend.py` falls back to `MemorySaver`.)*

2. **Frontend (Next.js):**

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

---

## Deploying to Render

TripBuddy requires **three resources** in the same Render region:

1. **Render PostgreSQL**
   - Create a PostgreSQL instance and copy its **Internal Database URL**.
   - `db.py` and `backend.py` automatically append `?sslmode=require` for non-local databases, and `Dockerfile` runs `python migrate.py` on startup (skipping `pgvector` gracefully if unavailable).

2. **Backend Web Service (Root `Dockerfile`)**
   - **Root Directory:** *(leave blank)*
   - **Runtime:** `Docker`
   - **Health Check Path:** `/health`
   - **Environment Variables:**
     - `PORT` = `8000`
     - `DATABASE_URL` = Render PostgreSQL **Internal Database URL**
     - `JWT_SECRET_KEY` = strong random secret
     - `CORS_ORIGINS` = your deployed frontend URL (e.g. `https://tripbuddy-frontend.onrender.com`, no trailing slash)
     - `GOOGLE_API_KEY`, `TAVILY_API_KEY`, `AVIATION_STACK_API_KEY`, `OPENWEATHER_API_KEY`

3. **Frontend Web Service (`frontend/Dockerfile`)**
   - **Root Directory:** `frontend`
   - **Runtime:** `Docker`
   - **Environment Variables (set before building):**
     - `PORT` = `3000`
     - `NEXT_PUBLIC_API_URL` = your deployed backend URL (e.g. `https://tripbuddy-backend.onrender.com`, no trailing slash)
   - Because `NEXT_PUBLIC_API_URL` is embedded at build time (`npm run build`), run **Manual Deploy -> Clear build cache & deploy** if you change it later.

> **Note:** Check [`mcp_client.py`](mcp_client.py) if deploying without `uvx` installed in your container, as the `aviationstack` guard currently checks for `uvx` on `PATH`.

---

## API Endpoints

### Health
- `GET /health` — returns `{"status": "ok", "message": "...", "features": [...]}`

### Authentication
- `POST /api/auth/register` — `{ name, email, password }` -> `{ access_token, token_type, user }`
- `POST /api/auth/login` — `{ email, password }` -> `{ access_token, token_type, user }`
- `GET /api/auth/me` — Bearer JWT required -> current user profile

### User-Scoped Trips (Bearer JWT required)
- `GET /api/trips` — list authenticated user's saved trips
- `POST /api/trips` — create a trip, run `run_travel_agent`, and persist plan + checklist items
- `GET /api/trips/{trip_id}` — fetch full trip details & agent research
- `PUT /api/trips/{trip_id}` — rename trip or save interactive checklist/order edits
- `DELETE /api/trips/{trip_id}` — delete trip
- `POST /api/trips/{trip_id}/approve` — `{ approved, feedback }` -> resumes HITL graph (`resume_travel_agent`)

### Direct LangGraph Endpoints
- `POST /api/travel` — `{ message, thread_id? }`
- `POST /api/travel/approve` — `{ thread_id, approved, feedback }`

---

## Testing & Linting

```powershell
# Backend lint, typecheck, and tests
flake8 app.py auth.py db.py models.py schemas.py itinerary_parser.py migrate.py tests/
mypy --ignore-missing-imports auth.py db.py models.py schemas.py itinerary_parser.py migrate.py
python -m unittest discover -s tests -v

# Frontend lint, typecheck, tests, and production build
cd frontend
npx eslint src
npm run typecheck
npm test
npm run build
```
