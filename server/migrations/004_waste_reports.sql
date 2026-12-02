-- =============================================================================
-- Migration: 004_waste_reports.sql
-- Project: SmartWaste — Intelligent Waste Management System (Week 4)
-- Description: Creates the public.waste_reports table, status constraints,
--              Row Level Security (RLS) policies, update trigger, and storage
--              bucket configuration with secure object access policies.
-- =============================================================================

-- 1. Helper Function: Check if the authenticated user has worker privileges
CREATE OR REPLACE FUNCTION public.is_worker()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND (role = 'worker' OR role = 'admin')
  );
$$;

-- 2. Create the waste_reports table
CREATE TABLE IF NOT EXISTS public.waste_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    waste_category VARCHAR(64) NOT NULL CHECK (
        waste_category IN (
            'General Waste',
            'Plastic',
            'Paper',
            'Glass',
            'Metal',
            'Organic Waste',
            'Electronic Waste',
            'Hazardous Waste',
            'Construction Waste',
            'Other'
        )
    ),
    image_path TEXT,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    location_address TEXT NOT NULL,
    ward VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'submitted' CHECK (
        status IN (
            'submitted',
            'acknowledged',
            'assigned',
            'in_progress',
            'resolved',
            'rejected'
        )
    ),
    assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Documentation
COMMENT ON TABLE public.waste_reports IS 'Municipal citizen waste reports with geolocation, evidence photo path, and lifecycle status.';
COMMENT ON COLUMN public.waste_reports.user_id IS 'ID of citizen resident who lodged the complaint.';
COMMENT ON COLUMN public.waste_reports.image_path IS 'Storage object path in waste-reports bucket (e.g. user_id/timestamp-filename.jpg).';
COMMENT ON COLUMN public.waste_reports.assigned_to IS 'ID of collection worker/crew assigned to resolve this report.';

-- 3. Create Performance & Query Indexes
CREATE INDEX IF NOT EXISTS idx_waste_reports_user_id ON public.waste_reports(user_id);
CREATE INDEX IF NOT EXISTS idx_waste_reports_status ON public.waste_reports(status);
CREATE INDEX IF NOT EXISTS idx_waste_reports_category ON public.waste_reports(waste_category);
CREATE INDEX IF NOT EXISTS idx_waste_reports_ward ON public.waste_reports(ward);
CREATE INDEX IF NOT EXISTS idx_waste_reports_created_at ON public.waste_reports(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_waste_reports_assigned_to ON public.waste_reports(assigned_to);

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.waste_reports ENABLE ROW LEVEL SECURITY;

-- 5. Row Level Security Policies for waste_reports

-- (a) SELECT Policies
-- Residents can view their own submitted reports;
-- Workers can view reports in the system;
-- Admins can view all reports.
DROP POLICY IF EXISTS "Residents view own reports" ON public.waste_reports;
CREATE POLICY "Residents view own reports"
    ON public.waste_reports
    FOR SELECT
    TO authenticated
    USING (
        auth.uid() = user_id OR public.is_worker() OR public.is_admin()
    );

-- (b) INSERT Policies
-- Authenticated users can insert their own reports (initial status must be 'submitted')
DROP POLICY IF EXISTS "Authenticated users create own reports" ON public.waste_reports;
CREATE POLICY "Authenticated users create own reports"
    ON public.waste_reports
    FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = user_id AND status = 'submitted'
    );

-- (c) UPDATE Policies
-- Admins can update any report;
-- Workers can update reports (status and notes);
-- Residents cannot update report status once submitted.
DROP POLICY IF EXISTS "Workers and admins update reports" ON public.waste_reports;
CREATE POLICY "Workers and admins update reports"
    ON public.waste_reports
    FOR UPDATE
    TO authenticated
    USING (
        public.is_worker() OR public.is_admin()
    )
    WITH CHECK (
        public.is_worker() OR public.is_admin()
    );

-- (d) DELETE Policies
-- Only administrators can delete reports
DROP POLICY IF EXISTS "Only admins delete reports" ON public.waste_reports;
CREATE POLICY "Only admins delete reports"
    ON public.waste_reports
    FOR DELETE
    TO authenticated
    USING (public.is_admin());

-- 6. Trigger to Prevent Unauthorized Status Escalation & Auto-Update Timestamps
CREATE OR REPLACE FUNCTION public.enforce_waste_report_update_rules()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Check if status is being modified
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        -- Allow status modification ONLY if user has worker/admin role or is service_role
        IF NOT (public.is_worker() OR public.is_admin() OR auth.role() = 'service_role') THEN
            RAISE EXCEPTION 'Access Denied: Citizens cannot alter report lifecycle status.';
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

DROP TRIGGER IF EXISTS trg_enforce_waste_report_updates ON public.waste_reports;
CREATE TRIGGER trg_enforce_waste_report_updates
    BEFORE UPDATE ON public.waste_reports
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_waste_report_update_rules();

-- 7. Supabase Storage Bucket Configuration
-- Create 'waste-reports' storage bucket if it does not already exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'waste-reports',
    'waste-reports',
    true,
    5242880, -- 5 MB limit
    ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']::text[];

-- 8. Storage Object Row Level Security Policies on storage.objects

-- (a) Public Read Policy: Allow anyone (or authenticated) to view report evidence photos
DROP POLICY IF EXISTS "Public read access for waste report images" ON storage.objects;
CREATE POLICY "Public read access for waste report images"
    ON storage.objects
    FOR SELECT
    USING (bucket_id = 'waste-reports');

-- (b) Upload Policy: Authenticated users can upload photos into their own folder (e.g. user_id/filename)
DROP POLICY IF EXISTS "Authenticated users upload waste report photos" ON storage.objects;
CREATE POLICY "Authenticated users upload waste report photos"
    ON storage.objects
    FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'waste-reports'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- (c) Delete/Update Policy: Users can only delete/modify their own uploads or admins can manage
DROP POLICY IF EXISTS "Users can manage own waste report photos" ON storage.objects;
CREATE POLICY "Users can manage own waste report photos"
    ON storage.objects
    FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'waste-reports'
        AND (
            (storage.foldername(name))[1] = auth.uid()::text
            OR public.is_admin()
        )
    );
