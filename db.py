"""Database configuration, session management, and migration helpers."""

from __future__ import annotations

import os
from collections.abc import Generator
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


def normalize_database_url(raw_url: str | None = None) -> str:
    """Normalize DATABASE_URL for SQLAlchemy with psycopg3 or local SQLite fallback."""
    url = (raw_url if raw_url is not None else os.getenv("DATABASE_URL", "")).strip()

    if not url:
        default_sqlite = (BASE_DIR / "tripbuddy_local.db").as_posix()
        return f"sqlite:///{default_sqlite}"

    if url.startswith("postgres://"):
        url = "postgresql+psycopg://" + url[len("postgres://") :]
    elif url.startswith("postgresql://") and not url.startswith("postgresql+"):
        url = "postgresql+psycopg://" + url[len("postgresql://") :]

    if url.startswith("postgresql+psycopg://") and "sslmode=" not in url:
        is_local = any(host in url for host in ("localhost", "127.0.0.1", "@postgres:"))
        if not is_local:
            separator = "&" if "?" in url else "?"
            url = f"{url}{separator}sslmode=require"

    return url


def _build_engine(database_url: str | None = None) -> Engine:
    resolved_url = normalize_database_url(database_url)
    connect_args: dict[str, object] = {}
    if resolved_url.startswith("sqlite"):
        connect_args["check_same_thread"] = False

    return create_engine(
        resolved_url,
        pool_pre_ping=True,
        connect_args=connect_args,
    )


engine: Engine = _build_engine()
SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
)


def configure_database(database_url: str) -> Engine:
    """Reconfigure the active database engine and session factory (used in tests/CLI)."""
    global engine, SessionLocal
    engine = _build_engine(database_url)
    SessionLocal = sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )
    return engine


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db(target_engine: Engine | None = None) -> None:
    """Create application tables and apply PostgreSQL pgvector extensions when supported."""
    import models  # noqa: F401 - register ORM models on Base.metadata

    active_engine = target_engine or engine
    Base.metadata.create_all(bind=active_engine)

    if active_engine.dialect.name == "postgresql":
        _ensure_pgvector_table(active_engine)


def _ensure_pgvector_table(active_engine: Engine) -> None:
    """Enable pgvector and create travel_memories when supported by the PostgreSQL host."""
    try:
        with active_engine.begin() as conn:
            conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
            conn.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS travel_memories (
                        id VARCHAR(36) PRIMARY KEY,
                        user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        trip_id VARCHAR(36) REFERENCES trips(id) ON DELETE SET NULL,
                        content TEXT NOT NULL,
                        embedding vector(1536),
                        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    );
                    """
                )
            )
            conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_travel_memories_user_id "
                    "ON travel_memories (user_id);"
                )
            )
    except Exception as exc:
        print(f"Skipping pgvector setup (extension unavailable): {exc}")
