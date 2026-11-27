import { describe, it, expect, beforeEach } from 'vitest';
import { dbStore } from '../src/services/dbStore.js';

describe('Requirement R5 — Complete Audit Logging', () => {
  const karanVendorId = 'u0000000-0000-0000-0000-000000000003';
  const ashaSupervisorId = 'u0000000-0000-0000-0000-000000000001';
  const plc05MediumAssetId = 'a0000000-0000-0000-0000-000000000002';

  beforeEach(() => {
    dbStore.seed();
    dbStore.setMockTime('2026-11-23T10:00:00.000Z');
  });

  it('records every successful action across the entire lifecycle', async () => {
    const initialLogCount = dbStore.auditLogs.length;

    // 1. Create request
    const req = await dbStore.createAccessRequest({
      vendor_id: karanVendorId,
      asset_id: plc05MediumAssetId,
      reason: 'Lifecycle audit test run',
      start_time: '2026-11-23T10:00:00.000Z',
      duration_minutes: 30,
    });

    const createLog = dbStore.auditLogs.find(
      (l) => l.action === 'REQUEST_CREATED' && l.target_id === req.id
    );
    expect(createLog).toBeDefined();
    expect(createLog?.outcome).toBe('SUCCESS');
    expect(createLog?.actor_id).toBe(karanVendorId);
    expect(createLog?.asset_tag).toBe('PLC-05');

    // 2. Approve request
    const { grant } = await dbStore.approveRequest({
      request_id: req.id,
      supervisor_id: ashaSupervisorId,
      comments: 'Full audit verification',
    });

    const approveLog = dbStore.auditLogs.find(
      (l) => l.action === 'REQUEST_APPROVED' && l.target_id === req.id
    );
    expect(approveLog).toBeDefined();
    expect(approveLog?.outcome).toBe('SUCCESS');
    expect(approveLog?.actor_id).toBe(ashaSupervisorId);

    const grantCreateLog = dbStore.auditLogs.find(
      (l) => l.action === 'GRANT_CREATED' && l.target_id === grant!.id
    );
    expect(grantCreateLog).toBeDefined();
    expect(grantCreateLog?.outcome).toBe('SUCCESS');

    // 3. Revoke grant
    await dbStore.revokeGrant({
      grant_id: grant!.id,
      user_id: ashaSupervisorId,
      reason: 'Audit lifecycle end test',
    });

    const revokeLog = dbStore.auditLogs.find(
      (l) => l.action === 'GRANT_REVOKED' && l.target_id === grant!.id
    );
    expect(revokeLog).toBeDefined();
    expect(revokeLog?.outcome).toBe('SUCCESS');

    expect(dbStore.auditLogs.length).toBeGreaterThan(initialLogCount + 3);
  });

  it('records refused/unauthorized actions without altering state', async () => {
    const requestsBefore = dbStore.requests.size;

    // Vendor trying to approve non-existent or other request
    try {
      await dbStore.approveRequest({
        request_id: 'any-id',
        supervisor_id: karanVendorId,
      });
    } catch (e) {
      // expected
    }

    const refusedAudit = dbStore.auditLogs.find(
      (l) => l.action === 'REQUEST_APPROVAL_ATTEMPT' && l.outcome === 'DENIED'
    );

    expect(refusedAudit).toBeDefined();
    expect(refusedAudit?.actor_id).toBe(karanVendorId);
    expect(refusedAudit?.actor_role).toBe('VENDOR');
    expect(refusedAudit?.reason).toContain('Only authorized supervisors can approve requests');

    // Ensure state was untouched
    expect(dbStore.requests.size).toBe(requestsBefore);
  });

  it('preserves complete details payload including IP, user agent, and timestamps', async () => {
    const log = dbStore.appendAuditLog({
      actor_id: ashaSupervisorId,
      actor_role: 'SUPERVISOR',
      actor_email: 'asha@kvwb.water.gov',
      action: 'SECURITY_TEST_CHECK',
      target_type: 'SYSTEM',
      target_id: 'TEST-01',
      outcome: 'SUCCESS',
      reason: 'Automated verification check',
      details: { testCase: 'R5-Attributes', result: 'VALID' },
      ip_address: '192.168.1.105',
      user_agent: 'KVWB-AutomatedTest/2.0',
    });

    expect(log.timestamp).toBeDefined();
    expect(log.details.testCase).toBe('R5-Attributes');
    expect(log.ip_address).toBe('192.168.1.105');
    expect(log.user_agent).toBe('KVWB-AutomatedTest/2.0');
  });
});
