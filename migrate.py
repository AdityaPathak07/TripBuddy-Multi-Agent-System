"""CLI and startup helper to initialize TripBuddy database schemas."""

from __future__ import annotations

from db import engine, init_db


def main() -> None:
    """Run database table creation and PostgreSQL migrations."""
    init_db(engine)
    print(f"Database initialized successfully on dialect '{engine.dialect.name}'.")


if __name__ == "__main__":
    main()
