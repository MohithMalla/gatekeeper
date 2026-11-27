import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { dbStore } from '../src/services/dbStore.js';
import { generateToken } from '../src/utils/jwt.js';

describe('Autonomous SOC Threat Kill-Switch (Rule R4 Enforcement)', () => {
  let supervisorToken: string;
  let vendorToken: string;

  beforeEach(() => {
    dbStore.seed();
    dbStore.setMockTime('2026-11-23T10:00:00.000Z');

    const asha = dbStore.profiles.get('u0000000-0000-0000-0000-000000000001')!;
    const karan = dbStore.profiles.get('u0000000-0000-0000-0000-000000000003')!;

    supervisorToken = generateToken(asha);
    vendorToken = generateToken(karan);
  });

  it('rejects unauthorized invocation by vendors with 403', async () => {
    const res = await request(app)
      .post('/api/system/simulate-threat')
      .set('Authorization', `Bearer ${vendorToken}`)
      .send({
        asset_tag: 'PLC-07',
        threat_type: 'UNAUTHORIZED_SETPOINT_WRITE_DETECTED',
      });

    expect(res.status).toBe(403);
  });

  it('allows supervisor to trigger kill-switch, revokes active grants, and logs intervention audit record', async () => {
    // 1. Create a medium-risk request & grant for PLC-05
    const reqRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${vendorToken}`)
      .send({
        asset_id: 'a0000000-0000-0000-0000-000000000002', // PLC-05
        duration_minutes: 60,
        reason: 'Pump diagnostic for testing kill-switch',
        start_time: '2026-11-23T10:00:00.000Z',
      });

    expect(reqRes.status).toBe(201);
    const requestId = reqRes.body.request.id;

    // 2. Approve request as supervisor to create ACTIVE grant
    const approveRes = await request(app)
      .post(`/api/requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ comments: 'Authorized' });

    expect(approveRes.status).toBe(200);
    const grantId = approveRes.body.grant.id;

    // Verify grant is ACTIVE
    const grantBefore = dbStore.grants.get(grantId);
    expect(grantBefore?.status).toBe('ACTIVE');

    // 3. Trigger Autonomous SOC Kill-Switch on PLC-05
    const killRes = await request(app)
      .post('/api/system/simulate-threat')
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({
        asset_tag: 'PLC-05',
        threat_type: 'ANOMALOUS_RAPID_CYCLING',
      });

    expect(killRes.status).toBe(200);
    expect(killRes.body.success).toBe(true);
    expect(killRes.body.threat.asset_tag).toBe('PLC-05');
    expect(killRes.body.threat.revoked_count).toBeGreaterThanOrEqual(1);

    // Verify grant is now REVOKED (Rule R4)
    const grantAfter = dbStore.grants.get(grantId);
    expect(grantAfter?.status).toBe('REVOKED');
    expect(grantAfter?.revoked).toBe(true);

    // Verify Audit Trail contains AUTONOMOUS_SOC_INTERVENTION
    const auditLogs = Array.from(dbStore.auditLogs.values());
    const socLog = auditLogs.find((l) => l.action === 'AUTONOMOUS_SOC_INTERVENTION');
    expect(socLog).toBeDefined();
    expect(socLog?.asset_tag).toBe('PLC-05');
  });
});
