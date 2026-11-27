import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { dbStore } from '../services/dbStore.js';

export async function listAuditLogs(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = req.user!;

  if (user.role !== 'SUPERVISOR' && user.role !== 'ADMIN') {
    dbStore.appendAuditLog({
      actor_id: user.id,
      actor_role: user.role,
      actor_email: user.email,
      action: 'UNAUTHORIZED_AUDIT_ACCESS',
      target_type: 'AUDIT_LOG',
      outcome: 'DENIED',
      reason: 'Vendors are not permitted to inspect system audit logs (R5)',
      details: { role: user.role },
      ip_address: req.ip,
      user_agent: req.get('user-agent'),
    });

    res.status(403).json({
      success: false,
      error: 'Forbidden: Audit logs are accessible only to supervisors and administrators',
    });
    return;
  }

  let logs = [...dbStore.auditLogs];

  const {
    action,
    outcome,
    actor_id,
    asset_tag,
    search,
    start_date,
    end_date,
    limit = '50',
    offset = '0',
  } = req.query;

  if (action && typeof action === 'string') {
    logs = logs.filter((l) => l.action.toLowerCase() === action.toLowerCase());
  }

  if (outcome && typeof outcome === 'string') {
    logs = logs.filter((l) => l.outcome.toUpperCase() === outcome.toUpperCase());
  }

  if (actor_id && typeof actor_id === 'string') {
    logs = logs.filter((l) => l.actor_id === actor_id);
  }

  if (asset_tag && typeof asset_tag === 'string') {
    logs = logs.filter((l) => l.asset_tag?.toUpperCase() === asset_tag.toUpperCase());
  }

  if (start_date && typeof start_date === 'string') {
    const sDate = new Date(start_date);
    logs = logs.filter((l) => new Date(l.timestamp) >= sDate);
  }

  if (end_date && typeof end_date === 'string') {
    const eDate = new Date(end_date);
    logs = logs.filter((l) => new Date(l.timestamp) <= eDate);
  }

  if (search && typeof search === 'string') {
    const q = search.toLowerCase();
    logs = logs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.actor_email?.toLowerCase().includes(q) ||
        l.reason?.toLowerCase().includes(q) ||
        l.target_type.toLowerCase().includes(q) ||
        l.asset_tag?.toLowerCase().includes(q)
    );
  }

  const total = logs.length;
  const numLimit = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 50));
  const numOffset = Math.max(0, parseInt(offset as string, 10) || 0);

  const paginatedLogs = logs.slice(numOffset, numOffset + numLimit);

  res.json({
    success: true,
    logs: paginatedLogs,
    pagination: {
      total,
      limit: numLimit,
      offset: numOffset,
      hasMore: numOffset + numLimit < total,
    },
  });
}

export async function getAuditLogById(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const log = dbStore.auditLogs.find((l) => l.id === id);

  if (!log) {
    res.status(404).json({ success: false, error: 'Audit log not found' });
    return;
  }

  res.json({
    success: true,
    log,
  });
}
