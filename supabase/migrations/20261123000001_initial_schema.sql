-- ====================================================================
-- GATEKEEPER DATABASE SCHEMA MIGRATION 1: INITIAL SCHEMA
-- Kestrel Valley Water Board (KVWB) - Access Management System
-- ====================================================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES TABLE (Linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('VENDOR', 'SUPERVISOR', 'ADMIN')),
    organization TEXT NOT NULL,
    shift TEXT CHECK (shift IN ('Day Shift', 'Night Shift') OR shift IS NULL),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Index for profiles lookup
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- 2. ASSETS TABLE
CREATE TABLE IF NOT EXISTS public.assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tag TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    risk_level TEXT NOT NULL CHECK (risk_level IN ('MEDIUM', 'HIGH')),
    criticality TEXT NOT NULL DEFAULT 'STANDARD',
    status TEXT NOT NULL DEFAULT 'ONLINE' CHECK (status IN ('ONLINE', 'MAINTENANCE', 'OFFLINE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_assets_risk ON public.assets(risk_level);
CREATE INDEX IF NOT EXISTS idx_assets_tag ON public.assets(tag);

-- 3. ACCESS REQUESTS TABLE
CREATE TABLE IF NOT EXISTS public.access_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE RESTRICT,
    reason TEXT NOT NULL CHECK (char_length(trim(reason)) >= 5),
    start_time TIMESTAMPTZ NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 15 AND duration_minutes <= 240),
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'WAITING_FOR_SECOND_APPROVAL', 'APPROVED', 'REJECTED')),
    rejection_reason TEXT,
    rejected_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_requests_vendor ON public.access_requests(vendor_id);
CREATE INDEX IF NOT EXISTS idx_requests_asset ON public.access_requests(asset_id);
CREATE INDEX IF NOT EXISTS idx_requests_status ON public.access_requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_created ON public.access_requests(created_at DESC);

-- 4. APPROVALS TABLE
CREATE TABLE IF NOT EXISTS public.approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id UUID NOT NULL REFERENCES public.access_requests(id) ON DELETE CASCADE,
    supervisor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    step_number INTEGER NOT NULL CHECK (step_number IN (1, 2)),
    decision TEXT NOT NULL CHECK (decision IN ('APPROVED', 'REJECTED')),
    comments TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_approval_request_supervisor UNIQUE (request_id, supervisor_id),
    CONSTRAINT uq_approval_request_step UNIQUE (request_id, step_number)
);

CREATE INDEX IF NOT EXISTS idx_approvals_request ON public.approvals(request_id);
CREATE INDEX IF NOT EXISTS idx_approvals_supervisor ON public.approvals(supervisor_id);

-- 5. GRANTS TABLE
CREATE TABLE IF NOT EXISTS public.grants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id UUID NOT NULL UNIQUE REFERENCES public.access_requests(id) ON DELETE RESTRICT,
    vendor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE RESTRICT,
    start_time TIMESTAMPTZ NOT NULL,
    expiry_time TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'ACTIVE', 'EXPIRED', 'REVOKED')),
    revoked BOOLEAN NOT NULL DEFAULT false,
    revoked_at TIMESTAMPTZ,
    revoked_by UUID REFERENCES public.profiles(id),
    revocation_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT chk_grant_times CHECK (expiry_time > start_time)
);

-- R6: One active grant per vendor per asset constraint (Partial Unique Index)
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_grant_per_vendor_asset
ON public.grants (vendor_id, asset_id)
WHERE (status = 'ACTIVE' AND revoked = false);

CREATE INDEX IF NOT EXISTS idx_grants_vendor ON public.grants(vendor_id);
CREATE INDEX IF NOT EXISTS idx_grants_asset ON public.grants(asset_id);
CREATE INDEX IF NOT EXISTS idx_grants_status ON public.grants(status);
CREATE INDEX IF NOT EXISTS idx_grants_time_window ON public.grants(start_time, expiry_time);

-- 6. AUDIT LOGS TABLE (Append-Only)
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    actor_role TEXT NOT NULL,
    actor_email TEXT,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT,
    asset_id UUID REFERENCES public.assets(id) ON DELETE SET NULL,
    asset_tag TEXT,
    outcome TEXT NOT NULL CHECK (outcome IN ('SUCCESS', 'DENIED', 'FAILURE')),
    reason TEXT,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_address TEXT,
    user_agent TEXT,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON public.audit_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON public.audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_outcome ON public.audit_logs(outcome);
CREATE INDEX IF NOT EXISTS idx_audit_asset ON public.audit_logs(asset_tag);

-- Prevent update and delete on audit_logs (Append-Only Enforcer)
CREATE OR REPLACE FUNCTION public.enforce_audit_logs_append_only()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Audit logs are immutable and append-only. Modification or deletion is strictly forbidden.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON public.audit_logs
FOR EACH ROW EXECUTE FUNCTION public.enforce_audit_logs_append_only();
