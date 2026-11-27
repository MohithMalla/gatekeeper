-- ====================================================================
-- GATEKEEPER SEED DATA
-- Kestrel Valley Water Board (KVWB) - Access Management System
-- ====================================================================

-- 1. SEED ASSETS
INSERT INTO public.assets (id, tag, name, description, risk_level, criticality, status)
VALUES
    ('a0000000-0000-0000-0000-000000000001', 'PLC-03', 'Filter Backwash', 'Controls sand and granular activated carbon filter backwash sequences and valving.', 'MEDIUM', 'ELEVATED', 'ONLINE'),
    ('a0000000-0000-0000-0000-000000000002', 'PLC-05', 'Intake Pumps', 'Controls raw river water intake suction pumps, variable speed drives, and bar screens.', 'MEDIUM', 'STANDARD', 'ONLINE'),
    ('a0000000-0000-0000-0000-000000000003', 'PLC-07', 'Chlorine Dosing', 'CRITICAL chemical feed system governing sodium hypochlorite injection and disinfection dosing setpoints.', 'HIGH', 'CRITICAL', 'ONLINE'),
    ('a0000000-0000-0000-0000-000000000004', 'HMI-02', 'Operator Screen', 'Main treatment plant floor SCADA operator terminal with global setpoint override capabilities.', 'HIGH', 'CRITICAL', 'ONLINE')
ON CONFLICT (tag) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    risk_level = EXCLUDED.risk_level,
    criticality = EXCLUDED.criticality,
    status = EXCLUDED.status;

-- 2. SEED USERS INTO AUTH AND PROFILES
-- Demo User IDs:
-- Asha (Supervisor - Day):  u0000000-0000-0000-0000-000000000001
-- Joel (Supervisor - Night):u0000000-0000-0000-0000-000000000002
-- Karan (Vendor - Aquilon):  u0000000-0000-0000-0000-000000000003
-- Meera (Vendor - Brightline):u0000000-0000-0000-0000-000000000004
-- Admin (Plant Administrator):u0000000-0000-0000-0000-000000000005

-- Insert into auth.users (if supabase auth schema is available)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users') THEN
        INSERT INTO auth.users (
            id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
        ) VALUES 
        ('u0000000-0000-0000-0000-000000000001'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'authenticated', 'authenticated', 'asha@kvwb.water.gov', crypt('Asha@GateKeeper2026!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Asha Patel","role":"SUPERVISOR"}', now(), now()),
        ('u0000000-0000-0000-0000-000000000002'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'authenticated', 'authenticated', 'joel@kvwb.water.gov', crypt('Joel@GateKeeper2026!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Joel Vance","role":"SUPERVISOR"}', now(), now()),
        ('u0000000-0000-0000-0000-000000000003'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'authenticated', 'authenticated', 'karan@aquilonpumps.com', crypt('Karan@GateKeeper2026!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Karan Sharma","role":"VENDOR"}', now(), now()),
        ('u0000000-0000-0000-0000-000000000004'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'authenticated', 'authenticated', 'meera@brightlinecontrols.com', crypt('Meera@GateKeeper2026!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Meera Nair","role":"VENDOR"}', now(), now()),
        ('u0000000-0000-0000-0000-000000000005'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'authenticated', 'authenticated', 'admin@kvwb.water.gov', crypt('Admin@GateKeeper2026!', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Plant Administrator","role":"ADMIN"}', now(), now())
        ON CONFLICT (id) DO NOTHING;
    END IF;
END;
$$;

-- Insert into public.profiles
INSERT INTO public.profiles (id, email, full_name, role, organization, shift)
VALUES
    ('u0000000-0000-0000-0000-000000000001'::uuid, 'asha@kvwb.water.gov', 'Asha Patel', 'SUPERVISOR', 'Kestrel Valley Water Board', 'Day Shift'),
    ('u0000000-0000-0000-0000-000000000002'::uuid, 'joel@kvwb.water.gov', 'Joel Vance', 'SUPERVISOR', 'Kestrel Valley Water Board', 'Night Shift'),
    ('u0000000-0000-0000-0000-000000000003'::uuid, 'karan@aquilonpumps.com', 'Karan Sharma', 'VENDOR', 'Aquilon Pumps', NULL),
    ('u0000000-0000-0000-0000-000000000004'::uuid, 'meera@brightlinecontrols.com', 'Meera Nair', 'VENDOR', 'Brightline Controls', NULL),
    ('u0000000-0000-0000-0000-000000000005'::uuid, 'admin@kvwb.water.gov', 'Plant Administrator', 'ADMIN', 'Kestrel Valley Water Board', NULL)
ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role,
    organization = EXCLUDED.organization,
    shift = EXCLUDED.shift;

-- 3. SEED AUDIT LOG FOR OCT 19 HISTORICAL INCIDENT REFERENCE
INSERT INTO public.audit_logs (
    actor_id, actor_role, actor_email, action, target_type, target_id,
    asset_id, asset_tag, outcome, reason, details, timestamp
) VALUES (
    'u0000000-0000-0000-0000-000000000005'::uuid,
    'SYSTEM',
    'system@gatekeeper.internal',
    'SECURITY_INCIDENT_BASELINE',
    'SYSTEM',
    'HISTORICAL-OCT-19',
    'a0000000-0000-0000-0000-000000000003'::uuid,
    'PLC-07',
    'SUCCESS',
    'GateKeeper security baseline initialized after Oct 19 02:00 AM unauthorized setpoint alteration incident on shared legacy VPN credentials.',
    jsonb_build_object(
        'incident_timestamp', '2026-10-19T02:00:00Z',
        'resolution', 'Replaced legacy shared VPN with GateKeeper individual timed access and multi-supervisor approvals.'
    ),
    '2026-10-19T02:15:00Z'::timestamptz
);
