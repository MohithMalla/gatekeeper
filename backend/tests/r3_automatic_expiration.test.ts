import { describe, it, expect, beforeEach } from 'vitest';
import { dbStore } from '../src/services/dbStore.js';

describe('Requirement R3 — Automatic Expiration & Lifecycle Window', () => {
  const karanVendorId = 'u0000000-0000-0000-0000-000000000003';
  const ashaSupervisorId = 'u0000000-0000-0000-0000-000000000001';
  const plc05MediumAssetId = 'a0000000-0000-0000-0000-000000000002';

  beforeEach(() => {
    dbStore.seed();
  });

  it('schedules a grant for future access window and activates only when start_time arrives', async () => {
    // Current time: 10:00 UTC
    dbStore.setMockTime('2026-11-23T10:00:00.000Z');

    // Request start_time: 11:00 UTC (1 hour in future), duration: 60 mins (expires at 12:00)
    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Scheduled afternoon motor alignment',
      start_time: '2026-11-23T11:00:00.000Z',
      duration_minutes: 60,
    });

    const { grant } = await dbStore.approveRequest({
      request_id: req.id,
      supervisor_id: ashaSupervisorId,
      comments: 'Approved for 11:00 schedule',
    });

    expect(grant).toBeDefined();
    expect(grant?.status).toBe('SCHEDULED');

    // Check validity at 10:30 (before start)
    const preCheck = dbStore.checkGrantValidity(grant!.id, new Date('2026-11-23T10:30:00.000Z'));
    expect(preCheck.isValid).toBe(false);
    expect(preCheck.status).toBe('SCHEDULED');

    // Advance time to 11:00:00 (exact start time)
    dbStore.setMockTime('2026-11-23T11:00:00.000Z');
    await dbStore.expireGrants(); // background sweep

    const activeCheck = dbStore.checkGrantValidity(grant!.id, new Date('2026-11-23T11:00:00.000Z'));
    expect(activeCheck.isValid).toBe(true);
    expect(activeCheck.status).toBe('ACTIVE');
    expect(activeCheck.timeRemainingSeconds).toBe(3600);
  });

  it('automatically marks grant EXPIRED when current_time reaches or exceeds expiry_time', async () => {
    dbStore.setMockTime('2026-11-23T10:00:00.000Z');

    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Short testing window',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 30, // expires at 10:30:00
    });

    const { grant } = await dbStore.approveRequest({
      request_id: req.id,
      supervisor_id: ashaSupervisorId,
    });

    expect(grant?.status).toBe('ACTIVE');

    // Advance time to 10:29:59 (1 second before expiry)
    const validCheck = dbStore.checkGrantValidity(grant!.id, new Date('2026-11-23T10:29:59.000Z'));
    expect(validCheck.isValid).toBe(true);
    expect(validCheck.timeRemainingSeconds).toBe(1);

    // Advance time to 10:30:00 (exact expiry boundary)
    dbStore.setMockTime('2026-11-23T10:30:00.000Z');
    const expiredCount = await dbStore.expireGrants();
    expect(expiredCount).toBe(1);

    // Check validity at 10:30:00
    const postCheck = dbStore.checkGrantValidity(grant!.id, new Date('2026-11-23T10:30:00.000Z'));
    expect(postCheck.isValid).toBe(false);
    expect(postCheck.status).toBe('EXPIRED');

    // Verify audit log has recorded the automatic expiration
    const expiryAudit = dbStore.auditLogs.find(
      (l) => l.action === 'GRANT_EXPIRED' && l.target_id === grant!.id
    );
    expect(expiryAudit).toBeDefined();
    expect(expiryAudit?.outcome).toBe('SUCCESS');
    expect(expiryAudit?.actor_role).toBe('SYSTEM');
  });

  it('ensures an expired grant can never become active again', async () => {
    dbStore.setMockTime('2026-11-23T10:00:00.000Z');

    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Window check',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 15,
    });

    const { grant } = await dbStore.approveRequest({
      request_id: req.id,
      supervisor_id: ashaSupervisorId,
    });

    // Advance time 2 hours past expiry
    dbStore.setMockTime('2026-11-23T12:00:00.000Z');
    await dbStore.expireGrants();

    const g = dbStore.grants.get(grant!.id)!;
    expect(g.status).toBe('EXPIRED');

    // Even if expireGrants runs multiple times, status remains EXPIRED
    await dbStore.expireGrants();
    expect(g.status).toBe('EXPIRED');
    expect(dbStore.checkGrantValidity(g.id).isValid).toBe(false);
  });
});
