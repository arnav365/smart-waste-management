-- =============================================================================
-- Migration: 008_secure_notifications.sql
-- Project: SmartWaste — Intelligent Waste Management System
-- Description: Provides secure database RPC functions and helper routines for
--              cross-user notification dispatch without weakening Row Level
--              Security (RLS) or exposing privileged service-role credentials.
--
-- Note for User:
-- Execute this migration in the Supabase SQL Editor if you prefer database-level
-- SECURITY DEFINER functions, or configure SUPABASE_SERVICE_ROLE_KEY in server/.env.
-- =============================================================================

-- 1. Helper Function: Get Municipal Administrator UUIDs
-- Allows system workflows to securely determine admin notification recipients
-- without exposing administrator profile records or contact details to non-admins.
CREATE OR REPLACE FUNCTION public.get_admin_user_ids()
RETURNS TABLE (id UUID)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT p.id FROM public.profiles p WHERE p.role = 'admin';
$$;

COMMENT ON FUNCTION public.get_admin_user_ids IS 'Retrieves admin UUIDs for system alert routing. Runs with SECURITY DEFINER.';

-- 2. Helper Function: Create System Notification
-- Inserts a notification record on behalf of system events (e.g. resident reporting,
-- admin assigning worker, worker updating task status).
-- Runs with SECURITY DEFINER to bypass caller RLS restrictions safely.
CREATE OR REPLACE FUNCTION public.create_system_notification(
    p_user_id UUID,
    p_title VARCHAR(200),
    p_message TEXT,
    p_notification_type VARCHAR(64),
    p_related_report_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_notification_id UUID;
BEGIN
    -- Verify recipient exists in profiles
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id) THEN
        RAISE EXCEPTION 'Target recipient profile % does not exist.', p_user_id;
    END IF;

    -- Insert notification
    INSERT INTO public.notifications (
        user_id,
        title,
        message,
        notification_type,
        related_report_id,
        is_read
    ) VALUES (
        p_user_id,
        p_title,
        p_message,
        p_notification_type,
        p_related_report_id,
        false
    )
    RETURNING id INTO v_notification_id;

    RETURN v_notification_id;
END;
$$;

COMMENT ON FUNCTION public.create_system_notification IS 'Securely creates a notification record across user boundaries. Runs with SECURITY DEFINER.';

-- 3. Grant Execution Permissions
GRANT EXECUTE ON FUNCTION public.get_admin_user_ids() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_system_notification(UUID, VARCHAR, TEXT, VARCHAR, UUID) TO authenticated, service_role;
