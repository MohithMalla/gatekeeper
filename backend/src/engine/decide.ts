/**
 * SKOPIA AI CASE STUDY · PART B1 — SOFTWARE DEVELOPER
 * Policy Decision Engine: decide(request, approver, now)
 *
 * This is a pure function. It has zero external dependencies and zero database calls.
 * You give it a request, an approver, and the current time.
 * It returns ALLOW or DENY with a clear reason, enforcing rules R2 and R3.
 */

export type RiskLevel = 'MEDIUM' | 'HIGH';
export type UserRole = 'VENDOR' | 'SUPERVISOR' | 'ADMIN';

export interface DecisionRequest {
  id: string;
  vendor_id: string;
  vendor_email?: string;
  asset_id: string;
  asset: {
    tag: string;
    risk_level: RiskLevel;
  };
  reason: string;
  start_time: string | Date;
  duration_minutes: number;
  status: 'PENDING' | 'WAITING_FOR_SECOND_APPROVAL' | 'APPROVED' | 'REJECTED';
  approvals: Array<{
    supervisor_id: string;
    step_number: number;
    decision: 'APPROVED' | 'REJECTED';
  }>;
}

export interface DecisionApprover {
  id: string;
  role: UserRole;
  email: string;
  full_name?: string;
}

export interface DecisionResult {
  decision: 'ALLOW' | 'DENY';
  reason: string;
  next_status?: 'APPROVED' | 'WAITING_FOR_SECOND_APPROVAL' | 'REJECTED';
  grant_eligible?: boolean;
}

/**
 * Main decide function:
 * Checks whether this approver can approve this request right now.
 * Enforces Rule R2 (who can approve and 2-supervisor quorum)
 * Enforces Rule R3 (cannot approve if time window already ended)
 */
export function decide(
  request: DecisionRequest,
  approver: DecisionApprover,
  now: string | Date = new Date()
): DecisionResult {
  // First, parse the current time safely
  const currentTime = new Date(now).getTime();
  if (isNaN(currentTime)) {
    return {
      decision: 'DENY',
      reason: 'Invalid evaluation timestamp format for "now"',
    };
  }

  // Check 1: Rule R2 - Only supervisors (or admins) can approve. Vendors cannot approve anything!
  if (approver.role !== 'SUPERVISOR' && approver.role !== 'ADMIN') {
    return {
      decision: 'DENY',
      reason: 'Rule R2 Violation: Vendors and unauthorized roles are strictly forbidden from approving access requests.',
    };
  }

  // Check 2: Rule R2 - You cannot approve your own request (no self-approval)
  const isSameId = approver.id === request.vendor_id;
  const isSameEmail =
    request.vendor_email &&
    approver.email &&
    approver.email.toLowerCase() === request.vendor_email.toLowerCase();

  if (isSameId || isSameEmail) {
    return {
      decision: 'DENY',
      reason: 'Rule R2 Violation: Supervisors are strictly forbidden from approving their own access requests.',
    };
  }

  // Check 3: Check request status - Cannot approve if already rejected or already approved
  if (request.status === 'REJECTED') {
    return {
      decision: 'DENY',
      reason: 'Invalid State: Cannot approve a request that has already been rejected.',
    };
  }

  if (request.status === 'APPROVED') {
    return {
      decision: 'DENY',
      reason: 'Invalid State: Request has already been fully approved and authorized.',
    };
  }

  // Check 4: Rule R3 - If the requested time window has already expired relative to "now", reject it!
  const startTime = new Date(request.start_time).getTime();
  if (isNaN(startTime)) {
    return {
      decision: 'DENY',
      reason: 'Rule R3 Violation: Invalid request start_time format.',
    };
  }

  const expiryTime = startTime + request.duration_minutes * 60 * 1000;
  if (currentTime >= expiryTime) {
    return {
      decision: 'DENY',
      reason: `Rule R3 Violation: The requested access window (${new Date(startTime).toISOString()} to ${new Date(
        expiryTime
      ).toISOString()}) has already expired relative to current time (${new Date(currentTime).toISOString()}).`,
    };
  }

  // Check 5: Rule R2 - The same supervisor cannot approve twice (step 1 and step 2 must be different people)
  const priorApproval = request.approvals.find(
    (a) => a.supervisor_id === approver.id && a.decision === 'APPROVED'
  );
  if (priorApproval) {
    return {
      decision: 'DENY',
      reason: 'Rule R2 Violation: Multi-supervisor workflow requires distinct supervisors. Supervisor has already approved this request in a previous step.',
    };
  }

  // Check 6: Rule R2 - Medium-Risk Assets (like intake pumps PLC-03, PLC-05) only need 1 supervisor
  if (request.asset.risk_level === 'MEDIUM') {
    return {
      decision: 'ALLOW',
      reason: 'Rule R2: Medium-risk asset approved by authorized supervisor. 1-supervisor threshold satisfied.',
      next_status: 'APPROVED',
      grant_eligible: true,
    };
  }

  // Check 7: Rule R2 - High-Risk Assets (like chlorine dosing PLC-07 or main SCADA HMI-02) need 2 supervisors!
  if (request.asset.risk_level === 'HIGH') {
    const existingApprovedSteps = request.approvals.filter((a) => a.decision === 'APPROVED');

    // Step 1: First supervisor signs off -> status becomes WAITING_FOR_SECOND_APPROVAL
    if (existingApprovedSteps.length === 0) {
      return {
        decision: 'ALLOW',
        reason: 'Rule R2: Step 1 of 2 approved for high-risk asset. Request transitioned to WAITING_FOR_SECOND_APPROVAL.',
        next_status: 'WAITING_FOR_SECOND_APPROVAL',
        grant_eligible: false,
      };
    }

    // Step 2: Second different supervisor signs off -> status becomes APPROVED, grant is issued!
    if (existingApprovedSteps.length === 1) {
      return {
        decision: 'ALLOW',
        reason: 'Rule R2: Step 2 of 2 approved by second distinct supervisor. High-risk dual-custody satisfied.',
        next_status: 'APPROVED',
        grant_eligible: true,
      };
    }

    return {
      decision: 'DENY',
      reason: 'Rule R2 Violation: High-risk asset already has required approval quota.',
    };
  }

  // Fallback for unknown risk level
  return {
    decision: 'DENY',
    reason: 'Unknown or unhandled risk level specification.',
  };
}
