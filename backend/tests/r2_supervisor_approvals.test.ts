import { describe, it, expect, beforeEach } from 'vitest';
import { dbStore } from '../src/services/dbStore.js';

describe('Requirement R2 — Supervisor Approvals & Multi-Supervisor Workflow', () => {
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

  it('Scenario 1: Medium-risk request requires 1 supervisor and transitions directly to APPROVED with grant', async () => {
    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Check raw water intake pump #2 differential pressure sensors',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 60,
    });

    const { request: approvedReq, grant } = await dbStore.approveRequest({
      request_id: req.id,
      supervisor_id: ashaSupervisorId,
      comments: 'Approved for intake maintenance window.',
    });

    expect(approvedReq.status).toBe('APPROVED');
    expect(grant).toBeDefined();
    expect(grant?.asset_id).toBe(plc05MediumAssetId);
    expect(grant?.vendor_id).toBe(karanVendorId);
    expect(grant?.status).toBe('ACTIVE');
  });

  it('Scenario 2: High-risk request requires two distinct supervisors', async () => {
    const req = await dbStore.createAccessRequest({
      vendor_id: meeraVendorId,
      asset_id: plc07HighAssetId,
      reason: 'Recalibrate chlorine dosing stroke length actuator on dosing pump 1',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 45,
    });

    // 1st approval by Asha
    const step1 = await dbStore.approveRequest({
      request_id: req.id,
      supervisor_id: ashaSupervisorId,
      comments: 'First approval granted. Reviewed dosing hazard analysis.',
    });

    expect(step1.request.status).toBe('WAITING_FOR_SECOND_APPROVAL');
    expect(step1.grant).toBeUndefined(); // Grant NOT created yet!

    // 2nd approval by Joel
    const step2 = await dbStore.approveRequest({
      request_id: req.id,
      supervisor_id: joelSupervisorId,
      comments: 'Second approval granted. Night shift water quality verified.',
    });

    expect(step2.request.status).toBe('APPROVED');
    expect(step2.grant).toBeDefined();
    expect(step2.grant?.asset_id).toBe(plc07HighAssetId);
    expect(step2.grant?.status).toBe('ACTIVE');
  });

  it('prevents duplicate approval by the same supervisor on a high-risk request', async () => {
    const req = await dbStore.createAccessRequest({
      vendor_id: meeraVendorId,
      asset_id: plc07HighAssetId,
      reason: 'Recalibrate chlorine dosing stroke length actuator',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 45,
    });

    // Asha approves first time
    await dbStore.approveRequest({
      request_id: req.id,
      supervisor_id: ashaSupervisorId,
      comments: 'First approval by Asha',
    });

    // Asha attempts to approve second time
    await expect(
      dbStore.approveRequest({
        request_id: req.id,
        supervisor_id: ashaSupervisorId,
        comments: 'Asha attempting duplicate approval',
      })
    ).rejects.toThrow(/Supervisor has already approved this request/);
  });

  it('prevents vendors from approving requests', async () => {
    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Routine sensor swap',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 30,
    });

    await expect(
      dbStore.approveRequest({
        request_id: req.id,
        supervisor_id: meeraVendorId, // Vendor trying to approve!
        comments: 'Vendor unauthorized approval',
      })
    ).rejects.toThrow(/Only supervisors can approve/);

    const audit = dbStore.auditLogs.find(
      (l) => l.action === 'REQUEST_APPROVAL_ATTEMPT' && l.outcome === 'DENIED'
    );
    expect(audit).toBeDefined();
  });

  it('prevents self-approval if a supervisor ever submits a request as vendor', async () => {
    // Manually register request with vendor_id = asha
    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Maintenance run',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 30,
    });
    // Set requester to asha to simulate self-approval attempt
    req.vendor_id = ashaSupervisorId;

    await expect(
      dbStore.approveRequest({
        request_id: req.id,
        supervisor_id: ashaSupervisorId,
      })
    ).rejects.toThrow(/Cannot approve own request/);
  });

  it('Scenario 3: Supervisor can reject a request with mandatory reason', async () => {
    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Test maintenance',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 30,
    });

    const rejectedReq = await dbStore.rejectRequest({
      request_id: req.id,
      supervisor_id: ashaSupervisorId,
      reason: 'Plant currently operating under peak storm intake capacity; deferred.',
    });

    expect(rejectedReq.status).toBe('REJECTED');
    expect(rejectedReq.rejection_reason).toContain('peak storm intake capacity');

    // Verify no grant was created
    const grants = Array.from(dbStore.grants.values()).filter((g) => g.request_id === req.id);
    expect(grants.length).toBe(0);
  });
});
