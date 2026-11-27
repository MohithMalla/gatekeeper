import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { dbStore } from '../src/services/dbStore.js';
import { generateToken } from '../src/utils/jwt.js';

describe('GateKeeper REST API Integration Tests', () => {
  let ashaToken: string;
  let karanToken: string;
  let adminToken: string;

  beforeEach(() => {
    dbStore.seed();
    dbStore.setMockTime('2026-11-23T10:00:00.000Z');

    const asha = dbStore.profiles.get('u0000000-0000-0000-0000-000000000001')!;
    const karan = dbStore.profiles.get('u0000000-0000-0000-0000-000000000003')!;
    const admin = dbStore.profiles.get('u0000000-0000-0000-0000-000000000005')!;

    ashaToken = generateToken(asha);
    karanToken = generateToken(karan);
    adminToken = generateToken(admin);
  });

  it('POST /api/auth/login authenticates with valid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'asha@kvwb.water.gov',
        password: 'Asha@GateKeeper2026!',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('SUPERVISOR');
  });

  it('POST /api/auth/login rejects invalid credentials and logs denial', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'asha@kvwb.water.gov',
        password: 'WrongPassword123!',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);

    const audit = dbStore.auditLogs.find(
      (l) => l.action === 'AUTH_LOGIN_FAILED' && l.actor_email === 'asha@kvwb.water.gov'
    );
    expect(audit).toBeDefined();
  });

  it('GET /api/assets returns the 4 plant assets with risk ratings', async () => {
    const res = await request(app)
      .get('/api/assets')
      .set('Authorization', `Bearer ${karanToken}`);

    expect(res.status).toBe(200);
    expect(res.body.assets.length).toBe(4);
    const tags = res.body.assets.map((a: any) => a.tag);
    expect(tags).toContain('PLC-03');
    expect(tags).toContain('PLC-05');
    expect(tags).toContain('PLC-07');
    expect(tags).toContain('HMI-02');
  });

  it('POST /api/requests creates a request when vendor submits valid payload', async () => {
    const res = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${karanToken}`)
      .send({
        asset_id: 'a0000000-0000-0000-0000-000000000002',
        reason: 'Quarterly predictive maintenance diagnostic on pump bearings',
        start_time: '2026-11-23T10:00:00.000Z',
        duration_minutes: 60,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.request.status).toBe('PENDING');
  });

  it('POST /api/requests/:id/approve allows supervisor approval and creates grant', async () => {
    // 1. Karan creates request
    const createRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${karanToken}`)
      .send({
        asset_id: 'a0000000-0000-0000-0000-000000000002',
        reason: 'Testing intake valves',
        start_time: '2026-11-23T10:00:00.000Z',
        duration_minutes: 60,
      });

    const requestId = createRes.body.request.id;

    // 2. Asha approves request
    const approveRes = await request(app)
      .post(`/api/requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${ashaToken}`)
      .send({ comments: 'Authorized by Day Supervisor' });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.success).toBe(true);
    expect(approveRes.body.grant).toBeDefined();
    expect(approveRes.body.grant.status).toBe('ACTIVE');
  });

  it('POST /api/requests/:id/approve forbids vendors from approving', async () => {
    const createRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${karanToken}`)
      .send({
        asset_id: 'a0000000-0000-0000-0000-000000000002',
        reason: 'Testing intake valves',
        start_time: '2026-11-23T10:00:00.000Z',
        duration_minutes: 60,
      });

    const requestId = createRes.body.request.id;

    // Vendor attempts to approve
    const approveRes = await request(app)
      .post(`/api/requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${karanToken}`)
      .send({ comments: 'Vendor self approval attempt' });

    expect(approveRes.status).toBe(403);
    expect(approveRes.body.error).toContain('Only supervisors can approve');
  });

  it('GET /api/audit is accessible to supervisors and denied to vendors', async () => {
    // Supervisor access
    const supervisorRes = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${ashaToken}`);
    expect(supervisorRes.status).toBe(200);
    expect(supervisorRes.body.logs).toBeDefined();

    // Vendor access
    const vendorRes = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${karanToken}`);
    expect(vendorRes.status).toBe(403);
  });

  it('GET /api/stats returns verified system statistics', async () => {
    const res = await request(app)
      .get('/api/stats')
      .set('Authorization', `Bearer ${ashaToken}`);

    expect(res.status).toBe(200);
    expect(res.body.stats).toBeDefined();
    expect(typeof res.body.stats.totalRequests).toBe('number');
    expect(typeof res.body.stats.activeGrants).toBe('number');
  });
});
