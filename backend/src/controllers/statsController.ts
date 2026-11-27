import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { dbStore } from '../services/dbStore.js';

export async function getDashboardStats(req: AuthenticatedRequest, res: Response): Promise<void> {
  const user = req.user!;

  // Refresh expiration state
  await dbStore.expireGrants();

  const now = dbStore.getNow();
  const requests = Array.from(dbStore.requests.values());
  const grants = Array.from(dbStore.grants.values());
  const assets = Array.from(dbStore.assets.values());

  // Filter if vendor
  const userRequests = user.role === 'VENDOR' ? requests.filter((r) => r.vendor_id === user.id) : requests;
  const userGrants = user.role === 'VENDOR' ? grants.filter((g) => g.vendor_id === user.id) : grants;

  const totalRequests = userRequests.length;
  const pendingRequests = userRequests.filter((r) => r.status === 'PENDING').length;
  const waitingSecondApproval = userRequests.filter((r) => r.status === 'WAITING_FOR_SECOND_APPROVAL').length;
  const approvedRequests = userRequests.filter((r) => r.status === 'APPROVED').length;
  const rejectedRequests = userRequests.filter((r) => r.status === 'REJECTED').length;

  const activeGrants = userGrants.filter((g) => g.status === 'ACTIVE' && !g.revoked).length;
  const scheduledGrants = userGrants.filter((g) => g.status === 'SCHEDULED').length;
  const expiredGrants = userGrants.filter((g) => g.status === 'EXPIRED').length;
  const revokedGrants = userGrants.filter((g) => g.status === 'REVOKED' || g.revoked).length;

  // Expiring soon: active and expiring within 30 minutes
  const thirtyMinsFromNow = new Date(now.getTime() + 30 * 60 * 1000);
  const expiringSoonGrants = userGrants.filter((g) => {
    if (g.status !== 'ACTIVE' || g.revoked) return false;
    const exp = new Date(g.expiry_time);
    return exp > now && exp <= thirtyMinsFromNow;
  }).length;

  // Asset risk breakdown
  const riskDistribution = {
    medium: assets.filter((a) => a.risk_level === 'MEDIUM').length,
    high: assets.filter((a) => a.risk_level === 'HIGH').length,
  };

  // Recent 7 days activity timeline (based on real requests and audit logs)
  const activityTimeline: { date: string; requests: number; approvals: number; revocations: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - i);
    const dateStr = d.toISOString().split('T')[0];

    const dayRequests = userRequests.filter((r) => r.created_at.startsWith(dateStr)).length;
    const dayApprovals = dbStore.auditLogs.filter(
      (l) => (l.action === 'REQUEST_APPROVED' || l.action === 'REQUEST_SECOND_APPROVAL') && l.timestamp.startsWith(dateStr)
    ).length;
    const dayRevocations = dbStore.auditLogs.filter(
      (l) => l.action === 'GRANT_REVOKED' && l.timestamp.startsWith(dateStr)
    ).length;

    activityTimeline.push({
      date: dateStr,
      requests: dayRequests,
      approvals: dayApprovals,
      revocations: dayRevocations,
    });
  }

  res.json({
    success: true,
    stats: {
      totalRequests,
      pendingRequests,
      waitingSecondApproval,
      approvedRequests,
      rejectedRequests,
      activeGrants,
      scheduledGrants,
      expiredGrants,
      revokedGrants,
      expiringSoonGrants,
      riskDistribution,
      activityTimeline,
      systemTime: now.toISOString(),
    },
  });
}
