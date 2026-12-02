-- =============================================================================
-- Migration: 006_analytics_indexes.sql
-- Project: SmartWaste — Intelligent Waste Management System (Week 5 Analytics)
-- Description: Creates compound and multi-column indexes on public.waste_reports
--              to optimize high-frequency analytical queries, time-series aggregations,
--              ward performance lookups, and worker workload calculations.
-- =============================================================================

-- 1. Optimize time-series and status trend queries
CREATE INDEX IF NOT EXISTS idx_waste_reports_analytics_time_status 
ON public.waste_reports(created_at DESC, status);

-- 2. Optimize ward density and resolution aggregations
CREATE INDEX IF NOT EXISTS idx_waste_reports_ward_status 
ON public.waste_reports(ward, status);

-- 3. Optimize worker active task and resolution performance queries
CREATE INDEX IF NOT EXISTS idx_waste_reports_worker_status 
ON public.waste_reports(assigned_to, status);

-- 4. Optimize waste category breakdown queries
CREATE INDEX IF NOT EXISTS idx_waste_reports_cat_status 
ON public.waste_reports(waste_category, status);

COMMENT ON INDEX idx_waste_reports_analytics_time_status IS 'Optimizes administrative time-series analytics and trend charts.';
COMMENT ON INDEX idx_waste_reports_ward_status IS 'Accelerates municipal ward grievance density and backlog calculations.';
COMMENT ON INDEX idx_waste_reports_worker_status IS 'Accelerates worker task workload and resolution rate calculations.';
