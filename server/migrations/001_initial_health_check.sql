-- =============================================================================
-- Migration: 001_initial_health_check.sql
-- Project: SmartWaste — Intelligent Waste Management System
-- Description: Creates a non-sensitive health-check table with Row Level Security (RLS)
--              used by the backend to verify Supabase PostgreSQL connectivity.
-- =============================================================================

-- 1. Create the system health check table
CREATE TABLE IF NOT EXISTS public.system_health (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_name VARCHAR(64) NOT NULL UNIQUE,
    status VARCHAR(32) NOT NULL DEFAULT 'operational',
    version VARCHAR(32) NOT NULL DEFAULT '0.1.0',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Add table and column documentation
COMMENT ON TABLE public.system_health IS 'Non-sensitive system health status used for automated connectivity checks.';
COMMENT ON COLUMN public.system_health.service_name IS 'Identifier of the microservice or subsystem.';
COMMENT ON COLUMN public.system_health.status IS 'Health state, e.g., operational, degraded.';
COMMENT ON COLUMN public.system_health.version IS 'Current schema/application version.';

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.system_health ENABLE ROW LEVEL SECURITY;

-- 4. Minimal Read Policy: Allow SELECT access for anon and authenticated clients
-- Note: No INSERT, UPDATE, or DELETE policies are granted to anon/public users.
DROP POLICY IF EXISTS "Allow public read access to system_health" ON public.system_health;

CREATE POLICY "Allow public read access to system_health"
    ON public.system_health
    FOR SELECT
    TO anon, authenticated
    USING (true);

-- 5. Seed initial health check baseline record
INSERT INTO public.system_health (service_name, status, version)
VALUES ('smartwaste-core', 'operational', '0.1.0')
ON CONFLICT (service_name) DO UPDATE
SET status = EXCLUDED.status,
    version = EXCLUDED.version,
    updated_at = timezone('utc'::text, now());

