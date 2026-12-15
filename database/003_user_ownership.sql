-- DomainFlow Migration 003: User Ownership & Per-User Isolation
-- Run this script after database/schema.sql and database/002_auth_users.sql.

-- 1. Associate DNS queries with the owning user
ALTER TABLE dns_queries
    ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users (id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_dns_queries_user_id ON dns_queries (user_id);

-- 2. Associate simulation sessions with the owning user
ALTER TABLE simulation_sessions
    ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users (id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_simulation_sessions_user_id ON simulation_sessions (user_id);

-- 3. Scope application settings per user
ALTER TABLE application_settings
    ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users (id) ON DELETE CASCADE;

ALTER TABLE application_settings
    DROP CONSTRAINT IF EXISTS application_settings_setting_key_key;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_application_settings_user_key'
    ) THEN
        ALTER TABLE application_settings
            ADD CONSTRAINT uq_application_settings_user_key UNIQUE (user_id, setting_key);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_application_settings_user_id ON application_settings (user_id);

-- 4. Tighten RLS policies on dns_queries, simulation_sessions, and application_settings
-- Backend accesses tables through its privileged PostgreSQL connection;
-- disallow unauthenticated/public direct reads of user-owned data.
DROP POLICY IF EXISTS "Allow public read on dns_queries" ON dns_queries;
DROP POLICY IF EXISTS "Allow public read on simulation_sessions" ON simulation_sessions;
DROP POLICY IF EXISTS "Allow public read on application_settings" ON application_settings;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'dns_queries' AND policyname = 'Deny anon access to dns_queries'
    ) THEN
        CREATE POLICY "Deny anon access to dns_queries" ON dns_queries FOR ALL USING (false);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'simulation_sessions' AND policyname = 'Deny anon access to simulation_sessions'
    ) THEN
        CREATE POLICY "Deny anon access to simulation_sessions" ON simulation_sessions FOR ALL USING (false);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE tablename = 'application_settings' AND policyname = 'Deny anon access to application_settings'
    ) THEN
        CREATE POLICY "Deny anon access to application_settings" ON application_settings FOR ALL USING (false);
    END IF;
END $$;
