import { Router } from 'express';
import authRoutes from './authRoutes.js';
import assetRoutes from './assetRoutes.js';
import requestRoutes from './requestRoutes.js';
import grantRoutes from './grantRoutes.js';
import auditRoutes from './auditRoutes.js';
import statsRoutes from './statsRoutes.js';
import { dbStore } from '../services/dbStore.js';
import { authenticate, requireRole, AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/assets', assetRoutes);
router.use('/requests', requestRoutes);
router.use('/grants', grantRoutes);
router.use('/audit', auditRoutes);
router.use('/stats', statsRoutes);

// System health & time simulation endpoints (for demonstrations & tests)
router.get('/health', (req, res) => {
  res.json({
    status: 'HEALTHY',
    service: 'GateKeeper API',
    version: '1.0.0',
    timestamp: dbStore.getNow().toISOString(),
  });
});

router.get('/system/time', (req, res) => {
  res.json({
    currentTime: dbStore.getNow().toISOString(),
  });
});

router.post('/system/time/advance', authenticate, requireRole('SUPERVISOR', 'ADMIN'), async (req, res) => {
  const { minutes = 15 } = req.body;
  const current = dbStore.getNow();
  const advanced = new Date(current.getTime() + minutes * 60 * 1000);
  dbStore.setMockTime(advanced);
  const expiredCount = await dbStore.expireGrants();

  res.json({
    success: true,
    previousTime: current.toISOString(),
    newTime: advanced.toISOString(),
    grantsProcessed: expiredCount,
  });
});

router.post('/system/time/reset', authenticate, requireRole('SUPERVISOR', 'ADMIN'), (req, res) => {
  dbStore.setMockTime(null);
  res.json({
    success: true,
    currentTime: dbStore.getNow().toISOString(),
  });
});

// Autonomous SOC Threat Kill-Switch Simulation (Skopia AI OT Defense Pipeline)
router.post('/system/simulate-threat', authenticate, requireRole('SUPERVISOR', 'ADMIN'), async (req: AuthenticatedRequest, res: any) => {
  const user = req.user!;
  const { asset_tag = 'PLC-07', threat_type = 'UNAUTHORIZED_SETPOINT_WRITE_DETECTED' } = req.body;

  const asset = Array.from(dbStore.assets.values()).find(
    (a) => a.tag.toLowerCase() === asset_tag.toLowerCase()
  );

  if (!asset) {
    res.status(404).json({ success: false, error: `Asset with tag ${asset_tag} not found` });
    return;
  }

  // Find all ACTIVE and SCHEDULED grants for this asset
  const affectedGrants = Array.from(dbStore.grants.values()).filter(
    (g) => g.asset_id === asset.id && (g.status === 'ACTIVE' || g.status === 'SCHEDULED') && !g.revoked
  );

  const revokedResults = [];
  const reason = `[AUTONOMOUS_SOC_ALERT] Critical OT anomaly detected (${threat_type}). Emergency access cutoff executed by GateKeeper R4 actuator.`;

  for (const grant of affectedGrants) {
    const revoked = await dbStore.revokeGrant({
      grant_id: grant.id,
      user_id: user.id,
      reason,
      meta: {
        ip_address: req.ip,
        user_agent: req.get('user-agent'),
      },
    });
    revokedResults.push(revoked);
  }

  // Create an explicit high-severity audit record for the Autonomous SOC trigger
  dbStore.appendAuditLog({
    actor_id: user.id,
    actor_role: user.role,
    actor_email: user.email,
    action: 'AUTONOMOUS_SOC_INTERVENTION',
    target_type: 'ASSET',
    target_id: asset.id,
    asset_id: asset.id,
    asset_tag: asset.tag,
    outcome: 'SUCCESS',
    reason: `Automated threat mitigation triggered for ${threat_type} on ${asset.tag}. ${revokedResults.length} active session(s) severed.`,
    details: {
      threat_type,
      asset_tag: asset.tag,
      revoked_grants_count: revokedResults.length,
      revoked_grant_ids: revokedResults.map((g) => g.id),
      actuator: 'GATEKEEPER_R4_KILL_SWITCH',
    },
    ip_address: req.ip,
    user_agent: req.get('user-agent'),
  });

  res.json({
    success: true,
    threat: {
      asset_tag: asset.tag,
      asset_name: asset.name,
      threat_type,
      severity: 'CRITICAL',
      revoked_count: revokedResults.length,
      revoked_grants: revokedResults,
      message: `Autonomous SOC intervention successful: Severed ${revokedResults.length} access session(s) to ${asset.tag}`,
      timestamp: dbStore.getNow().toISOString(),
    },
  });
});

export default router;
