-- ====================================================================
-- GATEKEEPER DATABASE SCHEMA MIGRATION 3: FUNCTIONS AND TRIGGERS
-- Kestrel Valley Water Board (KVWB) - Access Management System
-- ====================================================================

-- 1. APPEND AUDIT LOG (Atomic append-only function)
CREATE OR REPLACE FUNCTION public.append_audit_log(
    p_actor_id UUID,
    p_actor_role TEXT,
    p_actor_email TEXT,
    p_action TEXT,
    p_target_type TEXT,
    p_target_id TEXT,
    p_asset_id UUID,
    p_asset_tag TEXT,
    p_outcome TEXT,
    p_reason TEXT,
    p_details JSONB DEFAULT '{}'::jsonb,
    p_ip_address TEXT DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    v_log_id UUID;
BEGIN
    INSERT INTO public.audit_logs (
        actor_id, actor_role, actor_email, action, target_type, target_id,
        asset_id, asset_tag, outcome, reason, details, ip_address, user_agent, timestamp
    ) VALUES (
        p_actor_id, p_actor_role, p_actor_email, p_action, p_target_type, p_target_id,
        p_asset_id, p_asset_tag, p_outcome, p_reason, p_details, p_ip_address, p_user_agent, timezone('utc'::text, now())
    ) RETURNING id INTO v_log_id;

    RETURN v_log_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 2. CREATE GRANT FUNCTION (Internal atomic helper)
CREATE OR REPLACE FUNCTION public.create_grant(
    p_request_id UUID
)
RETURNS UUID AS $$
DECLARE
    v_req RECORD;
    v_asset RECORD;
    v_grant_id UUID;
    v_expiry_time TIMESTAMPTZ;
    v_initial_status TEXT;
    v_now TIMESTAMPTZ := timezone('utc'::text, now());
    v_existing_active_grant UUID;
BEGIN
    -- Select request with lock
    SELECT * INTO v_req FROM public.access_requests WHERE id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Access request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'APPROVED' THEN
        RAISE EXCEPTION 'Cannot create grant for unapproved request %', p_request_id;
    END IF;

    -- Check if grant already exists for this request
    SELECT id INTO v_grant_id FROM public.grants WHERE request_id = p_request_id;
    IF FOUND THEN
        RETURN v_grant_id;
    END IF;

    SELECT * INTO v_asset FROM public.assets WHERE id = v_req.asset_id;
    v_expiry_time := v_req.start_time + (v_req.duration_minutes * interval '1 minute');

    -- Determine initial status based on window
    IF v_now < v_req.start_time THEN
        v_initial_status := 'SCHEDULED';
    ELSIF v_now >= v_req.start_time AND v_now < v_expiry_time THEN
        -- R6: Check if vendor already has an active grant for this asset
        SELECT id INTO v_existing_active_grant
        FROM public.grants
        WHERE vendor_id = v_req.vendor_id
          AND asset_id = v_req.asset_id
          AND status = 'ACTIVE'
          AND revoked = false;

        IF FOUND THEN
            RAISE EXCEPTION 'R6 Violation: Vendor already has an active grant (%) for asset %', v_existing_active_grant, v_asset.tag;
        END IF;

        v_initial_status := 'ACTIVE';
    ELSE
        v_initial_status := 'EXPIRED';
    END IF;

    INSERT INTO public.grants (
        request_id, vendor_id, asset_id, start_time, expiry_time, status, revoked, created_at, updated_at
    ) VALUES (
        v_req.id, v_req.vendor_id, v_req.asset_id, v_req.start_time, v_expiry_time, v_initial_status, false, v_now, v_now
    ) RETURNING id INTO v_grant_id;

    -- Audit log grant creation
    PERFORM public.append_audit_log(
        v_req.vendor_id,
        'SYSTEM',
        'system@gatekeeper.internal',
        'GRANT_CREATED',
        'GRANT',
        v_grant_id::text,
        v_req.asset_id,
        v_asset.tag,
        'SUCCESS',
        'Grant created upon request approval',
        jsonb_build_object(
            'grant_id', v_grant_id,
            'request_id', v_req.id,
            'status', v_initial_status,
            'start_time', v_req.start_time,
            'expiry_time', v_expiry_time
        )
    );

    RETURN v_grant_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 3. APPROVE REQUEST FUNCTION (Atomic multi-step & concurrency-safe)
CREATE OR REPLACE FUNCTION public.approve_request(
    p_request_id UUID,
    p_supervisor_id UUID,
    p_comments TEXT DEFAULT NULL,
    p_ip_address TEXT DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_supervisor RECORD;
    v_req RECORD;
    v_asset RECORD;
    v_existing_approval RECORD;
    v_step_number INTEGER;
    v_new_status TEXT;
    v_grant_id UUID := NULL;
    v_result JSONB;
BEGIN
    -- Verify supervisor profile and role
    SELECT * INTO v_supervisor FROM public.profiles WHERE id = p_supervisor_id;
    IF NOT FOUND OR v_supervisor.role <> 'SUPERVISOR' THEN
        PERFORM public.append_audit_log(
            p_supervisor_id, COALESCE(v_supervisor.role, 'UNKNOWN'), COALESCE(v_supervisor.email, 'unknown'),
            'REQUEST_APPROVAL_ATTEMPT', 'REQUEST', p_request_id::text, NULL, NULL,
            'DENIED', 'Only authorized supervisors can approve requests',
            jsonb_build_object('error', 'UNAUTHORIZED_ROLE'), p_ip_address, p_user_agent
        );
        RAISE EXCEPTION 'Unauthorized: Only supervisors can approve access requests';
    END IF;

    -- Lock the request row
    SELECT * INTO v_req FROM public.access_requests WHERE id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request % does not exist', p_request_id;
    END IF;

    SELECT * INTO v_asset FROM public.assets WHERE id = v_req.asset_id;

    -- Self-approval prevention
    IF v_req.vendor_id = p_supervisor_id THEN
        PERFORM public.append_audit_log(
            p_supervisor_id, v_supervisor.role, v_supervisor.email,
            'REQUEST_APPROVAL_ATTEMPT', 'REQUEST', p_request_id::text, v_asset.id, v_asset.tag,
            'DENIED', 'Supervisor cannot approve their own request',
            jsonb_build_object('error', 'SELF_APPROVAL_FORBIDDEN'), p_ip_address, p_user_agent
        );
        RAISE EXCEPTION 'Self-approval forbidden: Cannot approve own request';
    END IF;

    -- Check request status
    IF v_req.status NOT IN ('PENDING', 'WAITING_FOR_SECOND_APPROVAL') THEN
        PERFORM public.append_audit_log(
            p_supervisor_id, v_supervisor.role, v_supervisor.email,
            'REQUEST_APPROVAL_ATTEMPT', 'REQUEST', p_request_id::text, v_asset.id, v_asset.tag,
            'DENIED', format('Request status is already %s', v_req.status),
            jsonb_build_object('current_status', v_req.status), p_ip_address, p_user_agent
        );
        RAISE EXCEPTION 'Request cannot be approved in its current status: %', v_req.status;
    END IF;

    -- Check duplicate approval by the same supervisor
    SELECT * INTO v_existing_approval FROM public.approvals
    WHERE request_id = p_request_id AND supervisor_id = p_supervisor_id;
    IF FOUND THEN
        PERFORM public.append_audit_log(
            p_supervisor_id, v_supervisor.role, v_supervisor.email,
            'REQUEST_APPROVAL_ATTEMPT', 'REQUEST', p_request_id::text, v_asset.id, v_asset.tag,
            'DENIED', 'Duplicate approval attempted by same supervisor',
            jsonb_build_object('error', 'DUPLICATE_SUPERVISOR_APPROVAL'), p_ip_address, p_user_agent
        );
        RAISE EXCEPTION 'Duplicate approval forbidden: Supervisor has already approved this request';
    END IF;

    -- Handle Medium-Risk vs High-Risk workflow
    IF v_asset.risk_level = 'MEDIUM' THEN
        -- Medium risk: 1 supervisor approval required
        v_step_number := 1;
        v_new_status := 'APPROVED';

        INSERT INTO public.approvals (request_id, supervisor_id, step_number, decision, comments)
        VALUES (p_request_id, p_supervisor_id, v_step_number, 'APPROVED', p_comments);

        UPDATE public.access_requests
        SET status = v_new_status, updated_at = timezone('utc'::text, now())
        WHERE id = p_request_id;

        -- Create Grant
        v_grant_id := public.create_grant(p_request_id);

        PERFORM public.append_audit_log(
            p_supervisor_id, v_supervisor.role, v_supervisor.email,
            'REQUEST_APPROVED', 'REQUEST', p_request_id::text, v_asset.id, v_asset.tag,
            'SUCCESS', 'Medium-risk request approved by supervisor',
            jsonb_build_object(
                'step_number', 1,
                'grant_id', v_grant_id,
                'risk_level', 'MEDIUM'
            ), p_ip_address, p_user_agent
        );

    ELSIF v_asset.risk_level = 'HIGH' THEN
        -- High risk: 2 distinct supervisors required
        IF v_req.status = 'PENDING' THEN
            v_step_number := 1;
            v_new_status := 'WAITING_FOR_SECOND_APPROVAL';

            INSERT INTO public.approvals (request_id, supervisor_id, step_number, decision, comments)
            VALUES (p_request_id, p_supervisor_id, v_step_number, 'APPROVED', p_comments);

            UPDATE public.access_requests
            SET status = v_new_status, updated_at = timezone('utc'::text, now())
            WHERE id = p_request_id;

            PERFORM public.append_audit_log(
                p_supervisor_id, v_supervisor.role, v_supervisor.email,
                'REQUEST_FIRST_APPROVAL', 'REQUEST', p_request_id::text, v_asset.id, v_asset.tag,
                'SUCCESS', 'High-risk request first approval recorded; awaiting second supervisor',
                jsonb_build_object('step_number', 1, 'risk_level', 'HIGH'), p_ip_address, p_user_agent
            );

        ELSIF v_req.status = 'WAITING_FOR_SECOND_APPROVAL' THEN
            v_step_number := 2;
            v_new_status := 'APPROVED';

            INSERT INTO public.approvals (request_id, supervisor_id, step_number, decision, comments)
            VALUES (p_request_id, p_supervisor_id, v_step_number, 'APPROVED', p_comments);

            UPDATE public.access_requests
            SET status = v_new_status, updated_at = timezone('utc'::text, now())
            WHERE id = p_request_id;

            -- Create Grant upon second approval
            v_grant_id := public.create_grant(p_request_id);

            PERFORM public.append_audit_log(
                p_supervisor_id, v_supervisor.role, v_supervisor.email,
                'REQUEST_SECOND_APPROVAL', 'REQUEST', p_request_id::text, v_asset.id, v_asset.tag,
                'SUCCESS', 'High-risk request fully approved by second supervisor',
                jsonb_build_object(
                    'step_number', 2,
                    'grant_id', v_grant_id,
                    'risk_level', 'HIGH'
                ), p_ip_address, p_user_agent
            );
        END IF;
    END IF;

    v_result := jsonb_build_object(
        'request_id', p_request_id,
        'status', v_new_status,
        'step_number', v_step_number,
        'grant_id', v_grant_id
    );

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 4. REJECT REQUEST FUNCTION
CREATE OR REPLACE FUNCTION public.reject_request(
    p_request_id UUID,
    p_supervisor_id UUID,
    p_reason TEXT,
    p_ip_address TEXT DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_supervisor RECORD;
    v_req RECORD;
    v_asset RECORD;
BEGIN
    IF p_reason IS NULL OR char_length(trim(p_reason)) < 3 THEN
        RAISE EXCEPTION 'Mandatory rejection reason required';
    END IF;

    SELECT * INTO v_supervisor FROM public.profiles WHERE id = p_supervisor_id;
    IF NOT FOUND OR v_supervisor.role <> 'SUPERVISOR' THEN
        PERFORM public.append_audit_log(
            p_supervisor_id, COALESCE(v_supervisor.role, 'UNKNOWN'), COALESCE(v_supervisor.email, 'unknown'),
            'REQUEST_REJECTION_ATTEMPT', 'REQUEST', p_request_id::text, NULL, NULL,
            'DENIED', 'Only supervisors can reject requests',
            jsonb_build_object('error', 'UNAUTHORIZED_ROLE'), p_ip_address, p_user_agent
        );
        RAISE EXCEPTION 'Unauthorized: Only supervisors can reject requests';
    END IF;

    SELECT * INTO v_req FROM public.access_requests WHERE id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request % not found', p_request_id;
    END IF;

    IF v_req.status IN ('APPROVED', 'REJECTED') THEN
        RAISE EXCEPTION 'Request % is already finalized with status %', p_request_id, v_req.status;
    END IF;

    SELECT * INTO v_asset FROM public.assets WHERE id = v_req.asset_id;

    UPDATE public.access_requests
    SET status = 'REJECTED',
        rejection_reason = p_reason,
        rejected_by = p_supervisor_id,
        updated_at = timezone('utc'::text, now())
    WHERE id = p_request_id;

    -- Record in approvals table as well
    INSERT INTO public.approvals (request_id, supervisor_id, step_number, decision, comments)
    VALUES (p_request_id, p_supervisor_id, CASE WHEN v_req.status = 'WAITING_FOR_SECOND_APPROVAL' THEN 2 ELSE 1 END, 'REJECTED', p_reason);

    PERFORM public.append_audit_log(
        p_supervisor_id, v_supervisor.role, v_supervisor.email,
        'REQUEST_REJECTED', 'REQUEST', p_request_id::text, v_asset.id, v_asset.tag,
        'SUCCESS', p_reason,
        jsonb_build_object('previous_status', v_req.status), p_ip_address, p_user_agent
    );

    RETURN jsonb_build_object(
        'request_id', p_request_id,
        'status', 'REJECTED',
        'reason', p_reason
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 5. REVOKE GRANT FUNCTION (Immediate Revocation R4)
CREATE OR REPLACE FUNCTION public.revoke_grant(
    p_grant_id UUID,
    p_user_id UUID,
    p_reason TEXT,
    p_ip_address TEXT DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_user RECORD;
    v_grant RECORD;
    v_asset RECORD;
    v_now TIMESTAMPTZ := timezone('utc'::text, now());
BEGIN
    IF p_reason IS NULL OR char_length(trim(p_reason)) < 3 THEN
        RAISE EXCEPTION 'Mandatory revocation reason required';
    END IF;

    SELECT * INTO v_user FROM public.profiles WHERE id = p_user_id;
    IF NOT FOUND OR v_user.role NOT IN ('SUPERVISOR', 'ADMIN') THEN
        PERFORM public.append_audit_log(
            p_user_id, COALESCE(v_user.role, 'UNKNOWN'), COALESCE(v_user.email, 'unknown'),
            'GRANT_REVOCATION_ATTEMPT', 'GRANT', p_grant_id::text, NULL, NULL,
            'DENIED', 'Only supervisors and admins can revoke grants',
            jsonb_build_object('error', 'UNAUTHORIZED_ROLE'), p_ip_address, p_user_agent
        );
        RAISE EXCEPTION 'Unauthorized: Only supervisors and admins can revoke grants';
    END IF;

    SELECT * INTO v_grant FROM public.grants WHERE id = p_grant_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Grant % not found', p_grant_id;
    END IF;

    IF v_grant.status = 'REVOKED' OR v_grant.revoked = true THEN
        RAISE EXCEPTION 'Grant % is already revoked', p_grant_id;
    END IF;

    IF v_grant.status = 'EXPIRED' THEN
        RAISE EXCEPTION 'Grant % is already expired', p_grant_id;
    END IF;

    SELECT * INTO v_asset FROM public.assets WHERE id = v_grant.asset_id;

    UPDATE public.grants
    SET status = 'REVOKED',
        revoked = true,
        revoked_at = v_now,
        revoked_by = p_user_id,
        revocation_reason = p_reason,
        updated_at = v_now
    WHERE id = p_grant_id;

    PERFORM public.append_audit_log(
        p_user_id, v_user.role, v_user.email,
        'GRANT_REVOKED', 'GRANT', p_grant_id::text, v_asset.id, v_asset.tag,
        'SUCCESS', p_reason,
        jsonb_build_object(
            'previous_status', v_grant.status,
            'revoked_at', v_now,
            'vendor_id', v_grant.vendor_id
        ), p_ip_address, p_user_agent
    );

    RETURN jsonb_build_object(
        'grant_id', p_grant_id,
        'status', 'REVOKED',
        'revoked_at', v_now,
        'reason', p_reason
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 6. EXPIRE GRANTS FUNCTION (Automatic Expiration R3)
CREATE OR REPLACE FUNCTION public.expire_grants()
RETURNS INTEGER AS $$
DECLARE
    v_grant RECORD;
    v_asset RECORD;
    v_count INTEGER := 0;
    v_now TIMESTAMPTZ := timezone('utc'::text, now());
BEGIN
    -- 1. Expire currently active grants whose expiry_time has passed
    FOR v_grant IN
        SELECT g.*, a.tag as asset_tag
        FROM public.grants g
        JOIN public.assets a ON a.id = g.asset_id
        WHERE g.status = 'ACTIVE'
          AND g.expiry_time <= v_now
        FOR UPDATE OF g
    LOOP
        UPDATE public.grants
        SET status = 'EXPIRED', updated_at = v_now
        WHERE id = v_grant.id;

        PERFORM public.append_audit_log(
            v_grant.vendor_id, 'SYSTEM', 'system@gatekeeper.internal',
            'GRANT_EXPIRED', 'GRANT', v_grant.id::text, v_grant.asset_id, v_grant.asset_tag,
            'SUCCESS', 'Grant reached scheduled expiry time and expired automatically',
            jsonb_build_object(
                'expiry_time', v_grant.expiry_time,
                'expired_at', v_now
            )
        );

        v_count := v_count + 1;
    END LOOP;

    -- 2. Expire scheduled grants whose window already passed without activating
    FOR v_grant IN
        SELECT g.*, a.tag as asset_tag
        FROM public.grants g
        JOIN public.assets a ON a.id = g.asset_id
        WHERE g.status = 'SCHEDULED'
          AND g.expiry_time <= v_now
        FOR UPDATE OF g
    LOOP
        UPDATE public.grants
        SET status = 'EXPIRED', updated_at = v_now
        WHERE id = v_grant.id;

        PERFORM public.append_audit_log(
            v_grant.vendor_id, 'SYSTEM', 'system@gatekeeper.internal',
            'GRANT_EXPIRED', 'GRANT', v_grant.id::text, v_grant.asset_id, v_grant.asset_tag,
            'SUCCESS', 'Scheduled grant expired after window elapsed',
            jsonb_build_object(
                'expiry_time', v_grant.expiry_time,
                'expired_at', v_now
            )
        );

        v_count := v_count + 1;
    END LOOP;

    -- 3. Activate scheduled grants whose start_time has arrived
    FOR v_grant IN
        SELECT g.*, a.tag as asset_tag
        FROM public.grants g
        JOIN public.assets a ON a.id = g.asset_id
        WHERE g.status = 'SCHEDULED'
          AND g.start_time <= v_now
          AND v_now < g.expiry_time
          AND g.revoked = false
        FOR UPDATE OF g
    LOOP
        -- Check if an active grant already exists for vendor & asset (R6)
        IF NOT EXISTS (
            SELECT 1 FROM public.grants
            WHERE vendor_id = v_grant.vendor_id
              AND asset_id = v_grant.asset_id
              AND status = 'ACTIVE'
              AND revoked = false
              AND id <> v_grant.id
        ) THEN
            UPDATE public.grants
            SET status = 'ACTIVE', updated_at = v_now
            WHERE id = v_grant.id;

            PERFORM public.append_audit_log(
                v_grant.vendor_id, 'SYSTEM', 'system@gatekeeper.internal',
                'GRANT_ACTIVATED', 'GRANT', v_grant.id::text, v_grant.asset_id, v_grant.asset_tag,
                'SUCCESS', 'Scheduled grant activated at start time',
                jsonb_build_object(
                    'start_time', v_grant.start_time,
                    'expiry_time', v_grant.expiry_time,
                    'activated_at', v_now
                )
            );
        END IF;
    END LOOP;

    RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 7. CHECK GRANT VALIDITY (R3 Access Verification)
CREATE OR REPLACE FUNCTION public.check_grant_validity(
    p_grant_id UUID,
    p_at_time TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
)
RETURNS TABLE (
    is_valid BOOLEAN,
    status TEXT,
    vendor_id UUID,
    asset_id UUID,
    asset_tag TEXT,
    time_remaining_seconds INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        (g.status = 'ACTIVE' 
         AND g.revoked = false 
         AND g.start_time <= p_at_time 
         AND p_at_time < g.expiry_time) AS is_valid,
        g.status,
        g.vendor_id,
        g.asset_id,
        a.tag,
        GREATEST(0, EXTRACT(EPOCH FROM (g.expiry_time - p_at_time))::INTEGER) AS time_remaining_seconds
    FROM public.grants g
    JOIN public.assets a ON a.id = g.asset_id
    WHERE g.id = p_grant_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;
