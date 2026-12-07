"""Pydantic request and response schemas for TripBuddy SaaS endpoints."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    """User registration payload."""

    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    """User login payload."""

    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class UserPublic(BaseModel):
    """Public user profile returned to authenticated clients."""

    id: str
    name: str
    email: str
    created_at: datetime


class AuthResponse(BaseModel):
    """JWT access token paired with public user metadata."""

    access_token: str
    token_type: str = "bearer"
    user: UserPublic


class ItineraryItemSchema(BaseModel):
    """Interactive day-by-day activity item."""

    id: str = Field(min_length=1, max_length=64)
    day_number: int = Field(ge=1, le=60, default=1)
    day_title: str = Field(default="Day 1", max_length=200)
    title: str = Field(min_length=1, max_length=240)
    description: str = Field(default="", max_length=2000)
    category: str = Field(default="activity", max_length=32)
    completed: bool = False
    order_index: int = Field(ge=0, default=0)


class TripCreateRequest(BaseModel):
    """Structured travel request submitted from the New Trip flow."""

    title: str | None = Field(default=None, max_length=200)
    destination: str = Field(min_length=1, max_length=150)
    origin: str = Field(default="", max_length=150)
    start_date: str = Field(default="", max_length=32)
    end_date: str = Field(default="", max_length=32)
    travelers: int = Field(ge=1, le=50, default=1)
    budget: str = Field(default="", max_length=100)
    preferences: str = Field(default="", max_length=2000)
    message: str | None = Field(default=None, max_length=4000)


class TripUpdateRequest(BaseModel):
    """Partial update payload for renaming a trip or editing its itinerary checklist."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    destination: str | None = Field(default=None, max_length=150)
    origin: str | None = Field(default=None, max_length=150)
    start_date: str | None = Field(default=None, max_length=32)
    end_date: str | None = Field(default=None, max_length=32)
    travelers: int | None = Field(default=None, ge=1, le=50)
    budget: str | None = Field(default=None, max_length=100)
    preferences: str | None = Field(default=None, max_length=2000)
    itinerary_items: list[ItineraryItemSchema] | None = None


class TripApproveRequest(BaseModel):
    """HITL approval or revision feedback for a saved trip draft."""

    approved: bool
    feedback: str = Field(default="", max_length=2000)


class TripResponse(BaseModel):
    """Serialized trip returned by /api/trips endpoints."""

    id: str
    user_id: str
    title: str
    destination: str
    origin: str
    start_date: str
    end_date: str
    travelers: int
    budget: str
    preferences: str
    input_prompt: str
    thread_id: str | None
    status: str
    requires_approval: bool
    result_json: dict[str, Any]
    itinerary_items: list[ItineraryItemSchema]
    created_at: datetime
    updated_at: datetime


class TripSummaryResponse(BaseModel):
    """Lightweight trip summary card returned by GET /api/trips."""

    id: str
    user_id: str
    title: str
    destination: str
    origin: str
    start_date: str
    end_date: str
    travelers: int
    budget: str
    status: str
    requires_approval: bool
    item_count: int
    completed_count: int
    created_at: datetime
    updated_at: datetime
