import { describe, it, expect, beforeEach } from 'vitest';
import { dbStore } from '../src/services/dbStore.js';

describe('Requirement R6 — One Active Grant Per Vendor Per Asset & Concurrency', () => {
  const karanVendorId = 'u0000000-0000-0000-0000-000000000003';
  const meeraVendorId = 'u0000000-0000-0000-0000-000000000004';
  const ashaSupervisorId = 'u0000000-0000-0000-0000-000000000001';
  const joelSupervisorId = 'u0000000-0000-0000-0000-000000000002';
  const plc05MediumAssetId = 'a0000000-0000-0000-0000-000000000002';
  const plc07HighAssetId = 'a0000000-0000-0000-0000-000000000003';

  beforeEach(() => {
    dbStore.seed();
    dbStore.setMockTime('2026-11-23T10:00:00.000Z');
  });

  it('allows a vendor to hold an active grant for PLC-05', async () => {
    const req1 = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'First active grant for Karan on PLC-05',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 60,
    });

    const { grant: grant1 } = await dbStore.approveRequest({
      request_id: req1.id,
      supervisor_id: ashaSupervisorId,
    });

    expect(grant1?.status).toBe('ACTIVE');
  });

  it('rejects a second active grant for the same vendor on the same asset (R6)', async () => {
    // 1st request approved -> ACTIVE
    const req1 = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Grant 1 for Karan on PLC-05',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 60,
    });

    await dbStore.approveRequest({
      request_id: req1.id,
      supervisor_id: ashaSupervisorId,
    });

    // 2nd request for same vendor, same asset during overlapping active window
    const req2 = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Grant 2 for Karan on PLC-05',
      start_time: '2026-11-23T10:15:00.000Z',
      duration_minutes: 60,
    });

    // Approval must fail due to R6 violation
    await expect(
      dbStore.approveRequest({
        request_id: req2.id,
        supervisor_id: ashaSupervisorId,
      })
    ).rejects.toThrow(/R6 Violation: Vendor already has an active grant/);
  });

  it('allows different vendors to independently hold grants for the same asset', async () => {
    // Karan gets active grant on PLC-05
    const reqKaran = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Karan mechanical inspection on PLC-05',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 60,
    });

    const { grant: grantKaran } = await dbStore.approveRequest({
      request_id: reqKaran.id,
      supervisor_id: ashaSupervisorId,
    });
    expect(grantKaran?.status).toBe('ACTIVE');

    // Meera also requests and receives active grant on PLC-05
    const reqMeera = await dbStore.createAccessRequest({
      vendor_id: meeraVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Meera instrumentation calibration on PLC-05',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 60,
    });

    const { grant: grantMeera } = await dbStore.approveRequest({
      request_id: reqMeera.id,
      supervisor_id: ashaSupervisorId,
    });
    expect(grantMeera?.status).toBe('ACTIVE');

    // Both grants are simultaneously active for different vendors
    expect(grantKaran?.id).not.toBe(grantMeera?.id);
    expect(grantKaran?.status).toBe('ACTIVE');
    expect(grantMeera?.status).toBe('ACTIVE');
  });

  it('allows new grant after previous grant is revoked or expired', async () => {
    // 1. First grant created & approved
    const req1 = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'First grant',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 60,
    });

    const { grant: grant1 } = await dbStore.approveRequest({
      request_id: req1.id,
      supervisor_id: ashaSupervisorId,
    });

    // 2. Revoke first grant
    await dbStore.revokeGrant({
      grant_id: grant1!.id,
      user_id: ashaSupervisorId,
      reason: 'Work completed early',
    });

    // 3. Second grant for same vendor & asset now succeeds!
    const req2 = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Follow-up grant after revocation',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 60,
    });

    const { grant: grant2 } = await dbStore.approveRequest({
      request_id: req2.id,
      supervisor_id: ashaSupervisorId,
    });

    expect(grant2?.status).toBe('ACTIVE');
  });

  it('handles concurrent approval requests without race conditions', async () => {
    // High-risk asset request requiring two distinct approvals
    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc07HighAssetId,
      reason: 'Emergency chlorine setpoint adjustment check',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 30,
    });

    // Fire approval requests concurrently by Asha and Joel
    const [resAsha, resJoel] = await Promise.allSettled([
      dbStore.approveRequest({
        request_id: req.id,
        supervisor_id: ashaSupervisorId,
        comments: 'Concurrent approval Asha',
      }),
      dbStore.approveRequest({
        request_id: req.id,
        supervisor_id: joelSupervisorId,
        comments: 'Concurrent approval Joel',
      }),
    ]);

    // Both should settle successfully without race condition corruption
    expect(resAsha.status).toBe('fulfilled');
    expect(resJoel.status).toBe('fulfilled');

    // Request should now be fully approved with exactly two approvals
    const updatedReq = dbStore.requests.get(req.id)!;
    expect(updatedReq.status).toBe('APPROVED');
    expect(updatedReq.approvals?.length).toBe(2);

    // Exactly one grant created
    const grants = Array.from(dbStore.grants.values()).filter((g) => g.request_id === req.id);
    expect(grants.length).toBe(1);
  });
});
