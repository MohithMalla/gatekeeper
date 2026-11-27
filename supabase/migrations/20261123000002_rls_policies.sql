-- ====================================================================
-- GATEKEEPER DATABASE SCHEMA MIGRATION 2: ROW LEVEL SECURITY (RLS)
-- Kestrel Valley Water Board (KVWB) - Access Management System
-- ====================================================================

-- 1. Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function to get current user role
CREATE OR REPLACE FUNCTION public.get_auth_role()
RETURNS TEXT AS $$
DECLARE
    user_role TEXT;
BEGIN
    SELECT role INTO user_role FROM public.profiles WHERE id = auth.uid();
    RETURN user_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Helper function to check if current user is Supervisor or Admin
CREATE OR REPLACE FUNCTION public.is_supervisor_or_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN (SELECT role IN ('SUPERVISOR', 'ADMIN') FROM public.profiles WHERE id = auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- --------------------------------------------------------------------
-- PROFILES POLICIES
-- --------------------------------------------------------------------
-- Authenticated users can read profiles
CREATE POLICY "Profiles readable by authenticated users"
ON public.profiles FOR SELECT
TO authenticated
USING (true);

-- User can update their own profile EXCEPT role
CREATE POLICY "Users can update own profile details"
ON public.profiles FOR UPDATE
TO authenticated
USING (id = auth.uid())
WITH CHECK (
    id = auth.uid() AND
    role = (SELECT role FROM public.profiles WHERE id = auth.uid()) -- Role cannot be changed by user!
);

-- --------------------------------------------------------------------
-- ASSETS POLICIES
-- --------------------------------------------------------------------
-- All authenticated users can view assets
CREATE POLICY "Assets readable by authenticated users"
ON public.assets FOR SELECT
TO authenticated
USING (true);

-- --------------------------------------------------------------------
-- ACCESS REQUESTS POLICIES
-- --------------------------------------------------------------------
-- Vendors view only their own requests; Supervisors and Admins view all
CREATE POLICY "Requests viewable by owner or supervisors"
ON public.access_requests FOR SELECT
TO authenticated
USING (
    vendor_id = auth.uid() OR
    public.is_supervisor_or_admin()
);

-- Only vendors can insert requests for themselves (R1)
CREATE POLICY "Vendors can insert own requests"
ON public.access_requests FOR INSERT
TO authenticated
WITH CHECK (
    vendor_id = auth.uid() AND
    (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'VENDOR'
);

-- --------------------------------------------------------------------
-- APPROVALS POLICIES
-- --------------------------------------------------------------------
-- Viewable by request owner or supervisors/admins
CREATE POLICY "Approvals viewable by stakeholders"
ON public.approvals FOR SELECT
TO authenticated
USING (
    EXISTS (SELECT 1 FROM public.access_requests WHERE id = public.approvals.request_id AND vendor_id = auth.uid()) OR
    public.is_supervisor_or_admin()
);

-- Only supervisors can insert approvals (R2)
CREATE POLICY "Supervisors can insert approvals"
ON public.approvals FOR INSERT
TO authenticated
WITH CHECK (
    supervisor_id = auth.uid() AND
    (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'SUPERVISOR'
);

-- --------------------------------------------------------------------
-- GRANTS POLICIES
-- --------------------------------------------------------------------
-- Vendors view only their own grants; Supervisors and Admins view all
CREATE POLICY "Grants viewable by owner or supervisors"
ON public.grants FOR SELECT
TO authenticated
USING (
    vendor_id = auth.uid() OR
    public.is_supervisor_or_admin()
);

-- --------------------------------------------------------------------
-- AUDIT LOGS POLICIES
-- --------------------------------------------------------------------
-- Supervisors and Admins can view audit logs (R5)
CREATE POLICY "Audit logs viewable by supervisors and admins"
ON public.audit_logs FOR SELECT
TO authenticated
USING (
    public.is_supervisor_or_admin()
);

-- Insert into audit logs can be done by authenticated users or security definer functions
CREATE POLICY "Audit logs insertable by authenticated"
ON public.audit_logs FOR INSERT
TO authenticated
WITH CHECK (true);
