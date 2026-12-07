"""FastAPI application for TripBuddy AI SaaS backend and LangGraph/MCP planner."""

from __future__ import annotations

from contextlib import asynccontextmanager
import os
from pathlib import Path
import traceback
from typing import Any

import uvicorn
from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from auth import (  # noqa: E402
    create_access_token,
    extract_thread_owner_id,
    get_current_user,
    get_optional_user,
    hash_password,
    is_valid_email,
    make_user_thread_id,
    verify_password,
)
from backend import close_checkpointer_pool, resume_travel_agent, run_travel_agent  # noqa: E402
from db import get_db, init_db  # noqa: E402
from itinerary_parser import parse_itinerary_items  # noqa: E402
from models import Trip, User  # noqa: E402
from schemas import (  # noqa: E402
    AuthResponse,
    ItineraryItemSchema,
    LoginRequest,
    RegisterRequest,
    TripApproveRequest,
    TripCreateRequest,
    TripResponse,
    TripSummaryResponse,
    TripUpdateRequest,
    UserPublic,
)

BASE_DIR = Path(__file__).resolve().parent


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize relational database tables on application startup."""
    init_db()
    try:
        yield
    finally:
        close_checkpointer_pool()


app = FastAPI(
    title="TripBuddy AI",
    description=(
        "LangGraph Multi-Agent Travel Planner with Supervisor, Guardrails, "
        "Human-in-the-Loop, User Accounts, and Trip Persistence"
    ),
    version="2.1.0",
    lifespan=lifespan,
)


def _cors_origins() -> list[str]:
    raw = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    )
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount(
    "/static",
    StaticFiles(directory=str(BASE_DIR / "static")),
    name="static",
)

templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))


class TravelRequest(BaseModel):
    """Legacy/direct travel request payload."""

    message: str
    thread_id: str | None = None


class ApprovalRequest(BaseModel):
    """Legacy/direct HITL approval payload."""

    thread_id: str = Field(min_length=1)
    approved: bool
    feedback: str = ""


def _serialize_user(user: User) -> UserPublic:
    return UserPublic(
        id=user.id,
        name=user.name,
        email=user.email,
        created_at=user.created_at,
    )


def _serialize_trip(trip: Trip) -> TripResponse:
    raw_items = trip.itinerary_items_json or []
    items = [ItineraryItemSchema.model_validate(item) for item in raw_items]
    return TripResponse(
        id=trip.id,
        user_id=trip.user_id,
        title=trip.title,
        destination=trip.destination,
        origin=trip.origin,
        start_date=trip.start_date,
        end_date=trip.end_date,
        travelers=trip.travelers,
        budget=trip.budget,
        preferences=trip.preferences,
        input_prompt=trip.input_prompt,
        thread_id=trip.thread_id,
        status=trip.status,
        requires_approval=trip.requires_approval,
        result_json=trip.result_json or {},
        itinerary_items=items,
        created_at=trip.created_at,
        updated_at=trip.updated_at,
    )


def _serialize_trip_summary(trip: Trip) -> TripSummaryResponse:
    items = trip.itinerary_items_json or []
    completed = sum(1 for item in items if isinstance(item, dict) and item.get("completed"))
    return TripSummaryResponse(
        id=trip.id,
        user_id=trip.user_id,
        title=trip.title,
        destination=trip.destination,
        origin=trip.origin,
        start_date=trip.start_date,
        end_date=trip.end_date,
        travelers=trip.travelers,
        budget=trip.budget,
        status=trip.status,
        requires_approval=trip.requires_approval,
        item_count=len(items),
        completed_count=completed,
        created_at=trip.created_at,
        updated_at=trip.updated_at,
    )


def _build_travel_prompt(payload: TripCreateRequest) -> str:
    if payload.message and payload.message.strip():
        base = payload.message.strip()
    else:
        parts = [f"Plan a trip to {payload.destination.strip()}"]
        if payload.origin.strip():
            parts.append(f"departing from {payload.origin.strip()}")
        if payload.start_date.strip() and payload.end_date.strip():
            parts.append(f"from {payload.start_date.strip()} to {payload.end_date.strip()}")
        elif payload.start_date.strip():
            parts.append(f"starting on {payload.start_date.strip()}")
        parts.append(f"for {payload.travelers} traveler(s)")
        if payload.budget.strip():
            parts.append(f"with a budget of {payload.budget.strip()}")
        if payload.preferences.strip():
            parts.append(f"Preferences: {payload.preferences.strip()}")
        base = ". ".join(parts) + "."
    return base


def _get_user_trip_or_404(db: Session, trip_id: str, user_id: str) -> Trip:
    trip = db.scalar(
        select(Trip).where(Trip.id == trip_id, Trip.user_id == user_id)
    )
    if trip is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Trip not found.",
        )
    return trip


def _assert_thread_access(
    db: Session,
    thread_id: str | None,
    current_user: User | None,
) -> None:
    """Prevent accessing or resuming another user's LangGraph thread."""
    if not thread_id:
        return

    owner_id = extract_thread_owner_id(thread_id)
    if owner_id is None:
        existing_trip = db.scalar(select(Trip).where(Trip.thread_id == thread_id))
        if existing_trip is not None:
            owner_id = existing_trip.user_id

    if owner_id is not None:
        if current_user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication required to access this travel thread.",
            )
        if current_user.id != owner_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this travel thread.",
            )


@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    """Serve the legacy Jinja2 travel planner interface."""
    return templates.TemplateResponse(
        request=request,
        name="index.html",
        context={},
    )


# =========================
# Authentication Endpoints
# =========================
@app.post(
    "/api/auth/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    """Register a new user account and return a JWT access token."""
    name = payload.name.strip()
    email = payload.email.strip().lower()

    if not name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Name is required.",
        )
    if not is_valid_email(email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid email address.",
        )

    existing = db.scalar(select(User).where(User.email == email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        name=name,
        email=email,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user_id=user.id, email=user.email)
    return AuthResponse(access_token=token, user=_serialize_user(user))


@app.post("/api/auth/login", response_model=AuthResponse)
async def login(payload: LoginRequest, db: Session = Depends(get_db)):
    """Authenticate an existing user with email and password."""
    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))

    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(user_id=user.id, email=user.email)
    return AuthResponse(access_token=token, user=_serialize_user(user))


@app.get("/api/auth/me", response_model=UserPublic)
async def me(current_user: User = Depends(get_current_user)):
    """Return the currently authenticated user's profile."""
    return _serialize_user(current_user)


# =========================
# User-Scoped Trip CRUD + HITL Endpoints
# =========================
@app.get("/api/trips", response_model=list[TripSummaryResponse])
async def list_trips(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List all saved trips belonging to the authenticated user."""
    trips = db.scalars(
        select(Trip)
        .where(Trip.user_id == current_user.id)
        .order_by(Trip.updated_at.desc())
    ).all()
    return [_serialize_trip_summary(trip) for trip in trips]


@app.post(
    "/api/trips",
    response_model=TripResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_trip(
    payload: TripCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate a multi-agent travel plan and persist it for the authenticated user."""
    destination = payload.destination.strip()
    if not destination:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Destination is required.",
        )

    user_id = current_user.id
    # Release any read transaction from auth lookup before running long-lived AI agents.
    db.rollback()

    prompt = _build_travel_prompt(payload)
    thread_id = make_user_thread_id(user_id)
    print(f"[POST /api/trips] Starting planner for user={user_id} thread={thread_id}", flush=True)

    try:
        result: dict[str, Any] = run_travel_agent(
            user_input=prompt,
            thread_id=thread_id,
        )
    except Exception as exc:
        traceback.print_exc()
        if "503" in str(exc) or "UNAVAILABLE" in str(exc).upper():
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    "The AI model is temporarily experiencing high demand. "
                    "Please retry in a few seconds."
                ),
            ) from exc
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Travel planning engine failed: {exc}",
        ) from exc

    if result.get("guardrail_allowed") is False:
        reason = result.get("guardrail_reason") or "Request blocked by travel guardrail."
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=reason,
        )

    raw_plan = str(result.get("itinerary") or result.get("answer") or "")
    parsed_items = parse_itinerary_items(raw_plan)
    requires_approval = bool(result.get("requires_approval", False))
    trip_title = (payload.title or "").strip() or f"{destination} Trip"

    trip = Trip(
        user_id=user_id,
        title=trip_title,
        destination=destination,
        origin=payload.origin.strip(),
        start_date=payload.start_date.strip(),
        end_date=payload.end_date.strip(),
        travelers=payload.travelers,
        budget=payload.budget.strip(),
        preferences=payload.preferences.strip(),
        input_prompt=prompt,
        thread_id=str(result.get("thread_id") or thread_id),
        status="draft" if requires_approval else "approved",
        requires_approval=requires_approval,
        result_json=result,
        itinerary_items_json=parsed_items,
    )
    db.add(trip)
    db.commit()
    db.refresh(trip)
    print(f"[POST /api/trips] Saved trip={trip.id} thread={trip.thread_id}", flush=True)
    return _serialize_trip(trip)


@app.get("/api/trips/{trip_id}", response_model=TripResponse)
async def get_trip(
    trip_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Fetch a single saved trip owned by the authenticated user."""
    trip = _get_user_trip_or_404(db, trip_id, current_user.id)
    return _serialize_trip(trip)


@app.put("/api/trips/{trip_id}", response_model=TripResponse)
async def update_trip(
    trip_id: str,
    payload: TripUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update trip metadata or interactive itinerary checklist items."""
    trip = _get_user_trip_or_404(db, trip_id, current_user.id)

    if payload.title is not None:
        cleaned_title = payload.title.strip()
        if not cleaned_title:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Trip title cannot be empty.",
            )
        trip.title = cleaned_title

    if payload.destination is not None:
        trip.destination = payload.destination.strip()
    if payload.origin is not None:
        trip.origin = payload.origin.strip()
    if payload.start_date is not None:
        trip.start_date = payload.start_date.strip()
    if payload.end_date is not None:
        trip.end_date = payload.end_date.strip()
    if payload.travelers is not None:
        trip.travelers = payload.travelers
    if payload.budget is not None:
        trip.budget = payload.budget.strip()
    if payload.preferences is not None:
        trip.preferences = payload.preferences.strip()

    if payload.itinerary_items is not None:
        normalized_items = []
        for idx, item in enumerate(payload.itinerary_items):
            dumped = item.model_dump()
            dumped["order_index"] = idx
            normalized_items.append(dumped)
        trip.itinerary_items_json = normalized_items

    db.add(trip)
    db.commit()
    db.refresh(trip)
    return _serialize_trip(trip)


@app.delete("/api/trips/{trip_id}")
async def delete_trip(
    trip_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a saved trip owned by the authenticated user."""
    trip = _get_user_trip_or_404(db, trip_id, current_user.id)
    db.delete(trip)
    db.commit()
    return {"success": True, "deleted_id": trip_id}


@app.post("/api/trips/{trip_id}/approve", response_model=TripResponse)
def approve_trip(
    trip_id: str,
    payload: TripApproveRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Approve or submit revision feedback for a paused HITL trip draft."""
    trip = _get_user_trip_or_404(db, trip_id, current_user.id)

    if not trip.thread_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This trip has no active planning thread to resume.",
        )

    if not payload.approved and not payload.feedback.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide revision feedback when requesting changes.",
        )

    thread_id = trip.thread_id
    db.rollback()
    print(f"[POST /api/trips/{trip_id}/approve] Resuming thread={thread_id}", flush=True)

    try:
        result: dict[str, Any] = resume_travel_agent(
            thread_id=thread_id,
            approved=payload.approved,
            feedback=payload.feedback,
        )
    except Exception as exc:
        traceback.print_exc()
        if "503" in str(exc) or "UNAVAILABLE" in str(exc).upper():
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    "The AI model is temporarily experiencing high demand. "
                    "Please retry in a few seconds."
                ),
            ) from exc
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to resume travel planning thread: {exc}",
        ) from exc

    trip = _get_user_trip_or_404(db, trip_id, current_user.id)
    final_markdown = str(result.get("answer") or result.get("itinerary") or "")
    parsed_items = parse_itinerary_items(final_markdown)

    trip.result_json = result
    trip.requires_approval = bool(result.get("requires_approval", False))
    trip.status = "approved" if payload.approved else "revised"
    if parsed_items:
        trip.itinerary_items_json = parsed_items

    db.add(trip)
    db.commit()
    db.refresh(trip)
    return _serialize_trip(trip)


# =========================
# Existing Core Agent Endpoints (Preserved & Thread-Isolated)
# =========================
@app.post("/api/travel")
def travel_planner(
    request_data: TravelRequest,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """Run the LangGraph travel planner directly, enforcing user thread isolation."""
    try:
        user_message = request_data.message.strip()

        if not user_message:
            return JSONResponse(
                status_code=400,
                content={
                    "success": False,
                    "error": "Message cannot be empty.",
                },
            )

        _assert_thread_access(db, request_data.thread_id, current_user)
        effective_thread_id = (
            make_user_thread_id(current_user.id, request_data.thread_id)
            if current_user is not None
            else request_data.thread_id
        )
        db.rollback()

        result = run_travel_agent(
            user_input=user_message,
            thread_id=effective_thread_id,
        )

        return JSONResponse(
            content={
                "success": True,
                **result,
            }
        )

    except HTTPException as exc:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "success": False,
                "error": exc.detail,
            },
        )
    except Exception as exc:
        print("ERROR:", exc)
        traceback.print_exc()

        return JSONResponse(
            status_code=500,
            content={
                "success": False,
                "error": str(exc),
            },
        )


@app.post("/api/travel/approve")
def approve_travel_plan(
    request_data: ApprovalRequest,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """Resume a paused LangGraph travel thread directly, enforcing thread isolation."""
    try:
        if not request_data.approved and not request_data.feedback.strip():
            return JSONResponse(
                status_code=400,
                content={
                    "success": False,
                    "error": "Please provide revision feedback when rejecting the draft.",
                },
            )

        _assert_thread_access(db, request_data.thread_id, current_user)
        db.rollback()

        result = resume_travel_agent(
            thread_id=request_data.thread_id,
            approved=request_data.approved,
            feedback=request_data.feedback,
        )

        return JSONResponse(
            content={
                "success": True,
                **result,
            }
        )

    except HTTPException as exc:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "success": False,
                "error": exc.detail,
            },
        )
    except Exception as exc:
        print("APPROVAL ERROR:", exc)
        traceback.print_exc()

        return JSONResponse(
            status_code=500,
            content={
                "success": False,
                "error": str(exc),
            },
        )


@app.get("/health")
async def health_check():
    """Return service health status and enabled core agent capabilities."""
    return {
        "status": "ok",
        "message": "TripBuddy AI API is running",
        "features": [
            "supervisor_agent",
            "input_guardrail",
            "human_in_the_loop",
        ],
    }


@app.get("/favicon.ico")
async def favicon():
    """Return empty JSON response for favicon probes."""
    return JSONResponse(content={})


if __name__ == "__main__":
    uvicorn.run(
        "app:app",
        host="127.0.0.1",
        port=8000,
        reload=True,
    )
