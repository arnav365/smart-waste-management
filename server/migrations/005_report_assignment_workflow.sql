-- =============================================================================
-- Migration: 005_report_assignment_workflow.sql
-- Project: SmartWaste — Intelligent Waste Management System (Worker Assignment)
-- Description: Adds assignment notes and completion notes columns, enforces
--              worker-scoped Row Level Security (RLS) so workers only access their
--              assigned reports, and strengthens the update trigger so only Admins
--              can assign or reassign reports.
-- =============================================================================

-- 1. Add assignment_notes and completion_notes columns to public.waste_reports
ALTER TABLE public.waste_reports
ADD COLUMN IF NOT EXISTS assignment_notes TEXT,
ADD COLUMN IF NOT EXISTS completion_notes TEXT;

COMMENT ON COLUMN public.waste_reports.assignment_notes IS 'Operational instructions provided by administrator upon crew dispatch.';
COMMENT ON COLUMN public.waste_reports.completion_notes IS 'Field resolution remarks recorded by sanitation worker upon clearing grievance.';

-- 2. Ensure foreign key constraint between waste_reports.assigned_to and public.profiles(id)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_waste_reports_assigned_profile'
    ) THEN
        ALTER TABLE public.waste_reports
        ADD CONSTRAINT fk_waste_reports_assigned_profile
        FOREIGN KEY (assigned_to) REFERENCES public.profiles(id) ON DELETE SET NULL;
    END IF;
END $$;

-- 3. Update Row Level Security (RLS) Policies on public.waste_reports
-- Requirement: "Workers must not be able to access or modify reports assigned to other workers."

-- (a) SELECT Policies:
-- - Residents can view their own reports: auth.uid() = user_id
-- - Workers can view ONLY reports assigned to them: (public.is_worker() AND assigned_to = auth.uid())
-- - Admins can view all municipal reports: public.is_admin()
DROP POLICY IF EXISTS "Residents view own reports" ON public.waste_reports;
CREATE POLICY "Residents view own reports"
    ON public.waste_reports
    FOR SELECT
    TO authenticated
    USING (
        auth.uid() = user_id
        OR (public.is_worker() AND assigned_to = auth.uid())
        OR public.is_admin()
    );

-- (b) UPDATE Policies:
-- - Admins can update any report (including status, assignments, and notes)
-- - Workers can update ONLY reports assigned to them (status, notes, completion)
-- - Residents cannot update report status once submitted
DROP POLICY IF EXISTS "Workers and admins update reports" ON public.waste_reports;
CREATE POLICY "Workers and admins update reports"
    ON public.waste_reports
    FOR UPDATE
    TO authenticated
    USING (
        public.is_admin()
        OR (public.is_worker() AND assigned_to = auth.uid())
    )
    WITH CHECK (
        public.is_admin()
        OR (public.is_worker() AND assigned_to = auth.uid())
    );

-- 4. Update the trigger function: Only Admins can modify assigned_to; only assigned worker or Admin can modify status
CREATE OR REPLACE FUNCTION public.enforce_waste_report_update_rules()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Only Admins (or service_role) can assign or reassign reports
    IF NEW.assigned_to IS DISTINCT FROM OLD.assigned_to THEN
        IF NOT (public.is_admin() OR auth.role() = 'service_role') THEN
            RAISE EXCEPTION 'Access Denied: Only municipal administrators can assign or reassign reports.';
        END IF;
    END IF;

    -- Check if status is being modified
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        -- Allow status modification ONLY if user is the assigned worker, an admin, or service_role
        IF NOT (public.is_admin() OR (public.is_worker() AND OLD.assigned_to = auth.uid()) OR auth.role() = 'service_role') THEN
            RAISE EXCEPTION 'Access Denied: You do not have permission to modify this report lifecycle status.';
        END IF;
    END IF;

    -- Prevent modifying the original reporter user_id
    IF NEW.user_id IS DISTINCT FROM OLD.user_id AND NOT (public.is_admin() OR auth.role() = 'service_role') THEN
        RAISE EXCEPTION 'Access Denied: Original report ownership cannot be transferred.';
    END IF;

    NEW.updated_at := timezone('utc'::text, now());
    RETURN NEW;
END;
$$;
