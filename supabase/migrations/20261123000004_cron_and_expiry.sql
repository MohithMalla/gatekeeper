-- ====================================================================
-- GATEKEEPER DATABASE SCHEMA MIGRATION 4: CRON SCHEDULING (R3)
-- Kestrel Valley Water Board (KVWB) - Access Management System
-- ====================================================================

-- Enable pg_cron if available on the Supabase project
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Schedule automatic grant expiration job to execute every minute
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
        -- Remove existing job if defined
        PERFORM cron.unschedule('gatekeeper-expire-grants');
        
        -- Schedule every minute: '* * * * *'
        PERFORM cron.schedule(
            'gatekeeper-expire-grants',
            '* * * * *',
            'SELECT public.expire_grants();'
        );
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'pg_cron is not supported or requires superuser permissions. Backend daemon will handle expiration polling.';
END;
$$;
