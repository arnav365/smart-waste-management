-- =============================================================================
-- Migration: 002_user_profiles_and_rbac.sql
-- Project: SmartWaste — Intelligent Waste Management System
-- Description: Creates the public.profiles table, implements Role-Based Access
--              Control (RBAC), Row Level Security (RLS) policies, and database
--              triggers to enforce role security and auto-provision profiles.
-- =============================================================================

-- 1. Create public.profiles table linked to auth.users
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name VARCHAR(128),
    email VARCHAR(255) NOT NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'resident' CHECK (role IN ('resident', 'worker', 'admin')),
    phone VARCHAR(32),
    ward VARCHAR(64),
    address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Documentation
COMMENT ON TABLE public.profiles IS 'User profile attributes and RBAC roles linked to Supabase auth.users.';
COMMENT ON COLUMN public.profiles.id IS 'References auth.users(id) with cascading deletion.';
COMMENT ON COLUMN public.profiles.role IS 'User access tier: resident, worker, or admin.';

-- Index on email and role for fast lookups
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 3. Security Helper: Check if current authenticated user is an admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- 4. RLS Policies for public.profiles

-- (a) SELECT: Users can read their own profile, or admins can read all profiles
DROP POLICY IF EXISTS "Users can view own profile or admins view all" ON public.profiles;
CREATE POLICY "Users can view own profile or admins view all"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (
        auth.uid() = id OR public.is_admin()
    );

-- Also allow anon read on system health checks or profile verification where needed
DROP POLICY IF EXISTS "Anon read profiles disallowed" ON public.profiles;

-- (b) UPDATE: Users can update their own profile details
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id OR public.is_admin())
    WITH CHECK (auth.uid() = id OR public.is_admin());

-- (c) INSERT: Handled by database trigger or service role
DROP POLICY IF EXISTS "Service role and triggers manage profile insert" ON public.profiles;
CREATE POLICY "Service role and triggers manage profile insert"
    ON public.profiles
    FOR INSERT
    TO authenticated, anon, service_role
    WITH CHECK (auth.uid() = id OR auth.role() = 'service_role');

-- 5. Trigger to prevent unauthorized role escalation
-- Users must NOT be able to promote themselves to admin or change their role.
CREATE OR REPLACE FUNCTION public.prevent_unauthorized_role_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Check if the role column is being modified
    IF NEW.role IS DISTINCT FROM OLD.role THEN
        -- Allow change ONLY if user is already an admin OR executed via service_role
        IF NOT (public.is_admin() OR auth.role() = 'service_role') THEN
            RAISE EXCEPTION 'Access Denied: Self-promotion and role modification are forbidden.';
        END IF;
    END IF;
    
    NEW.updated_at := timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_change ON public.profiles;
CREATE TRIGGER trg_prevent_role_change
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_unauthorized_role_change();

-- 6. Trigger to automatically provision public.profiles upon auth.users signup
-- Crucial Security Rule: Any public signup requesting 'admin' role is demoted to 'resident'.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    requested_role TEXT;
    assigned_role VARCHAR(32);
    meta_full_name TEXT;
    meta_phone TEXT;
    meta_ward TEXT;
    meta_address TEXT;
BEGIN
    -- Extract requested role from user metadata
    requested_role := LOWER(COALESCE(NEW.raw_user_meta_data->>'role', 'resident'));
    meta_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1));
    meta_phone := NEW.raw_user_meta_data->>'phone';
    meta_ward := NEW.raw_user_meta_data->>'ward';
    meta_address := NEW.raw_user_meta_data->>'address';

    -- Security Guard: Admin role cannot be self-assigned via public signup
    IF requested_role = 'worker' THEN
        assigned_role := 'worker';
    ELSIF requested_role = 'admin' THEN
        -- Demote attempted admin signup to resident for safety
        assigned_role := 'resident';
    ELSE
        assigned_role := 'resident';
    END IF;

    -- Upsert profile record
    INSERT INTO public.profiles (
        id,
        full_name,
        email,
        role,
        phone,
        ward,
        address,
        created_at,
        updated_at
    )
    VALUES (
        NEW.id,
        meta_full_name,
        NEW.email,
        assigned_role,
        meta_phone,
        meta_ward,
        meta_address,
        timezone('utc'::text, now()),
        timezone('utc'::text, now())
    )
    ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(public.profiles.full_name, EXCLUDED.full_name),
        updated_at = timezone('utc'::text, now());

    RETURN NEW;
END;
$$;

-- Attach trigger to auth.users table
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

