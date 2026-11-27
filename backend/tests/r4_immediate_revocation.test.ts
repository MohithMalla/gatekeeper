import { describe, it, expect, beforeEach } from 'vitest';
import { dbStore } from '../src/services/dbStore.js';

describe('Requirement R4 — Immediate Revocation', () => {
  const karanVendorId = 'u0000000-0000-0000-0000-000000000003';
  const ashaSupervisorId = 'u0000000-0000-0000-0000-000000000001';
  const adminId = 'u0000000-0000-0000-0000-000000000005';
  const plc05MediumAssetId = 'a0000000-0000-0000-0000-000000000002';

  beforeEach(() => {
    dbStore.seed();
    dbStore.setMockTime('2026-11-23T10:00:00.000Z');
  });

  it('allows a supervisor to immediately revoke an active grant with mandatory reason', async () => {
    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Routine monitoring',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 60,
    });

    const { grant } = await dbStore.approveRequest({
      request_id: req.id,
      supervisor_id: ashaSupervisorId,
    });

    expect(grant?.status).toBe('ACTIVE');
    expect(dbStore.checkGrantValidity(grant!.id).isValid).toBe(true);

    // Supervisor revokes grant
    const revokedGrant = await dbStore.revokeGrant({
      grant_id: grant!.id,
      user_id: ashaSupervisorId,
      reason: 'Emergency plant intake shutdown required due to upstream river turbidity spike',
    });

    expect(revokedGrant.status).toBe('REVOKED');
    expect(revokedGrant.revoked).toBe(true);
    expect(revokedGrant.revocation_reason).toContain('upstream river turbidity spike');

    // Access check MUST be invalid immediately
    const validity = dbStore.checkGrantValidity(grant!.id);
    expect(validity.isValid).toBe(false);
    expect(validity.status).toBe('REVOKED');

    // Audit log verification
    const audit = dbStore.auditLogs.find(
      (l) => l.action === 'GRANT_REVOKED' && l.target_id === grant!.id
    );
    expect(audit).toBeDefined();
    expect(audit?.actor_id).toBe(ashaSupervisorId);
    expect(audit?.outcome).toBe('SUCCESS');
  });

  it('allows a plant administrator to revoke an active grant', async () => {
    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Routine monitoring',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 60,
    });

    const { grant } = await dbStore.approveRequest({
      request_id: req.id,
      supervisor_id: ashaSupervisorId,
    });

    const revokedGrant = await dbStore.revokeGrant({
      grant_id: grant!.id,
      user_id: adminId,
      reason: 'Administrative security audit override',
    });

    expect(revokedGrant.status).toBe('REVOKED');
    expect(revokedGrant.revoked_by).toBe(adminId);
  });

  it('strictly forbids vendors from revoking grants', async () => {
    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Routine monitoring',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 60,
    });

    const { grant } = await dbStore.approveRequest({
      request_id: req.id,
      supervisor_id: ashaSupervisorId,
    });

    await expect(
      dbStore.revokeGrant({
        grant_id: grant!.id,
        user_id: karanVendorId, // Vendor trying to revoke!
        reason: 'Vendor trying to revoke self',
      })
    ).rejects.toThrow(/Only supervisors and admins can revoke grants/);

    const audit = dbStore.auditLogs.find(
      (l) => l.action === 'GRANT_REVOCATION_ATTEMPT' && l.outcome === 'DENIED'
    );
    expect(audit).toBeDefined();
  });

  it('rejects revocation without a clear reason (< 3 characters)', async () => {
    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Routine monitoring',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 60,
    });

    const { grant } = await dbStore.approveRequest({
      request_id: req.id,
      supervisor_id: ashaSupervisorId,
    });

    await expect(
      dbStore.revokeGrant({
        grant_id: grant!.id,
        user_id: ashaSupervisorId,
        reason: 'no',
      })
    ).rejects.toThrow(/Mandatory revocation reason required/);
  });
});
