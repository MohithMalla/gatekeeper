import { describe, it, expect, beforeEach } from 'vitest';
import { dbStore } from '../src/services/dbStore.js';

describe('Requirement R1 — Vendor Requests', () => {
  const karanVendorId = 'u0000000-0000-0000-0000-000000000003';
  const ashaSupervisorId = 'u0000000-0000-0000-0000-000000000001';
  const plc05MediumAssetId = 'a0000000-0000-0000-0000-000000000002';

  beforeEach(() => {
    dbStore.seed();
    dbStore.setMockTime('2026-11-23T10:00:00.000Z');
  });

  it('allows a vendor to create a valid access request with exact 15-minute boundary', async () => {
    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Routine quarterly impeller inspection and vibration analysis',
      start_time: '2026-11-23T10:15:00.000Z',
      duration_minutes: 15,
    });

    expect(req).toBeDefined();
    expect(req.id).toBeDefined();
    expect(req.duration_minutes).toBe(15);
    expect(req.status).toBe('PENDING');
  });

  it('allows a vendor to create a valid access request with exact 240-minute boundary', async () => {
    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Major pump motor bearing overhaul and thermal imaging tests',
      start_time: '2026-11-23T11:00:00.000Z',
      duration_minutes: 240,
    });

    expect(req).toBeDefined();
    expect(req.duration_minutes).toBe(240);
    expect(req.status).toBe('PENDING');
  });

  it('rejects duration strictly below 15 minutes (e.g. 14 minutes)', async () => {
    await expect(
      dbStore.createAccessRequest({
        vendor_id: karanVendorId,
        asset_id: plc05MediumAssetId,
        reason: 'Quick sensor reboot attempt',
        start_time: '2026-11-23T10:15:00.000Z',
        duration_minutes: 14,
      })
    ).rejects.toThrow(/Duration must be between 15 and 240 minutes/);
  });

  it('rejects duration strictly above 240 minutes (e.g. 241 minutes)', async () => {
    await expect(
      dbStore.createAccessRequest({
        vendor_id: karanVendorId,
        asset_id: plc05MediumAssetId,
        reason: 'All-day multi-shift maintenance overhaul',
        start_time: '2026-11-23T10:15:00.000Z',
        duration_minutes: 241,
      })
    ).rejects.toThrow(/Duration must be between 15 and 240 minutes/);
  });

  it('rejects missing or too short reasons (< 5 characters)', async () => {
    await expect(
      dbStore.createAccessRequest({
        vendor_id: karanVendorId,
        asset_id: plc05MediumAssetId,
        reason: 'fix',
        start_time: '2026-11-23T10:15:00.000Z',
        duration_minutes: 60,
      })
    ).rejects.toThrow(/Reason must be at least 5 characters/);
  });

  it('rejects non-vendor users (e.g. supervisors) from creating access requests', async () => {
    await expect(
      dbStore.createAccessRequest({
        vendor_id: ashaSupervisorId,
        asset_id: plc05MediumAssetId,
        reason: 'Supervisor creating personal access request',
        start_time: '2026-11-23T10:15:00.000Z',
        duration_minutes: 60,
      })
    ).rejects.toThrow(/Only vendors can create access requests/);

    // Verify refused action is captured in audit log
    const audit = dbStore.auditLogs.find(
      (l) => l.action === 'REQUEST_CREATION_ATTEMPT' && l.outcome === 'DENIED'
    );
    expect(audit).toBeDefined();
    expect(audit?.actor_id).toBe(ashaSupervisorId);
    expect(audit?.reason).toContain('Only authenticated vendors can create access requests');
  });

  it('rejects invalid or nonexistent asset IDs', async () => {
    await expect(
      dbStore.createAccessRequest({
        vendor_id: karanVendorId,
        asset_id: '00000000-0000-0000-0000-000000000999',
        reason: 'Valid reason but invalid asset target',
        start_time: '2026-11-23T10:15:00.000Z',
        duration_minutes: 60,
      })
    ).rejects.toThrow(/Asset does not exist/);
  });
});
