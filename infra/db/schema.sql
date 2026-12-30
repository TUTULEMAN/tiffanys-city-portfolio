-- Tiffany's City: Postgres + pgvector Schema (Phase 1+)
-- Safe to run repeatedly (CREATE ... IF NOT EXISTS).
-- Run against Supabase, Neon, or self-hosted Postgres 15+ with pgvector installed.

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Residents & avatars (replaces browser localStorage tiffanys-city.avatars.v1)
CREATE TABLE IF NOT EXISTS residents (
  id              TEXT PRIMARY KEY,
  owner_user_id   TEXT,
  display_name    TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 48),
  region          TEXT NOT NULL DEFAULT 'living' CHECK (region IN ('downtown', 'living')),
  district        TEXT NOT NULL DEFAULT 'residential',
  home_plot_id    TEXT,
  stage           TEXT NOT NULL DEFAULT 'baby',
  design_json     JSONB NOT NULL DEFAULT '{}'::jsonb,
  interests_json  JSONB NOT NULL DEFAULT '[]'::jsonb,
  morale          INTEGER NOT NULL DEFAULT 50 CHECK (morale BETWEEN 0 AND 100),
  last_seen_ms    BIGINT,
  status          TEXT NOT NULL DEFAULT 'away' CHECK (status IN ('awake', 'away')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_residents_region ON residents (region);
CREATE INDEX IF NOT EXISTS idx_residents_owner ON residents (owner_user_id);

-- Append-only verified events ledger (never mutate rows in place; self-reports score 0)
CREATE TABLE IF NOT EXISTS events (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id     TEXT REFERENCES residents(id) ON DELETE SET NULL,
  event_type      TEXT NOT NULL,
  tier            TEXT NOT NULL DEFAULT 'self' CHECK (tier IN ('self', 'checker', 'system')),
  accepted        BOOLEAN NOT NULL DEFAULT FALSE,
  points          INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0),
  proof_sha256    TEXT,
  payload_json    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_created_at ON events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_resident ON events (resident_id, created_at DESC);

-- City & market snapshots (periodic writes from Tier 0 CPU worker)
CREATE TABLE IF NOT EXISTS city_snapshots (
  id              BIGSERIAL PRIMARY KEY,
  city_id         TEXT NOT NULL DEFAULT 'tiffanys-city',
  snapshot_json   JSONB NOT NULL,
  saved_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_city_snapshots_latest ON city_snapshots (city_id, saved_at DESC);

-- Library knowledge lemmas with pgvector embeddings for semantic lookup
CREATE TABLE IF NOT EXISTS library_lemmas (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title           TEXT NOT NULL,
  body            TEXT NOT NULL,
  author_id       TEXT REFERENCES residents(id) ON DELETE SET NULL,
  proof_sha256    TEXT,
  verified        BOOLEAN NOT NULL DEFAULT FALSE,
  embedding       vector(1536),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_library_lemmas_verified ON library_lemmas (verified, created_at DESC);

-- Artifact metadata (raw blobs live in Cloudflare R2 with zero egress)
CREATE TABLE IF NOT EXISTS artifacts (
  artifact_id     TEXT PRIMARY KEY,
  resident_id     TEXT REFERENCES residents(id) ON DELETE SET NULL,
  r2_key          TEXT NOT NULL,
  sha256          TEXT,
  size_bytes      BIGINT NOT NULL DEFAULT 0,
  meta_json       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- BYO volunteer device public keys (revokable instantly)
CREATE TABLE IF NOT EXISTS device_keys (
  device_id       TEXT PRIMARY KEY,
  owner_user_id   TEXT NOT NULL,
  public_key_pem  TEXT NOT NULL,
  revoked         BOOLEAN NOT NULL DEFAULT FALSE,
  last_seen_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Daily Tier 2 spend guard (hard ceiling before calling frontier LLM APIs)
CREATE TABLE IF NOT EXISTS budget_usage (
  usage_date      DATE PRIMARY KEY,
  spend_usd       NUMERIC(10, 4) NOT NULL DEFAULT 0,
  call_count      INTEGER NOT NULL DEFAULT 0,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
