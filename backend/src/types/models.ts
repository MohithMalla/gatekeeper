export type UserRole = 'VENDOR' | 'SUPERVISOR' | 'ADMIN';

export type Shift = 'Day Shift' | 'Night Shift' | null;

export type RiskLevel = 'MEDIUM' | 'HIGH';

export type AssetStatus = 'ONLINE' | 'MAINTENANCE' | 'OFFLINE';

export type RequestStatus = 'PENDING' | 'WAITING_FOR_SECOND_APPROVAL' | 'APPROVED' | 'REJECTED';

export type GrantStatus = 'SCHEDULED' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';

export type AuditOutcome = 'SUCCESS' | 'DENIED' | 'FAILURE';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  organization: string;
  shift?: Shift;
  created_at: string;
  updated_at: string;
}

export interface Asset {
  id: string;
  tag: string;
  name: string;
  description: string;
  risk_level: RiskLevel;
  criticality: string;
  status: AssetStatus;
  created_at: string;
}

export interface AccessRequest {
  id: string;
  vendor_id: string;
  asset_id: string;
  reason: string;
  start_time: string;
  duration_minutes: number;
  status: RequestStatus;
  rejection_reason?: string | null;
  rejected_by?: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  vendor?: Profile;
  asset?: Asset;
  approvals?: Approval[];
  grant?: Grant;
}

export interface Approval {
  id: string;
  request_id: string;
  supervisor_id: string;
  step_number: number;
  decision: 'APPROVED' | 'REJECTED';
  comments?: string | null;
  created_at: string;
  supervisor?: Profile;
}

export interface Grant {
  id: string;
  request_id: string;
  vendor_id: string;
  asset_id: string;
  start_time: string;
  expiry_time: string;
  status: GrantStatus;
  revoked: boolean;
  revoked_at?: string | null;
  revoked_by?: string | null;
  revocation_reason?: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  vendor?: Profile;
  asset?: Asset;
  request?: AccessRequest;
  revoked_by_user?: Profile;
}

export interface AuditLog {
  id: string;
  actor_id?: string | null;
  actor_role: string;
  actor_email?: string | null;
  action: string;
  target_type: string;
  target_id?: string | null;
  asset_id?: string | null;
  asset_tag?: string | null;
  outcome: AuditOutcome;
  reason?: string | null;
  details: Record<string, any>;
  ip_address?: string | null;
  user_agent?: string | null;
  timestamp: string;
}
