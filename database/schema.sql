-- DomainFlow PostgreSQL / Supabase Schema
-- Run this script in the Supabase SQL Editor or via psql to initialize the database.

-- Enable pgcrypto for UUID generation if not already enabled
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. DNS Queries Log
CREATE TABLE IF NOT EXISTS dns_queries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    domain VARCHAR(255) NOT NULL,
    record_type VARCHAR(10) NOT NULL CHECK (record_type IN ('A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'SOA', 'PTR')),
    resolved_value TEXT,
    response_status VARCHAR(32) NOT NULL,
    latency_ms DOUBLE PRECISION NOT NULL CHECK (latency_ms >= 0),
    cache_status VARCHAR(16) NOT NULL DEFAULT 'MISS' CHECK (cache_status IN ('HIT', 'MISS', 'BYPASS', 'N/A')),
    source_type VARCHAR(16) NOT NULL CHECK (source_type IN ('real', 'simulated')),
    resolver_used VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dns_queries_created_at ON dns_queries (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dns_queries_domain ON dns_queries (domain);
CREATE INDEX IF NOT EXISTS idx_dns_queries_record_type ON dns_queries (record_type);
CREATE INDEX IF NOT EXISTS idx_dns_queries_source_type ON dns_queries (source_type);

-- 2. DNS Cache Entries
CREATE TABLE IF NOT EXISTS dns_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    domain VARCHAR(255) NOT NULL,
    record_type VARCHAR(10) NOT NULL CHECK (record_type IN ('A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'SOA', 'PTR')),
    response_data JSONB NOT NULL,
    ttl_seconds INTEGER NOT NULL CHECK (ttl_seconds >= 0),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_dns_cache_domain_type UNIQUE (domain, record_type)
);

CREATE INDEX IF NOT EXISTS idx_dns_cache_expires_at ON dns_cache (expires_at);
CREATE INDEX IF NOT EXISTS idx_dns_cache_lookup ON dns_cache (domain, record_type);

-- 3. Simulation Sessions
CREATE TABLE IF NOT EXISTS simulation_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    domain VARCHAR(255) NOT NULL,
    resolution_mode VARCHAR(16) NOT NULL CHECK (resolution_mode IN ('recursive', 'iterative')),
    simulation_status VARCHAR(24) NOT NULL DEFAULT 'completed',
    simulation_data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_simulation_sessions_created_at ON simulation_sessions (created_at DESC);

-- 4. Application Settings
CREATE TABLE IF NOT EXISTS application_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    setting_key VARCHAR(64) NOT NULL UNIQUE,
    setting_value JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed default application settings safely (no sensitive credentials)
INSERT INTO application_settings (setting_key, setting_value)
VALUES
    ('dns_resolver', '"8.8.8.8"'::jsonb),
    ('default_record_type', '"A"'::jsonb),
    ('cache_ttl_override', 'null'::jsonb),
    ('cache_enabled', 'true'::jsonb),
    ('simulation_speed_ms', '900'::jsonb)
ON CONFLICT (setting_key) DO NOTHING;

-- Row Level Security (RLS)
-- Note: Backend connects via privileged PostgreSQL connection or service role.
-- Enable RLS to protect tables from unauthorized direct client writes.
ALTER TABLE dns_queries ENABLE ROW LEVEL SECURITY;
ALTER TABLE dns_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE simulation_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE application_settings ENABLE ROW LEVEL SECURITY;

-- Read-only policies for anon/authenticated Supabase clients (optional frontend reads)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'dns_queries' AND policyname = 'Allow public read on dns_queries'
    ) THEN
        CREATE POLICY "Allow public read on dns_queries" ON dns_queries FOR SELECT USING (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'dns_cache' AND policyname = 'Allow public read on dns_cache'
    ) THEN
        CREATE POLICY "Allow public read on dns_cache" ON dns_cache FOR SELECT USING (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'simulation_sessions' AND policyname = 'Allow public read on simulation_sessions'
    ) THEN
        CREATE POLICY "Allow public read on simulation_sessions" ON simulation_sessions FOR SELECT USING (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'application_settings' AND policyname = 'Allow public read on application_settings'
    ) THEN
        CREATE POLICY "Allow public read on application_settings" ON application_settings FOR SELECT USING (true);
    END IF;
END $$;
