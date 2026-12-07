# TripBuddy AI — Multi-Agent Travel Planner (Phase 1 SaaS MVP)

TripBuddy AI turns a natural-language or structured travel request into a researched itinerary. A LangGraph workflow routes work to specialist agents (`flight_agent`, `hotel_agent`, `weather_agent`, `budget_agent`, `itinerary_agent`), gathers live information through MCP integrations, and pauses for human review (HITL) before producing the final plan.

Phase 1 wraps the existing FastAPI + LangGraph + MCP engine in a multi-tenant B2C SaaS with JWT authentication, per-user trip persistence in PostgreSQL, and a Next.js + TypeScript + Tailwind CSS dashboard.

## Features

- **Supervisor and input guardrail:** checks whether a request is travel-related and selects the specialist agents needed.
- **Travel specialists:** flight, hotel, weather, budget, and itinerary agents via MCP (Tavily, AviationStack, local OpenWeather MCP server).
- **Human-in-the-loop (HITL):** review a generated draft, approve it, or request revisions with feedback.
- **User accounts & multi-tenancy:** email/password registration and login using Argon2 password hashing and Bearer JWT tokens. All trips and LangGraph `thread_id`s are isolated per user.
- **Next.js SaaS Dashboard (`frontend/`):**
  - Protected `/dashboard` showing saved trips, status, budget, and checklist progress.
  - Structured `/trips/new` planner with client-side validation and quick presets.
  - Interactive `/trip/[id]` editor with day-by-day activity check-off, drag-and-drop / button reordering, custom activity creation, HITL draft review, and specialist tabs (Flights, Hotels, Weather, Budget).
- **Persistent workflow & trip state:** LangGraph checkpoints conversations in PostgreSQL (`PostgresSaver`) while user accounts and trips are stored in PostgreSQL (`users`, `trips`, and optional `pgvector` `travel_memories`).

## Project layout

```text
.
├── app.py                         # FastAPI app, auth, trip CRUD, HITL, and /api/travel endpoints
├── backend.py                     # LangGraph agents, routing, HITL, and PostgreSQL checkpointing
├── mcp_client.py                  # Gemini setup and MCP integrations
├── custom_weather_mcp_server.py   # Local OpenWeather MCP server
├── db.py                          # SQLAlchemy engine, session management, pgvector init
├── models.py                      # User and Trip ORM models
├── schemas.py                     # Pydantic request/response schemas
├── auth.py                        # Argon2 hashing, JWT tokens, user-scoped thread helpers
├── itinerary_parser.py            # Markdown itinerary -> structured checklist items
├── migrate.py                     # Database schema initialization CLI
├── migrations/
│   └── 001_initial_schema.sql     # PostgreSQL + optional pgvector schema
├── tests/
│   └── test_api.py                # FastAPI unit & multi-tenancy isolation tests
├── frontend/                      # Next.js (App Router) + TypeScript + Tailwind UI
├── docker-compose.yml             # PostgreSQL (pgvector) + FastAPI + Next.js stack
├── .env.example                   # Backend environment template
└── requirements.txt               # Python dependencies
```

## Configuration

Copy `.env.example` to `.env` at the repository root and configure your keys:

```env
DATABASE_URL=postgresql://tripbuddy:tripbuddy@localhost:5432/tripbuddy
JWT_SECRET_KEY=replace-with-a-long-random-secret
JWT_ALGORITHM=HS256
JWT_EXPIRE_MINUTES=1440
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
GOOGLE_API_KEY=your_google_ai_studio_key
TAVILY_API_KEY=your_tavily_api_key
AVIATION_STACK_API_KEY=your_aviationstack_api_key
OPENWEATHER_API_KEY=your_openweather_api_key
```

Copy `frontend/.env.example` to `frontend/.env.local` if your FastAPI server runs on a custom URL:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

> **Keep credentials private.** Never commit `.env` or paste API keys into source code.

## Run locally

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

2. **Frontend (Next.js):**

```powershell
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## API Endpoints

### Health
- `GET /health` — returns `{"status": "ok", "message": "...", "features": [...]}`

### Authentication
- `POST /api/auth/register` — `{ name, email, password }` -> returns `{ access_token, token_type, user }`
- `POST /api/auth/login` — `{ email, password }` -> returns `{ access_token, token_type, user }`
- `GET /api/auth/me` — Bearer JWT required -> returns current user profile

### User-Scoped Trips (Bearer JWT required)
- `GET /api/trips` — list authenticated user's saved trips
- `POST /api/trips` — create a trip, run `run_travel_agent`, and persist plan + checklist items
- `GET /api/trips/{trip_id}` — fetch full trip details & agent research
- `PUT /api/trips/{trip_id}` — rename trip or save interactive checklist/order edits
- `DELETE /api/trips/{trip_id}` — delete trip
- `POST /api/trips/{trip_id}/approve` — `{ approved, feedback }` -> resumes HITL graph (`resume_travel_agent`)

### Core LangGraph Endpoints (Preserved)
- `POST /api/travel` — `{ message, thread_id? }`
- `POST /api/travel/approve` — `{ thread_id, approved, feedback }`

## Testing & Linting

```powershell
# Backend tests
python -m unittest discover -s tests -v

# Frontend lint, typecheck, tests, and production build
cd frontend
npm run lint
npm run typecheck
npm test
npm run build
```
