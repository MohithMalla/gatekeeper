/**
 * SKOPIA AI CASE STUDY · PART B1 — SOFTWARE DEVELOPER
 * Functional Policy Decision Engine
 *
 * Signature: decide(request, approver, now)
 * Returns allow or deny with an explanatory reason, enforcing Requirements R2 and R3.
 * Pure function with zero side-effects and zero database dependencies.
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
 * Evaluates whether an access request can be approved by the given approver at the given time.
 * Enforces:
 *   - R2: Only supervisors can approve, never their own request, high-risk needs two distinct supervisors.
 *   - R3: Request time window must not have elapsed relative to `now`.
 */
export function decide(
  request: DecisionRequest,
  approver: DecisionApprover,
  now: string | Date = new Date()
): DecisionResult {
  const currentTime = new Date(now).getTime();
  if (isNaN(currentTime)) {
    return {
      decision: 'DENY',
      reason: 'Invalid evaluation timestamp format for "now"',
    };
  }

  // 1. Enforce R2: Approver Role Check
  if (approver.role !== 'SUPERVISOR' && approver.role !== 'ADMIN') {
    return {
      decision: 'DENY',
      reason: 'Rule R2 Violation: Vendors and unauthorized roles are strictly forbidden from approving access requests.',
    };
  }

  // 2. Enforce R2: Self-Approval Prohibition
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

  // 3. Enforce Current Request Lifecycle State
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

  // 4. Enforce R3: Window Expiry Check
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

  // 5. Enforce R2: Duplicate Approval Prevention (Same supervisor cannot sign off twice)
  const priorApproval = request.approvals.find(
    (a) => a.supervisor_id === approver.id && a.decision === 'APPROVED'
  );
  if (priorApproval) {
    return {
      decision: 'DENY',
      reason: 'Rule R2 Violation: Multi-supervisor workflow requires distinct supervisors. Supervisor has already approved this request in a previous step.',
    };
  }

  // 6. Enforce R2: Medium-Risk Assets (1 Approver Required)
  if (request.asset.risk_level === 'MEDIUM') {
    return {
      decision: 'ALLOW',
      reason: 'Rule R2: Medium-risk asset approved by authorized supervisor. 1-supervisor threshold satisfied.',
      next_status: 'APPROVED',
      grant_eligible: true,
    };
  }

  // 7. Enforce R2: High-Risk Assets (2 Distinct Approvers Required)
  if (request.asset.risk_level === 'HIGH') {
    const existingApprovedSteps = request.approvals.filter((a) => a.decision === 'APPROVED');

    if (existingApprovedSteps.length === 0) {
      return {
        decision: 'ALLOW',
        reason: 'Rule R2: Step 1 of 2 approved for high-risk asset. Request transitioned to WAITING_FOR_SECOND_APPROVAL.',
        next_status: 'WAITING_FOR_SECOND_APPROVAL',
        grant_eligible: false,
      };
    }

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

  return {
    decision: 'DENY',
    reason: 'Unknown or unhandled risk level specification.',
  };
}
