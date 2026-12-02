-- =============================================================================
-- Migration: 003_seed_demo_accounts.sql
-- Project: SmartWaste — Intelligent Waste Management System
-- Description: Complete fix and setup for SmartWaste demo accounts.
--
-- ROOT CAUSE RESOLUTION:
--   Resolves "Database error querying schema" (HTTP 500) by:
--   1. Healing all NULL token and string columns in auth.users to empty strings ('').
--      (Supabase GoTrue Go server crashes with "converting NULL to string is unsupported"
--       when any of these columns contain database NULL values).
--   2. Ensuring corresponding auth.identities records exist for password logins.
--   3. Explicitly assigning verified RBAC roles in public.profiles.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1. HEAL: Replace NULL string/token columns in auth.users with empty strings ('')
UPDATE auth.users
SET 
    confirmation_token          = COALESCE(confirmation_token, ''),
    recovery_token              = COALESCE(recovery_token, ''),
    email_change_token_new      = COALESCE(email_change_token_new, ''),
    email_change                = COALESCE(email_change, ''),
    email_change_token_current  = COALESCE(email_change_token_current, ''),
    phone_change                = COALESCE(phone_change, ''),
    phone_change_token          = COALESCE(phone_change_token, ''),
    reauthentication_token      = COALESCE(reauthentication_token, ''),
    email_change_confirm_status = COALESCE(email_change_confirm_status, 0),
    is_super_admin              = COALESCE(is_super_admin, false),
    is_sso_user                 = COALESCE(is_sso_user, false),
    is_anonymous                = COALESCE(is_anonymous, false)
WHERE 
    confirmation_token IS NULL
    OR recovery_token IS NULL
    OR email_change_token_new IS NULL
    OR email_change IS NULL
    OR email_change_token_current IS NULL
    OR phone_change IS NULL
    OR phone_change_token IS NULL
    OR reauthentication_token IS NULL
    OR email_change_confirm_status IS NULL
    OR is_super_admin IS NULL
    OR is_sso_user IS NULL
    OR is_anonymous IS NULL;

-- 2. ENSURE/CREATE USERS: Ensure the 3 demo users exist in auth.users with valid bcrypt hashes
DO $$
DECLARE
    v_resident_id UUID := gen_random_uuid();
    v_worker_id   UUID := gen_random_uuid();
    v_admin_id    UUID := gen_random_uuid();
BEGIN
    -- Resident Demo Account
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'resident@smartwaste.demo') THEN
        INSERT INTO auth.users (
            instance_id, id, aud, role, email, encrypted_password,
            email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
            created_at, updated_at, confirmation_token, recovery_token,
            email_change_token_new, email_change, email_change_token_current,
            phone_change, phone_change_token, reauthentication_token,
            email_change_confirm_status, is_super_admin, is_sso_user, is_anonymous
        ) VALUES (
            '00000000-0000-0000-0000-000000000000', v_resident_id, 'authenticated', 'authenticated',
            'resident@smartwaste.demo', extensions.crypt('Resident@123', extensions.gen_salt('bf')),
            now(), '{"provider":"email","providers":["email"]}'::jsonb,
            '{"full_name":"Demo Citizen Resident","role":"resident","ward":"Ward 12 — Central","phone":"+91 98765 00001"}'::jsonb,
            now(), now(), '', '', '', '', '', '', '', '', 0, false, false, false
        );
    ELSE
        UPDATE auth.users
        SET encrypted_password = extensions.crypt('Resident@123', extensions.gen_salt('bf')),
            email_confirmed_at = COALESCE(email_confirmed_at, now()),
            updated_at = now()
        WHERE email = 'resident@smartwaste.demo';
    END IF;

    -- Worker Demo Account
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'worker@smartwaste.demo') THEN
        INSERT INTO auth.users (
            instance_id, id, aud, role, email, encrypted_password,
            email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
            created_at, updated_at, confirmation_token, recovery_token,
            email_change_token_new, email_change, email_change_token_current,
            phone_change, phone_change_token, reauthentication_token,
            email_change_confirm_status, is_super_admin, is_sso_user, is_anonymous
        ) VALUES (
            '00000000-0000-0000-0000-000000000000', v_worker_id, 'authenticated', 'authenticated',
            'worker@smartwaste.demo', extensions.crypt('Worker@123', extensions.gen_salt('bf')),
            now(), '{"provider":"email","providers":["email"]}'::jsonb,
            '{"full_name":"Demo Collection Specialist","role":"worker","ward":"Ward 12 — Central","phone":"+91 98765 00002"}'::jsonb,
            now(), now(), '', '', '', '', '', '', '', '', 0, false, false, false
        );
    ELSE
        UPDATE auth.users
        SET encrypted_password = extensions.crypt('Worker@123', extensions.gen_salt('bf')),
            email_confirmed_at = COALESCE(email_confirmed_at, now()),
            updated_at = now()
        WHERE email = 'worker@smartwaste.demo';
    END IF;

    -- Admin Demo Account
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'admin@smartwaste.demo') THEN
        INSERT INTO auth.users (
            instance_id, id, aud, role, email, encrypted_password,
            email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
            created_at, updated_at, confirmation_token, recovery_token,
            email_change_token_new, email_change, email_change_token_current,
            phone_change, phone_change_token, reauthentication_token,
            email_change_confirm_status, is_super_admin, is_sso_user, is_anonymous
        ) VALUES (
            '00000000-0000-0000-0000-000000000000', v_admin_id, 'authenticated', 'authenticated',
            'admin@smartwaste.demo', extensions.crypt('Admin@123', extensions.gen_salt('bf')),
            now(), '{"provider":"email","providers":["email"]}'::jsonb,
            '{"full_name":"Demo Municipal Administrator","role":"admin","ward":"City Headquarters","phone":"+91 98765 00003"}'::jsonb,
            now(), now(), '', '', '', '', '', '', '', '', 0, false, false, false
        );
    ELSE
        UPDATE auth.users
        SET encrypted_password = extensions.crypt('Admin@123', extensions.gen_salt('bf')),
            email_confirmed_at = COALESCE(email_confirmed_at, now()),
            updated_at = now()
        WHERE email = 'admin@smartwaste.demo';
    END IF;
END $$;

-- 3. ENSURE IDENTITIES: Provision auth.identities records so GoTrue recognizes email provider login
INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
)
SELECT 
    u.id,
    u.id,
    format('{"sub": "%s", "email": "%s"}', u.id::text, u.email)::jsonb,
    'email',
    u.id::text,
    now(),
    now(),
    now()
FROM auth.users u
WHERE u.email IN (
    'resident@smartwaste.demo',
    'worker@smartwaste.demo',
    'admin@smartwaste.demo'
)
AND NOT EXISTS (
    SELECT 1 FROM auth.identities i 
    WHERE i.user_id = u.id AND i.provider = 'email'
);

-- 4. RBAC PROFILES: Ensure public.profiles reflects verified roles
INSERT INTO public.profiles (id, email, full_name, role, phone, ward, address, updated_at)
SELECT u.id, u.email, 'Demo Citizen Resident', 'resident', '+91 98765 00001', 'Ward 12 — Central', '402 Green Meadows, Ward 12', now()
FROM auth.users u WHERE u.email = 'resident@smartwaste.demo'
ON CONFLICT (id) DO UPDATE
SET role = 'resident',
    full_name = 'Demo Citizen Resident',
    updated_at = timezone('utc'::text, now());

INSERT INTO public.profiles (id, email, full_name, role, phone, ward, address, updated_at)
SELECT u.id, u.email, 'Demo Collection Specialist', 'worker', '+91 98765 00002', 'Ward 12 — Central', 'Central Sanitation Depot, Crew Unit 4', now()
FROM auth.users u WHERE u.email = 'worker@smartwaste.demo'
ON CONFLICT (id) DO UPDATE
SET role = 'worker',
    full_name = 'Demo Collection Specialist',
    updated_at = timezone('utc'::text, now());

INSERT INTO public.profiles (id, email, full_name, role, phone, ward, address, updated_at)
SELECT u.id, u.email, 'Demo Municipal Administrator', 'admin', '+91 98765 00003', 'City Headquarters', 'Municipal Civic Center, Room 301', now()
FROM auth.users u WHERE u.email = 'admin@smartwaste.demo'
ON CONFLICT (id) DO UPDATE
SET role = 'admin',
    full_name = 'Demo Municipal Administrator',
    updated_at = timezone('utc'::text, now());

-- 5. VERIFICATION: Display confirmed profiles and active roles
SELECT 
    p.id,
    p.email,
    p.full_name,
    p.role,
    p.ward,
    p.updated_at
FROM public.profiles p
WHERE p.email IN (
    'resident@smartwaste.demo',
    'worker@smartwaste.demo',
    'admin@smartwaste.demo'
)
ORDER BY 
    CASE p.role
        WHEN 'admin' THEN 1
        WHEN 'worker' THEN 2
        WHEN 'resident' THEN 3
        ELSE 4
    END;
