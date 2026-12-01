# ✈️ TripBuddy AI — Multi-Agent Travel Planner

TripBuddy AI is an AI-powered travel planning application that converts natural-language travel requests into structured trip plans, including flight information, hotel recommendations, and day-by-day itineraries.

Built with **LangGraph, LangChain, FastAPI, and Groq**, it uses a multi-agent workflow to coordinate travel research and itinerary generation.

## Features

- ✈️ **Flight Search:** Retrieves flight information using AviationStack.
- 🏨 **Hotel Research:** Finds accommodation options using Tavily.
- 🤖 **Multi-Agent Architecture:** Coordinates specialized agents using LangGraph.
- 🗺️ **Itinerary Generation:** Creates structured, day-by-day travel plans.
- 💬 **Conversational Interface:** Accepts natural-language travel requests.
- 💾 **Conversation Persistence:** Stores conversation state using PostgreSQL.
- ⚡ **LLM Integration:** Uses Groq-powered language models for intelligent responses.

## Tech Stack

| Category | Technologies |
|---|---|
| Backend | Python, FastAPI |
| AI Orchestration | LangGraph, LangChain |
| LLM | Groq |
| Database | PostgreSQL |
| Flight Data | AviationStack API |
| Web Search | Tavily API |
| Frontend | HTML, CSS, JavaScript, Jinja2 |

## Project Structure

```text
TripBuddy-AI/
├── app.py                # FastAPI application
├── backend.py            # LangGraph agent workflow
├── requirements.txt      # Project dependencies
├── static/               # Frontend assets
├── templates/            # HTML templates
└── tools/                # Flight and search integrations
```

## Prerequisites

- Python 3.10+
- PostgreSQL
- Groq API key
- Tavily API key
- AviationStack API key

## Environment Setup

Create a `.env` file in the project root:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/travel_db

GROQ_API_KEY=your_groq_api_key
TAVILY_API_KEY=your_tavily_api_key
AVIATIONSTACK_API_KEY=your_aviationstack_api_key

DEFAULT_ORIGIN_IATA=DAC
```

## Installation

Clone the repository:

```bash
git clone https://github.com/your-username/TripBuddy-AI.git
cd TripBuddy-AI
```

Create and activate a virtual environment:

```bash
python -m venv .venv

# Windows
.venv\Scripts\activate

# macOS / Linux
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

## Run Locally

Start the application:

```bash
python