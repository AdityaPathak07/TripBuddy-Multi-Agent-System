-- TripBuddy Phase 1 SaaS PostgreSQL Schema Migration
-- Idempotent migration for users, trips, and optional pgvector travel_memories.

CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_users_email ON users (email);

CREATE TABLE IF NOT EXISTS trips (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    destination VARCHAR(150) NOT NULL DEFAULT '',
    origin VARCHAR(150) NOT NULL DEFAULT '',
    start_date VARCHAR(32) NOT NULL DEFAULT '',
    end_date VARCHAR(32) NOT NULL DEFAULT '',
    travelers INTEGER NOT NULL DEFAULT 1,
    budget VARCHAR(100) NOT NULL DEFAULT '',
    preferences TEXT NOT NULL DEFAULT '',
    input_prompt TEXT NOT NULL,
    thread_id VARCHAR(120),
    status VARCHAR(32) NOT NULL DEFAULT 'draft',
    requires_approval BOOLEAN NOT NULL DEFAULT TRUE,
    result_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    itinerary_items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_trips_user_id ON trips (user_id);
CREATE INDEX IF NOT EXISTS ix_trips_thread_id ON trips (thread_id);

-- Optional pgvector semantic memory table (skipped gracefully if extension is absent).
DO $$
BEGIN
    CREATE EXTENSION IF NOT EXISTS vector;
    CREATE TABLE IF NOT EXISTS travel_memories (
        id VARCHAR(36) PRIMARY KEY,
        user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        trip_id VARCHAR(36) REFERENCES trips(id) ON DELETE SET NULL,
        content TEXT NOT NULL,
        embedding vector(1536),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS ix_travel_memories_user_id ON travel_memories (user_id);
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Skipping pgvector setup: %', SQLERRM;
END $$;
