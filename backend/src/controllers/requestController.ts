import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { dbStore } from '../services/dbStore.js';
import { isSupabaseConfigured } from '../config/supabase.js';
import {
  createRequestSchema,
  approveRequestSchema,
  rejectRequestSchema,
} from '../validators/requestSchemas.js';

// ============================================================================
// Rule R1: Creating an Access Request
// Only vendors can ask for access. Duration must be between 15 and 240 minutes.
// Every request needs a real reason (at least 5 characters).
// ============================================================================
export async function createRequest(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = req.user!;

  // Check 1: Stop non-vendors right away. Supervisors and Admins cannot make requests!
  if (user.role !== 'VENDOR') {
    dbStore.appendAuditLog({
      actor_id: user.id,
      actor_role: user.role,
      actor_email: user.email,
      action: 'REQUEST_CREATION_ATTEMPT',
      target_type: 'REQUEST',
      outcome: 'DENIED',
      reason: 'Only vendors can submit access requests (R1)',
      details: { role: user.role },
      ip_address: req.ip,
      user_agent: req.get('user-agent'),
    });

    res.status(403).json({
      success: false,
      error: 'Forbidden: Only vendors can create access requests (R1)',
    });
    return;
  }

  // Check 2: Validate inputs (duration between 15-240 min, target asset exists, reason >= 5 chars)
  const parseResult = createRequestSchema.safeParse(req.body);
  if (!parseResult.success) {
    dbStore.appendAuditLog({
      actor_id: user.id,
      actor_role: user.role,
      actor_email: user.email,
      action: 'REQUEST_VALIDATION_FAILURE',
      target_type: 'REQUEST',
      outcome: 'DENIED',
      reason: 'Input validation failed for access request submission',
      details: parseResult.error.format(),
      ip_address: req.ip,
      user_agent: req.get('user-agent'),
    });

    res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: parseResult.error.format(),
    });
    return;
  }

  try {
    const request = await dbStore.createAccessRequest({
      vendor_id: user.id,
      asset_id: parseResult.data.asset_id,
      reason: parseResult.data.reason,
      start_time: parseResult.data.start_time,
      duration_minutes: parseResult.data.duration_minutes,
      meta: {
        ip_address: req.ip,
        user_agent: req.get('user-agent'),
      },
    });

    res.status(201).json({
      success: true,
      request,
    });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err.message,
    });
  }
}

export async function listRequests(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = req.user!;

  if (isSupabaseConfigured() && dbStore.requests.size === 0) {
    console.log(`[API] Cache empty, synchronizing live from Supabase...`);
    await dbStore.initSupabase();
  }

  let requests = Array.from(dbStore.requests.values());

  // Vendors see only their own requests
  if (user.role === 'VENDOR') {
    requests = requests.filter(
      (r) =>
        r.vendor_id === user.id ||
        (r.vendor && r.vendor.email.toLowerCase() === user.email.toLowerCase())
    );
  }

  // Filters
  const { status, asset_id, vendor_id, search } = req.query;

  if (status && typeof status === 'string' && status !== 'undefined' && status.trim() !== '') {
    requests = requests.filter((r) => r.status === status);
  }

  if (asset_id && typeof asset_id === 'string' && asset_id !== 'undefined' && asset_id.trim() !== '') {
    requests = requests.filter((r) => r.asset_id === asset_id);
  }

  if (vendor_id && typeof vendor_id === 'string' && vendor_id !== 'undefined' && vendor_id.trim() !== '' && user.role !== 'VENDOR') {
    requests = requests.filter((r) => r.vendor_id === vendor_id);
  }

  if (search && typeof search === 'string' && search !== 'undefined' && search.trim() !== '') {
    const q = search.toLowerCase();
    requests = requests.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.asset?.tag.toLowerCase().includes(q) ||
        r.asset?.name.toLowerCase().includes(q) ||
        r.vendor?.full_name.toLowerCase().includes(q) ||
        r.vendor?.organization.toLowerCase().includes(q)
    );
  }

  // Sort by created_at desc
  requests.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  // Attach associated grant to each request so frontend can display live grant status
  const allGrants = Array.from(dbStore.grants.values());
  const enrichedRequests = requests.map((r) => {
    const grant = allGrants.find((g) => g.request_id === r.id);
    return {
      ...r,
      grant,
    };
  });

  console.log(`[HTTP GET /api/requests] User: ${user.email} (${user.role}) - Returning ${enrichedRequests.length} requests`);

  res.json({
    success: true,
    requests: enrichedRequests,
    total: enrichedRequests.length,
  });
}

export async function getRequestById(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { id } = req.params;
  const request = dbStore.requests.get(id);

  if (!request) {
    res.status(404).json({ success: false, error: 'Request not found' });
    return;
  }

  // If vendor, ensure they own this request
  if (user.role === 'VENDOR' && request.vendor_id !== user.id) {
    dbStore.appendAuditLog({
      actor_id: user.id,
      actor_role: user.role,
      actor_email: user.email,
      action: 'UNAUTHORIZED_REQUEST_VIEW',
      target_type: 'REQUEST',
      target_id: id,
      outcome: 'DENIED',
      reason: 'Vendor attempted to view request belonging to another vendor',
      details: { request_id: id, owner_id: request.vendor_id },
      ip_address: req.ip,
      user_agent: req.get('user-agent'),
    });

    res.status(403).json({ success: false, error: 'Forbidden: You do not have access to this request' });
    return;
  }

  // Populate approvals with supervisor profiles
  const approvals = Array.from(dbStore.approvals.values())
    .filter((a) => a.request_id === request.id)
    .sort((a, b) => a.step_number - b.step_number);

  const grant = Array.from(dbStore.grants.values()).find((g) => g.request_id === request.id);

  res.json({
    success: true,
    request: {
      ...request,
      approvals,
      grant,
    },
  });
}

// ============================================================================
// Rule R2: Approving an Access Request
// Only supervisors can approve. Vendors cannot approve requests!
// Medium-risk assets need 1 supervisor sign-off.
// High-risk assets need 2 different supervisors to sign off.
// ============================================================================
export async function approveRequest(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = req.user!;

  // Check 1: Stop vendors from approving anything!
  if (user.role !== 'SUPERVISOR') {
    dbStore.appendAuditLog({
      actor_id: user.id,
      actor_role: user.role,
      actor_email: user.email,
      action: 'REQUEST_APPROVAL_ATTEMPT',
      target_type: 'REQUEST',
      target_id: req.params.id,
      outcome: 'DENIED',
      reason: 'Only supervisors can approve requests (R2)',
      details: { role: user.role },
      ip_address: req.ip,
      user_agent: req.get('user-agent'),
    });

    res.status(403).json({
      success: false,
      error: 'Forbidden: Only supervisors can approve access requests (R2)',
    });
    return;
  }

  const parseResult = approveRequestSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: parseResult.error.format(),
    });
    return;
  }

  try {
    const result = await dbStore.approveRequest({
      request_id: req.params.id,
      supervisor_id: user.id,
      comments: parseResult.data.comments,
      meta: {
        ip_address: req.ip,
        user_agent: req.get('user-agent'),
      },
    });

    res.json({
      success: true,
      message:
        result.request.status === 'APPROVED'
          ? 'Request fully approved and grant created'
          : 'First approval recorded. Waiting for second supervisor approval.',
      request: result.request,
      grant: result.grant,
    });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err.message,
    });
  }
}

export async function rejectRequest(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = req.user!;

  if (user.role !== 'SUPERVISOR') {
    dbStore.appendAuditLog({
      actor_id: user.id,
      actor_role: user.role,
      actor_email: user.email,
      action: 'REQUEST_REJECTION_ATTEMPT',
      target_type: 'REQUEST',
      target_id: req.params.id,
      outcome: 'DENIED',
      reason: 'Only supervisors can reject requests (R2)',
      details: { role: user.role },
      ip_address: req.ip,
      user_agent: req.get('user-agent'),
    });

    res.status(403).json({
      success: false,
      error: 'Forbidden: Only supervisors can reject access requests (R2)',
    });
    return;
  }

  const parseResult = rejectRequestSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: parseResult.error.format(),
    });
    return;
  }

  try {
    const request = await dbStore.rejectRequest({
      request_id: req.params.id,
      supervisor_id: user.id,
      reason: parseResult.data.reason,
      meta: {
        ip_address: req.ip,
        user_agent: req.get('user-agent'),
      },
    });

    res.json({
      success: true,
      message: 'Request rejected',
      request,
    });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err.message,
    });
  }
}
