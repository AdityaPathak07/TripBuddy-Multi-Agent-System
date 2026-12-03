# TripBuddy AI — Multi-Agent Travel Planner

TripBuddy AI turns a natural-language travel request into a researched itinerary. A LangGraph workflow routes work to specialist agents, gathers information through MCP integrations, and pauses for human review before producing the final plan.

## Features

- **Supervisor and input guardrail:** checks whether a request is travel-related and selects the specialist agents needed.
- **Travel specialists:** flight, hotel, weather, budget, and itinerary agents.
- **Human-in-the-loop (HITL):** review a draft, approve it, or request a revision with feedback.
- **Persistent workflow state:** LangGraph checkpoints conversations in PostgreSQL so a paused thread can resume.
- **Research integrations:** Tavily search, AviationStack flight data, and a local OpenWeather MCP server.
- **Web interface and PDF export:** submit trip requests, review drafts, and download the plan.

## Workflow

1. The user submits a trip request in the web interface.
2. The input guardrail checks the request; unrelated requests are returned without specialist research.
3. The supervisor extracts trip constraints and chooses the relevant agents. The itinerary agent is always included.
4. Selected agents gather flight, hotel, weather, and/or budget information using the configured integrations.
5. The itinerary agent creates a draft and LangGraph pauses at the human-approval step.
6. The user approves the draft or submits revision feedback. The graph resumes using the saved PostgreSQL checkpoint.
7. The final agent creates the polished itinerary and returns it to the interface.

## Technology and integrations

| Area | Technology |
|---|---|
| API server | FastAPI, Uvicorn |
| Agent orchestration and state | LangGraph, LangChain, PostgreSQL checkpointer |
| Language model | Google Gemini through `langchain-google-genai` |
| Tool protocol | Model Context Protocol (MCP), `langchain-mcp-adapters` |
| Flight information | AviationStack |
| Web research | Tavily |
| Weather and forecast | OpenWeather, served by `custom_weather_mcp_server.py` |
| Frontend | HTML, CSS, JavaScript, Jinja2, Marked.js |
| PDF export | html2pdf.js |

## Project layout

```text
.
├── app.py                       # FastAPI app and HTTP endpoints
├── backend.py                   # LangGraph agents, routing, HITL, and PostgreSQL checkpointing
├── mcp_client.py                # Gemini setup and MCP integrations
├── custom_weather_mcp_server.py # Local OpenWeather MCP server
├── requirements.txt             # Python dependencies
├── templates/
│   └── index.html               # Main web interface
└── static/
    ├── script.js                # Frontend workflow and PDF download
    └── style.css                # Interface and PDF styles
```

## Requirements

- Python 3.10 or later
- PostgreSQL database with a connection URL
- API keys for Google Gemini, Tavily, AviationStack, and OpenWeather
- `uv` (which provides the `uvx` command) for the AviationStack integration

The app loads credentials from a root-level `.env` file. Create one with:

```env
DATABASE_URL=postgresql://username:password@host:5432/database?sslmode=require
GOOGLE_API_KEY=your_google_ai_studio_key
TAVILY_API_KEY=your_tavily_api_key
AVIATION_STACK_API_KEY=your_aviationstack_api_key
OPENWEATHER_API_KEY=your_openweather_api_key
```

`AVIATIONSTACK_API_KEY` is also accepted as an alternative spelling. Use a PostgreSQL database reachable from the machine running the app; the workflow initializes its LangGraph checkpoint tables at startup.

> **Keep credentials private.** Never commit `.env` or paste API keys into source code. The repository ignores `.env`; if a key is ever exposed or pushed, revoke and replace it.

## Run locally

From the repository root, create and activate a virtual environment, then install the pinned dependencies:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Create and populate `.env` using the example above, then start the server:

```powershell
python app.py
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). The health endpoint is available at [http://127.0.0.1:8000/health](http://127.0.0.1:8000/health).

## API

### Start a travel plan

`POST /api/travel`

```json
{
  "message": "Plan a 5-day trip to Tokyo with flights, hotels, and a moderate budget.",
  "thread_id": null
}
```

The response includes the draft, a `thread_id`, and `requires_approval`. Keep the returned thread ID to approve or revise the draft.

### Approve or revise a draft

`POST /api/travel/approve`

Approve:

```json
{
  "thread_id": "THREAD_ID_FROM_PREVIOUS_RESPONSE",
  "approved": true,
  "feedback": ""
}
```

Request a revision:

```json
{
  "thread_id": "THREAD_ID_FROM_PREVIOUS_RESPONSE",
  "approved": false,
  "feedback": "Reduce the hotel cost and include one free afternoon."
}
```

The API also provides `GET /health` for a basic health check.

## Acknowledgments

TripBuddy AI demonstrates how multi-agent systems, LLMs, and external APIs can be integrated into a practical travel planning application using LangGraph and LangChain.
