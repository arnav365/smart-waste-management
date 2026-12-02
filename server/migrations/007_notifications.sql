-- =============================================================================
-- Migration: 007_notifications.sql
-- Project: SmartWaste — Intelligent Waste Management System (Week 6)
-- Description: Creates the public.notifications table, foreign keys, indexes,
--              Row Level Security (RLS) policies for user notification isolation,
--              and registers the table for Supabase Realtime pub/sub updates.
-- =============================================================================

-- 1. Create the notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(64) NOT NULL CHECK (
        notification_type IN (
            'report_submitted',
            'report_acknowledged',
            'report_assigned',
            'report_in_progress',
            'report_resolved',
            'report_rejected',
            'worker_assigned',
            'worker_reassigned',
            'assignment_notes_updated',
            'admin_new_report',
            'admin_unassigned_alert',
            'admin_status_update',
            'system'
        )
    ),
    related_report_id UUID REFERENCES public.waste_reports(id) ON DELETE SET NULL,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    read_at TIMESTAMPTZ
);

-- Documentation
COMMENT ON TABLE public.notifications IS 'Audit and real-time alert notifications for residents, collection workers, and municipal admins.';
COMMENT ON COLUMN public.notifications.user_id IS 'Recipient user profile UUID.';
COMMENT ON COLUMN public.notifications.related_report_id IS 'Associated waste grievance report UUID if applicable.';
COMMENT ON COLUMN public.notifications.is_read IS 'Flag indicating whether notification has been reviewed by recipient.';

-- 2. Create High-Performance Query Indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_related_report ON public.notifications(related_report_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_type ON public.notifications(user_id, notification_type);

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- 4. Row Level Security Policies
-- (a) SELECT Policy: Users can strictly view only their own notifications
DROP POLICY IF EXISTS "Users view own notifications" ON public.notifications;
CREATE POLICY "Users view own notifications"
    ON public.notifications
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- (b) UPDATE Policy: Users can only update their own notifications (e.g. mark as read)
DROP POLICY IF EXISTS "Users update own notifications" ON public.notifications;
CREATE POLICY "Users update own notifications"
    ON public.notifications
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- (c) DELETE Policy: Users can only delete their own notifications
DROP POLICY IF EXISTS "Users delete own notifications" ON public.notifications;
CREATE POLICY "Users delete own notifications"
    ON public.notifications
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- (d) INSERT Policy: Authenticated users can insert notifications (e.g. reporting grievance triggers notification,
--     admin assignment triggers worker notification, worker status change triggers resident notification)
DROP POLICY IF EXISTS "Authenticated users insert notifications" ON public.notifications;
CREATE POLICY "Authenticated users insert notifications"
    ON public.notifications
    FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- 5. Enable Supabase Realtime Replication for public.notifications
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
    ) THEN
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
        END IF;
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        NULL;
END $$;
