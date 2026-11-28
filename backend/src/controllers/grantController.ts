import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { dbStore } from '../services/dbStore.js';
import { isSupabaseConfigured } from '../config/supabase.js';
import { revokeGrantSchema, checkValiditySchema } from '../validators/requestSchemas.js';

export async function listGrants(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = req.user!;

  if (isSupabaseConfigured() && dbStore.grants.size === 0) {
    await dbStore.initSupabase();
  }

  // Trigger any pending automatic expirations or activations before returning
  await dbStore.expireGrants();

  let grants = Array.from(dbStore.grants.values());

  // Vendors see only their own grants
  if (user.role === 'VENDOR') {
    grants = grants.filter(
      (g) =>
        g.vendor_id === user.id ||
        (g.vendor && g.vendor.email.toLowerCase() === user.email.toLowerCase())
    );
  }

  const { status, asset_id, vendor_id, search } = req.query;

  if (status && typeof status === 'string' && status !== 'undefined' && status.trim() !== '') {
    grants = grants.filter((g) => g.status === status);
  }

  if (asset_id && typeof asset_id === 'string' && asset_id !== 'undefined' && asset_id.trim() !== '') {
    grants = grants.filter((g) => g.asset_id === asset_id);
  }

  if (vendor_id && typeof vendor_id === 'string' && vendor_id !== 'undefined' && vendor_id.trim() !== '' && user.role !== 'VENDOR') {
    grants = grants.filter((g) => g.vendor_id === vendor_id);
  }

  if (search && typeof search === 'string' && search !== 'undefined' && search.trim() !== '') {
    const q = search.toLowerCase();
    grants = grants.filter(
      (g) =>
        g.id.toLowerCase().includes(q) ||
        g.asset?.tag.toLowerCase().includes(q) ||
        g.asset?.name.toLowerCase().includes(q) ||
        g.vendor?.full_name.toLowerCase().includes(q) ||
        g.vendor?.organization.toLowerCase().includes(q)
    );
  }

  // Sort by created_at desc
  grants.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  // Attach real-time validity info to each grant
  const now = dbStore.getNow();
  const enrichedGrants = grants.map((g) => {
    const validity = dbStore.checkGrantValidity(g.id, now);
    return {
      ...g,
      is_valid: validity.isValid,
      time_remaining_seconds: validity.timeRemainingSeconds,
    };
  });

  console.log(`[HTTP GET /api/grants] User: ${user.email} (${user.role}) - Returning ${enrichedGrants.length} grants`);

  res.json({
    success: true,
    grants: enrichedGrants,
    total: enrichedGrants.length,
  });
}

export async function getGrantById(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { id } = req.params;

  await dbStore.expireGrants();

  const grant = dbStore.grants.get(id);
  if (!grant) {
    res.status(404).json({ success: false, error: 'Grant not found' });
    return;
  }

  if (user.role === 'VENDOR' && grant.vendor_id !== user.id) {
    dbStore.appendAuditLog({
      actor_id: user.id,
      actor_role: user.role,
      actor_email: user.email,
      action: 'UNAUTHORIZED_GRANT_VIEW',
      target_type: 'GRANT',
      target_id: id,
      outcome: 'DENIED',
      reason: 'Vendor attempted to view grant belonging to another vendor',
      details: { grant_id: id, owner_id: grant.vendor_id },
      ip_address: req.ip,
      user_agent: req.get('user-agent'),
    });

    res.status(403).json({ success: false, error: 'Forbidden: You do not have access to this grant' });
    return;
  }

  const validity = dbStore.checkGrantValidity(grant.id);

  res.json({
    success: true,
    grant: {
      ...grant,
      is_valid: validity.isValid,
      time_remaining_seconds: validity.timeRemainingSeconds,
    },
  });
}

// ============================================================================
// Rule R4: Immediate Revocation
// A supervisor or admin can hit revoke at any second.
// Vendors are strictly blocked from revoking grants.
// A mandatory revocation reason is required.
// ============================================================================
export async function revokeGrant(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = req.user!;

  // Check 1: Stop vendors! Only supervisors and admins can revoke grants.
  if (user.role !== 'SUPERVISOR' && user.role !== 'ADMIN') {
    dbStore.appendAuditLog({
      actor_id: user.id,
      actor_role: user.role,
      actor_email: user.email,
      action: 'GRANT_REVOCATION_ATTEMPT',
      target_type: 'GRANT',
      target_id: req.params.id,
      outcome: 'DENIED',
      reason: 'Vendors cannot revoke grants (R4)',
      details: { role: user.role },
      ip_address: req.ip,
      user_agent: req.get('user-agent'),
    });

    res.status(403).json({
      success: false,
      error: 'Forbidden: Only supervisors and administrators can revoke grants (R4)',
    });
    return;
  }

  const parseResult = revokeGrantSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: parseResult.error.format(),
    });
    return;
  }

  try {
    const grant = await dbStore.revokeGrant({
      grant_id: req.params.id,
      user_id: user.id,
      reason: parseResult.data.reason,
      meta: {
        ip_address: req.ip,
        user_agent: req.get('user-agent'),
      },
    });

    res.json({
      success: true,
      message: 'Grant revoked immediately. Access has been invalidated.',
      grant,
    });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err.message,
    });
  }
}

export async function checkGrantValidity(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const parseResult = checkValiditySchema.safeParse(req.query);

  const checkDate = parseResult.success && parseResult.data.at_time
    ? new Date(parseResult.data.at_time)
    : undefined;

  const result = dbStore.checkGrantValidity(id, checkDate);

  res.json({
    success: true,
    result,
  });
}
