import { describe, it, expect } from 'vitest';
import { decide, DecisionRequest, DecisionApprover } from '../src/engine/decide.js';

describe('Part B1 · Functional Decision Engine: decide(request, approver, now)', () => {
  const ashaSupervisor: DecisionApprover = {
    id: 'u0000000-0000-0000-0000-000000000001',
    role: 'SUPERVISOR',
    email: 'asha@kvwb.water.gov',
    full_name: 'Asha Patel (Day Shift)',
  };

  const joelSupervisor: DecisionApprover = {
    id: 'u0000000-0000-0000-0000-000000000002',
    role: 'SUPERVISOR',
    email: 'joel@kvwb.water.gov',
    full_name: 'Joel Vance (Night Shift)',
  };

  const karanVendor: DecisionApprover = {
    id: 'u0000000-0000-0000-0000-000000000003',
    role: 'VENDOR',
    email: 'karan@aquilonpumps.com',
    full_name: 'Karan Sharma',
  };

  const baseMediumRequest: DecisionRequest = {
    id: 'req-001',
    vendor_id: 'u0000000-0000-0000-0000-000000000003',
    vendor_email: 'karan@aquilonpumps.com',
    asset_id: 'a0000000-0000-0000-0000-000000000002',
    asset: { tag: 'PLC-05', risk_level: 'MEDIUM' },
    reason: 'Inspect suction impeller bearings',
    start_time: '2026-11-27T10:00:00.000Z',
    duration_minutes: 60,
    status: 'PENDING',
    approvals: [],
  };

  const baseHighRequest: DecisionRequest = {
    id: 'req-002',
    vendor_id: 'u0000000-0000-0000-0000-000000000003',
    vendor_email: 'karan@aquilonpumps.com',
    asset_id: 'a0000000-0000-0000-0000-000000000003',
    asset: { tag: 'PLC-07', risk_level: 'HIGH' },
    reason: 'Emergency chlorine dosing pump calibration',
    start_time: '2026-11-27T10:00:00.000Z',
    duration_minutes: 60,
    status: 'PENDING',
    approvals: [],
  };

  const validEvaluationTime = '2026-11-27T10:15:00.000Z'; // 15 mins into the 60 min window

  describe('Requirement R2 Enforcement (Supervisor Approvals & Dual Custody)', () => {
    it('DENIES approval if the approver is a vendor', () => {
      const result = decide(baseMediumRequest, karanVendor, validEvaluationTime);
      expect(result.decision).toBe('DENY');
      expect(result.reason).toContain('Rule R2');
      expect(result.reason).toContain('Vendors');
    });

    it('DENIES approval if a supervisor attempts to approve their own request (Self-Approval Check)', () => {
      const selfRequest: DecisionRequest = {
        ...baseMediumRequest,
        vendor_id: ashaSupervisor.id,
        vendor_email: ashaSupervisor.email,
      };

      const result = decide(selfRequest, ashaSupervisor, validEvaluationTime);
      expect(result.decision).toBe('DENY');
      expect(result.reason).toContain('Supervisors are strictly forbidden from approving their own');
    });

    it('ALLOWS medium-risk asset approval by a single supervisor with instant grant eligibility', () => {
      const result = decide(baseMediumRequest, ashaSupervisor, validEvaluationTime);
      expect(result.decision).toBe('ALLOW');
      expect(result.next_status).toBe('APPROVED');
      expect(result.grant_eligible).toBe(true);
      expect(result.reason).toContain('1-supervisor threshold satisfied');
    });

    it('transitions high-risk asset to WAITING_FOR_SECOND_APPROVAL on first supervisor sign-off', () => {
      const result = decide(baseHighRequest, ashaSupervisor, validEvaluationTime);
      expect(result.decision).toBe('ALLOW');
      expect(result.next_status).toBe('WAITING_FOR_SECOND_APPROVAL');
      expect(result.grant_eligible).toBe(false);
      expect(result.reason).toContain('Step 1 of 2 approved');
    });

    it('DENIES the same supervisor from providing the second approval on high-risk assets', () => {
      const requestWithFirstApproval: DecisionRequest = {
        ...baseHighRequest,
        status: 'WAITING_FOR_SECOND_APPROVAL',
        approvals: [
          {
            supervisor_id: ashaSupervisor.id,
            step_number: 1,
            decision: 'APPROVED',
          },
        ],
      };

      const result = decide(requestWithFirstApproval, ashaSupervisor, validEvaluationTime);
      expect(result.decision).toBe('DENY');
      expect(result.reason).toContain('distinct supervisors');
    });

    it('ALLOWS a distinct second supervisor to complete high-risk approval and grant authorization', () => {
      const requestWithFirstApproval: DecisionRequest = {
        ...baseHighRequest,
        status: 'WAITING_FOR_SECOND_APPROVAL',
        approvals: [
          {
            supervisor_id: ashaSupervisor.id,
            step_number: 1,
            decision: 'APPROVED',
          },
        ],
      };

      const result = decide(requestWithFirstApproval, joelSupervisor, validEvaluationTime);
      expect(result.decision).toBe('ALLOW');
      expect(result.next_status).toBe('APPROVED');
      expect(result.grant_eligible).toBe(true);
      expect(result.reason).toContain('High-risk dual-custody satisfied');
    });
  });

  describe('Requirement R3 Enforcement (Time Window Validity)', () => {
    it('DENIES approval if the current evaluation time has already passed the access window expiry', () => {
      // Access window: 10:00 to 11:00 UTC
      // Evaluation time: 11:01 UTC (1 min expired)
      const expiredNow = '2026-11-27T11:01:00.000Z';
      const result = decide(baseMediumRequest, ashaSupervisor, expiredNow);

      expect(result.decision).toBe('DENY');
      expect(result.reason).toContain('Rule R3 Violation');
      expect(result.reason).toContain('already expired');
    });

    it('ALLOWS approval when evaluated before the start time (future window)', () => {
      // Evaluation time: 09:30 UTC (30 mins before start)
      const futureNow = '2026-11-27T09:30:00.000Z';
      const result = decide(baseMediumRequest, ashaSupervisor, futureNow);

      expect(result.decision).toBe('ALLOW');
      expect(result.next_status).toBe('APPROVED');
    });

    it('DENIES approval at the exact boundary millisecond of expiry', () => {
      // Expiry is exactly 11:00:00.000Z
      const exactExpiryTime = '2026-11-27T11:00:00.000Z';
      const result = decide(baseMediumRequest, ashaSupervisor, exactExpiryTime);

      expect(result.decision).toBe('DENY');
      expect(result.reason).toContain('Rule R3 Violation');
    });
  });

  describe('Defensive & Lifecycle State Invalidation', () => {
    it('DENIES approval if the request is already REJECTED', () => {
      const rejectedRequest: DecisionRequest = {
        ...baseMediumRequest,
        status: 'REJECTED',
      };
      const result = decide(rejectedRequest, ashaSupervisor, validEvaluationTime);
      expect(result.decision).toBe('DENY');
      expect(result.reason).toContain('Cannot approve a request that has already been rejected');
    });

    it('DENIES approval if the request is already APPROVED', () => {
      const approvedRequest: DecisionRequest = {
        ...baseMediumRequest,
        status: 'APPROVED',
      };
      const result = decide(approvedRequest, ashaSupervisor, validEvaluationTime);
      expect(result.decision).toBe('DENY');
      expect(result.reason).toContain('already been fully approved');
    });
  });
});
