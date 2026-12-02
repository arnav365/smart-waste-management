-- =============================================================================
-- Migration: 009_duplicate_detection.sql
-- Project: SmartWaste — Intelligent Waste Management System (Week 7.4)
-- Description: Adds spatial/category lookup indexes on public.waste_reports and
--              creates public.duplicate_reviews with strict Admin-only RLS for
--              auditing duplicate waste report pairs without merging/deleting.
-- =============================================================================

-- 1. Spatial & Recency Indexes on public.waste_reports
-- Enables fast bounding-box coordinate pre-filtering and recent category lookups
CREATE INDEX IF NOT EXISTS idx_waste_reports_geo_coords
ON public.waste_reports(latitude, longitude);

CREATE INDEX IF NOT EXISTS idx_waste_reports_cat_created
ON public.waste_reports(waste_category, created_at DESC);

COMMENT ON INDEX idx_waste_reports_geo_coords IS 'Accelerates geospatial bounding-box queries for duplicate report detection.';
COMMENT ON INDEX idx_waste_reports_cat_created IS 'Optimizes recent category-scoped duplicate candidate lookups.';

-- 2. Admin Duplicate Review Audit Table
CREATE TABLE IF NOT EXISTS public.duplicate_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id_1 UUID NOT NULL REFERENCES public.waste_reports(id) ON DELETE CASCADE,
    report_id_2 UUID NOT NULL REFERENCES public.waste_reports(id) ON DELETE CASCADE,
    similarity_score DOUBLE PRECISION NOT NULL CHECK (similarity_score >= 0 AND similarity_score <= 1),
    distance_meters DOUBLE PRECISION,
    match_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
    review_status VARCHAR(32) NOT NULL DEFAULT 'pending' CHECK (
        review_status IN ('pending', 'duplicate', 'not_duplicate')
    ),
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_duplicate_pair_order CHECK (report_id_1 < report_id_2),
    CONSTRAINT uq_duplicate_pair UNIQUE (report_id_1, report_id_2)
);

COMMENT ON TABLE public.duplicate_reviews IS 'Stores administrator decisions (duplicate / not_duplicate) for potentially duplicate report pairs.';
COMMENT ON COLUMN public.duplicate_reviews.report_id_1 IS 'Lower UUID of the compared report pair (canonical ordering).';
COMMENT ON COLUMN public.duplicate_reviews.report_id_2 IS 'Higher UUID of the compared report pair (canonical ordering).';
COMMENT ON COLUMN public.duplicate_reviews.reviewed_by IS 'Administrator auth.users UUID who recorded the review decision.';

-- 3. Indexes on duplicate_reviews
CREATE INDEX IF NOT EXISTS idx_duplicate_reviews_status
ON public.duplicate_reviews(review_status, updated_at DESC);

-- 4. Enable Row Level Security (Admin-only access)
ALTER TABLE public.duplicate_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage duplicate reviews" ON public.duplicate_reviews;
CREATE POLICY "Admins manage duplicate reviews"
    ON public.duplicate_reviews
    FOR ALL
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- 5. Automatic updated_at Trigger
CREATE OR REPLACE FUNCTION public.update_duplicate_reviews_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_duplicate_reviews_updated_at ON public.duplicate_reviews;
CREATE TRIGGER trg_duplicate_reviews_updated_at
    BEFORE UPDATE ON public.duplicate_reviews
    FOR EACH ROW
    EXECUTE FUNCTION public.update_duplicate_reviews_timestamp();
