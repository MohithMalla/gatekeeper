import { v4 as uuidv4 } from 'uuid';
import {
  Profile,
  Asset,
  AccessRequest,
  Approval,
  Grant,
  AuditLog,
  UserRole,
  RiskLevel,
} from '../types/models.js';
import { getSupabaseClient, isSupabaseConfigured } from '../config/supabase.js';

// Mutex helper for atomic operations
class AsyncMutex {
  private queue: (() => void)[] = [];
  private locked = false;

  async acquire(): Promise<() => void> {
    return new Promise((resolve) => {
      const release = () => {
        if (this.queue.length > 0) {
          const next = this.queue.shift()!;
          next();
        } else {
          this.locked = false;
        }
      };

      if (!this.locked) {
        this.locked = true;
        resolve(release);
      } else {
        this.queue.push(() => resolve(release));
      }
    });
  }
}

export class DatabaseStore {
  public profiles: Map<string, Profile> = new Map();
  public assets: Map<string, Asset> = new Map();
  public requests: Map<string, AccessRequest> = new Map();
  public approvals: Map<string, Approval> = new Map();
  public grants: Map<string, Grant> = new Map();
  public auditLogs: AuditLog[] = [];

  private globalMutex = new AsyncMutex();
  private mockTime: Date | null = null;

  constructor() {
    this.seed();
  }

  public getNow(): Date {
    return this.mockTime ? new Date(this.mockTime) : new Date();
  }

  public setMockTime(date: Date | string | null): void {
    this.mockTime = date ? new Date(date) : null;
  }

  public seed(): void {
    this.profiles.clear();
    this.assets.clear();
    this.requests.clear();
    this.approvals.clear();
    this.grants.clear();
    this.auditLogs = [];

    // Seed Profiles
    const seedProfiles: Profile[] = [
      {
        id: 'u0000000-0000-0000-0000-000000000001',
        email: 'asha@kvwb.water.gov',
        full_name: 'Asha Patel',
        role: 'SUPERVISOR',
        organization: 'Kestrel Valley Water Board',
        shift: 'Day Shift',
        created_at: new Date('2026-10-01T00:00:00Z').toISOString(),
        updated_at: new Date('2026-10-01T00:00:00Z').toISOString(),
      },
      {
        id: 'u0000000-0000-0000-0000-000000000002',
        email: 'joel@kvwb.water.gov',
        full_name: 'Joel Vance',
        role: 'SUPERVISOR',
        organization: 'Kestrel Valley Water Board',
        shift: 'Night Shift',
        created_at: new Date('2026-10-01T00:00:00Z').toISOString(),
        updated_at: new Date('2026-10-01T00:00:00Z').toISOString(),
      },
      {
        id: 'u0000000-0000-0000-0000-000000000003',
        email: 'karan@aquilonpumps.com',
        full_name: 'Karan Sharma',
        role: 'VENDOR',
        organization: 'Aquilon Pumps',
        shift: null,
        created_at: new Date('2026-10-01T00:00:00Z').toISOString(),
        updated_at: new Date('2026-10-01T00:00:00Z').toISOString(),
      },
      {
        id: 'u0000000-0000-0000-0000-000000000004',
        email: 'meera@brightlinecontrols.com',
        full_name: 'Meera Nair',
        role: 'VENDOR',
        organization: 'Brightline Controls',
        shift: null,
        created_at: new Date('2026-10-01T00:00:00Z').toISOString(),
        updated_at: new Date('2026-10-01T00:00:00Z').toISOString(),
      },
      {
        id: 'u0000000-0000-0000-0000-000000000005',
        email: 'admin@kvwb.water.gov',
        full_name: 'Plant Administrator',
        role: 'ADMIN',
        organization: 'Kestrel Valley Water Board',
        shift: null,
        created_at: new Date('2026-10-01T00:00:00Z').toISOString(),
        updated_at: new Date('2026-10-01T00:00:00Z').toISOString(),
      },
    ];

    // Real Supabase Auth & Profile UUIDs
    const supabaseProfileIds: Record<string, string> = {
      'asha@kvwb.water.gov': 'fc165592-1a65-4442-8f75-2c0e51f13d07',
      'joel@kvwb.water.gov': '678ad5ac-6ecd-4e9f-824c-8e2623457f6b',
      'karan@aquilonpumps.com': 'ae4a2580-bad8-43db-8e84-add2d6839dc4',
      'meera@brightlinecontrols.com': 'de9dd9f0-57a4-45f8-9209-fff519dac4ba',
      'admin@kvwb.water.gov': '375cf70e-3130-4a2c-b1c1-04ee75ed24d6',
    };

    for (const p of seedProfiles) {
      const sbId = supabaseProfileIds[p.email];
      const profileToUse: Profile = sbId ? { ...p, id: sbId } : p;
      this.profiles.set(profileToUse.id, profileToUse);
      if (sbId && p.id !== sbId) {
        this.profiles.set(p.id, profileToUse);
      }
    }

    // Seed Assets
    const seedAssets: Asset[] = [
      {
        id: 'a0000000-0000-0000-0000-000000000001',
        tag: 'PLC-03',
        name: 'Filter Backwash',
        description: 'Controls sand and granular activated carbon filter backwash sequences and valving.',
        risk_level: 'MEDIUM',
        criticality: 'ELEVATED',
        status: 'ONLINE',
        created_at: new Date('2026-10-01T00:00:00Z').toISOString(),
      },
      {
        id: 'a0000000-0000-0000-0000-000000000002',
        tag: 'PLC-05',
        name: 'Intake Pumps',
        description: 'Controls raw river water intake suction pumps, variable speed drives, and bar screens.',
        risk_level: 'MEDIUM',
        criticality: 'STANDARD',
        status: 'ONLINE',
        created_at: new Date('2026-10-01T00:00:00Z').toISOString(),
      },
      {
        id: 'a0000000-0000-0000-0000-000000000003',
        tag: 'PLC-07',
        name: 'Chlorine Dosing',
        description: 'CRITICAL chemical feed system governing sodium hypochlorite injection and disinfection dosing setpoints.',
        risk_level: 'HIGH',
        criticality: 'CRITICAL',
        status: 'ONLINE',
        created_at: new Date('2026-10-01T00:00:00Z').toISOString(),
      },
      {
        id: 'a0000000-0000-0000-0000-000000000004',
        tag: 'HMI-02',
        name: 'Operator Screen',
        description: 'Main treatment plant floor SCADA operator terminal with global setpoint override capabilities.',
        risk_level: 'HIGH',
        criticality: 'CRITICAL',
        status: 'ONLINE',
        created_at: new Date('2026-10-01T00:00:00Z').toISOString(),
      },
    ];

    for (const a of seedAssets) {
      this.assets.set(a.id, a);
    }

    // Baseline historical audit log
    this.auditLogs.push({
      id: uuidv4(),
      actor_id: 'u0000000-0000-0000-0000-000000000005',
      actor_role: 'SYSTEM',
      actor_email: 'system@gatekeeper.internal',
      action: 'SECURITY_INCIDENT_BASELINE',
      target_type: 'SYSTEM',
      target_id: 'HISTORICAL-OCT-19',
      asset_id: 'a0000000-0000-0000-0000-000000000003',
      asset_tag: 'PLC-07',
      outcome: 'SUCCESS',
      reason: 'GateKeeper initialized following October 19 02:00 AM unauthorized chlorine dosing setpoint incident on shared VPN.',
      details: {
        incident_timestamp: '2026-10-19T02:00:00Z',
        resolution: 'Transitioned from shared VPN to GateKeeper individual time-limited access grants.',
      },
      ip_address: '127.0.0.1',
      user_agent: 'KVWB-System/1.0',
      timestamp: '2026-10-19T02:15:00.000Z',
    });
  }

  public resolveProfile(id: string): Profile | undefined {
    let p = this.profiles.get(id);
    if (!p) {
      const aliasMap: Record<string, string> = {
        'u0000000-0000-0000-0000-000000000001': 'fc165592-1a65-4442-8f75-2c0e51f13d07',
        'u0000000-0000-0000-0000-000000000002': '678ad5ac-6ecd-4e9f-824c-8e2623457f6b',
        'u0000000-0000-0000-0000-000000000003': 'ae4a2580-bad8-43db-8e84-add2d6839dc4',
        'u0000000-0000-0000-0000-000000000004': 'de9dd9f0-57a4-45f8-9209-fff519dac4ba',
        'u0000000-0000-0000-0000-000000000005': '375cf70e-3130-4a2c-b1c1-04ee75ed24d6',
      };
      const mapped = aliasMap[id];
      if (mapped) p = this.profiles.get(mapped);
    }
    return p;
  }

  public toSbId(profile?: Profile | null): string | null {
    if (!profile) return null;
    const supabaseProfileIds: Record<string, string> = {
      'asha@kvwb.water.gov': 'fc165592-1a65-4442-8f75-2c0e51f13d07',
      'joel@kvwb.water.gov': '678ad5ac-6ecd-4e9f-824c-8e2623457f6b',
      'karan@aquilonpumps.com': 'ae4a2580-bad8-43db-8e84-add2d6839dc4',
      'meera@brightlinecontrols.com': 'de9dd9f0-57a4-45f8-9209-fff519dac4ba',
      'admin@kvwb.water.gov': '375cf70e-3130-4a2c-b1c1-04ee75ed24d6',
    };
    return profile.id.startsWith('u0000') ? (supabaseProfileIds[profile.email] || profile.id) : profile.id;
  }

  // Append-only audit logger
  public appendAuditLog(entry: Omit<AuditLog, 'id' | 'timestamp'> & { timestamp?: string }): AuditLog {
    const log: AuditLog = {
      id: uuidv4(),
      actor_id: entry.actor_id || null,
      actor_role: entry.actor_role,
      actor_email: entry.actor_email || null,
      action: entry.action,
      target_type: entry.target_type,
      target_id: entry.target_id || null,
      asset_id: entry.asset_id || null,
      asset_tag: entry.asset_tag || null,
      outcome: entry.outcome,
      reason: entry.reason || null,
      details: entry.details || {},
      ip_address: entry.ip_address || null,
      user_agent: entry.user_agent || null,
      timestamp: entry.timestamp || this.getNow().toISOString(),
    };
    this.auditLogs.unshift(log); // newest first

    // Asynchronously sync to Supabase if configured
    if (isSupabaseConfigured()) {
      try {
        const supabase = getSupabaseClient();
        const isValidUuid = (val?: string | null) =>
          val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
        
        Promise.resolve(
          supabase
            .from('audit_logs')
            .insert({
              id: log.id,
              actor_id: isValidUuid(log.actor_id) ? log.actor_id : null,
              actor_role: log.actor_role,
              actor_email: log.actor_email,
              action: log.action,
              target_type: log.target_type,
              target_id: isValidUuid(log.target_id) ? log.target_id : null,
              asset_id: isValidUuid(log.asset_id) ? log.asset_id : null,
              asset_tag: log.asset_tag,
              outcome: log.outcome,
              reason: log.reason,
              details: log.details,
              ip_address: log.ip_address,
              user_agent: log.user_agent,
              timestamp: log.timestamp,
            })
        )
          .then(({ error }: any) => {
            if (error) console.error('Supabase audit_logs sync error:', error.message);
          })
          .catch((err: any) => console.error('Supabase audit_logs error:', err));
      } catch (err) {
        // Fall back gracefully
      }
    }

    return log;
  }

  // Create Request (R1: Vendor only, 1 asset, reason >= 5 chars, duration 15-240)
  public async createAccessRequest(params: {
    vendor_id: string;
    asset_id: string;
    reason: string;
    start_time: string;
    duration_minutes: number;
    meta?: { ip_address?: string; user_agent?: string };
  }): Promise<AccessRequest> {
    const release = await this.globalMutex.acquire();
    try {
      const vendor = this.resolveProfile(params.vendor_id);
      if (!vendor || vendor.role !== 'VENDOR') {
        this.appendAuditLog({
          actor_id: params.vendor_id,
          actor_role: vendor ? vendor.role : 'UNKNOWN',
          actor_email: vendor ? vendor.email : 'unknown',
          action: 'REQUEST_CREATION_ATTEMPT',
          target_type: 'REQUEST',
          target_id: null,
          asset_id: params.asset_id,
          asset_tag: this.assets.get(params.asset_id)?.tag,
          outcome: 'DENIED',
          reason: 'Only authenticated vendors can create access requests (R1)',
          details: { error: 'UNAUTHORIZED_ROLE' },
          ip_address: params.meta?.ip_address,
          user_agent: params.meta?.user_agent,
        });
        throw new Error('Unauthorized: Only vendors can create access requests');
      }

      const asset = this.assets.get(params.asset_id);
      if (!asset) {
        this.appendAuditLog({
          actor_id: params.vendor_id,
          actor_role: vendor.role,
          actor_email: vendor.email,
          action: 'REQUEST_CREATION_ATTEMPT',
          target_type: 'REQUEST',
          target_id: null,
          asset_id: params.asset_id,
          outcome: 'DENIED',
          reason: 'Invalid or non-existent asset ID',
          details: { asset_id: params.asset_id },
          ip_address: params.meta?.ip_address,
          user_agent: params.meta?.user_agent,
        });
        throw new Error('Invalid asset: Asset does not exist');
      }

      if (!params.reason || params.reason.trim().length < 5) {
        this.appendAuditLog({
          actor_id: params.vendor_id,
          actor_role: vendor.role,
          actor_email: vendor.email,
          action: 'REQUEST_CREATION_ATTEMPT',
          target_type: 'REQUEST',
          target_id: null,
          asset_id: asset.id,
          asset_tag: asset.tag,
          outcome: 'DENIED',
          reason: 'A clear reason of at least 5 characters is mandatory (R1)',
          details: { error: 'INVALID_REASON' },
          ip_address: params.meta?.ip_address,
          user_agent: params.meta?.user_agent,
        });
        throw new Error('Validation failed: Reason must be at least 5 characters');
      }

      if (
        typeof params.duration_minutes !== 'number' ||
        params.duration_minutes < 15 ||
        params.duration_minutes > 240
      ) {
        this.appendAuditLog({
          actor_id: params.vendor_id,
          actor_role: vendor.role,
          actor_email: vendor.email,
          action: 'REQUEST_CREATION_ATTEMPT',
          target_type: 'REQUEST',
          target_id: null,
          asset_id: asset.id,
          asset_tag: asset.tag,
          outcome: 'DENIED',
          reason: `Invalid duration: ${params.duration_minutes}. Must be between 15 and 240 minutes (R1)`,
          details: { duration_minutes: params.duration_minutes },
          ip_address: params.meta?.ip_address,
          user_agent: params.meta?.user_agent,
        });
        throw new Error('Validation failed: Duration must be between 15 and 240 minutes');
      }

      const startTimeDate = new Date(params.start_time);
      if (isNaN(startTimeDate.getTime())) {
        throw new Error('Validation failed: Invalid start_time format');
      }

      const now = this.getNow();
      const requestId = uuidv4();
      const request: AccessRequest = {
        id: requestId,
        vendor_id: params.vendor_id,
        asset_id: params.asset_id,
        reason: params.reason.trim(),
        start_time: startTimeDate.toISOString(),
        duration_minutes: params.duration_minutes,
        status: 'PENDING',
        created_at: now.toISOString(),
        updated_at: now.toISOString(),
        vendor,
        asset,
        approvals: [],
      };

      this.requests.set(requestId, request);

      if (isSupabaseConfigured()) {
        try {
          const supabase = getSupabaseClient();
          console.log(`[SUPABASE] 🚀 Sending access request to Supabase table "access_requests"...`, {
            id: requestId,
            vendor: vendor.email,
            asset: asset.tag,
            duration: request.duration_minutes,
          });

          const supabaseProfileIds: Record<string, string> = {
            'asha@kvwb.water.gov': 'fc165592-1a65-4442-8f75-2c0e51f13d07',
            'joel@kvwb.water.gov': '678ad5ac-6ecd-4e9f-824c-8e2623457f6b',
            'karan@aquilonpumps.com': 'ae4a2580-bad8-43db-8e84-add2d6839dc4',
            'meera@brightlinecontrols.com': 'de9dd9f0-57a4-45f8-9209-fff519dac4ba',
            'admin@kvwb.water.gov': '375cf70e-3130-4a2c-b1c1-04ee75ed24d6',
          };
          const supabaseVendorId = vendor.id.startsWith('u0000')
            ? (supabaseProfileIds[vendor.email] || vendor.id)
            : vendor.id;

          const { data: sbData, error: sbErr } = await supabase
            .from('access_requests')
            .insert({
              id: requestId,
              vendor_id: supabaseVendorId,
              asset_id: asset.id,
              reason: request.reason,
              start_time: request.start_time,
              duration_minutes: request.duration_minutes,
              status: request.status,
              created_at: request.created_at,
              updated_at: request.updated_at,
            })
            .select();

          if (sbErr) {
            console.error(`[SUPABASE ERROR] ❌ Failed to insert into Supabase:`, sbErr.message);
          } else {
            console.log(`[SUPABASE SUCCESS] ✅ Access request confirmed in Supabase table! Row ID:`, sbData?.[0]?.id);
          }
        } catch (err: any) {
          console.error(`[SUPABASE EXCEPTION] ❌ Error syncing to Supabase:`, err.message);
        }
      } else {
        console.warn(`[SUPABASE WARNING] ⚠️ isSupabaseConfigured() is false. Storing in local memory.`);
      }

      this.appendAuditLog({
        actor_id: params.vendor_id,
        actor_role: vendor.role,
        actor_email: vendor.email,
        action: 'REQUEST_CREATED',
        target_type: 'REQUEST',
        target_id: requestId,
        asset_id: asset.id,
        asset_tag: asset.tag,
        outcome: 'SUCCESS',
        reason: params.reason.trim(),
        details: {
          start_time: request.start_time,
          duration_minutes: request.duration_minutes,
          risk_level: asset.risk_level,
        },
        ip_address: params.meta?.ip_address,
        user_agent: params.meta?.user_agent,
      });

      return request;
    } finally {
      release();
    }
  }

  // Approve Request (R2: Multi-supervisor for HIGH risk, atomic, self-approval prevention)
  public async approveRequest(params: {
    request_id: string;
    supervisor_id: string;
    comments?: string;
    meta?: { ip_address?: string; user_agent?: string };
  }): Promise<{ request: AccessRequest; grant?: Grant }> {
    const release = await this.globalMutex.acquire();
    try {
      const supervisor = this.resolveProfile(params.supervisor_id);
      if (!supervisor || supervisor.role !== 'SUPERVISOR') {
        this.appendAuditLog({
          actor_id: params.supervisor_id,
          actor_role: supervisor ? supervisor.role : 'UNKNOWN',
          actor_email: supervisor ? supervisor.email : 'unknown',
          action: 'REQUEST_APPROVAL_ATTEMPT',
          target_type: 'REQUEST',
          target_id: params.request_id,
          outcome: 'DENIED',
          reason: 'Only authorized supervisors can approve requests (R2)',
          details: { error: 'UNAUTHORIZED_ROLE' },
          ip_address: params.meta?.ip_address,
          user_agent: params.meta?.user_agent,
        });
        throw new Error('Unauthorized: Only supervisors can approve access requests');
      }

      const req = this.requests.get(params.request_id);
      if (!req) {
        throw new Error(`Request not found: ${params.request_id}`);
      }

      const asset = this.assets.get(req.asset_id)!;

      // Self-approval prevention
      if (req.vendor_id === params.supervisor_id) {
        this.appendAuditLog({
          actor_id: params.supervisor_id,
          actor_role: supervisor.role,
          actor_email: supervisor.email,
          action: 'REQUEST_APPROVAL_ATTEMPT',
          target_type: 'REQUEST',
          target_id: req.id,
          asset_id: asset.id,
          asset_tag: asset.tag,
          outcome: 'DENIED',
          reason: 'Supervisor cannot approve their own request (R2)',
          details: { error: 'SELF_APPROVAL_FORBIDDEN' },
          ip_address: params.meta?.ip_address,
          user_agent: params.meta?.user_agent,
        });
        throw new Error('Self-approval forbidden: Cannot approve own request');
      }

      if (req.status !== 'PENDING' && req.status !== 'WAITING_FOR_SECOND_APPROVAL') {
        this.appendAuditLog({
          actor_id: params.supervisor_id,
          actor_role: supervisor.role,
          actor_email: supervisor.email,
          action: 'REQUEST_APPROVAL_ATTEMPT',
          target_type: 'REQUEST',
          target_id: req.id,
          asset_id: asset.id,
          asset_tag: asset.tag,
          outcome: 'DENIED',
          reason: `Request cannot be approved in its current status: ${req.status}`,
          details: { status: req.status },
          ip_address: params.meta?.ip_address,
          user_agent: params.meta?.user_agent,
        });
        throw new Error(`Request cannot be approved in its current status: ${req.status}`);
      }

      // Check duplicate approval by the same supervisor
      const existingApprovals = Array.from(this.approvals.values()).filter(
        (a) => a.request_id === req.id
      );
      if (existingApprovals.some((a) => a.supervisor_id === params.supervisor_id)) {
        this.appendAuditLog({
          actor_id: params.supervisor_id,
          actor_role: supervisor.role,
          actor_email: supervisor.email,
          action: 'REQUEST_APPROVAL_ATTEMPT',
          target_type: 'REQUEST',
          target_id: req.id,
          asset_id: asset.id,
          asset_tag: asset.tag,
          outcome: 'DENIED',
          reason: 'Supervisor has already approved this request (R2 duplicate prevention)',
          details: { error: 'DUPLICATE_SUPERVISOR_APPROVAL' },
          ip_address: params.meta?.ip_address,
          user_agent: params.meta?.user_agent,
        });
        throw new Error('Duplicate approval forbidden: Supervisor has already approved this request');
      }

      const now = this.getNow();
      let grant: Grant | undefined;

      if (asset.risk_level === 'MEDIUM') {
        // Medium risk: 1 supervisor approval required
        const approvalId = uuidv4();
        const approval: Approval = {
          id: approvalId,
          request_id: req.id,
          supervisor_id: params.supervisor_id,
          step_number: 1,
          decision: 'APPROVED',
          comments: params.comments || null,
          created_at: now.toISOString(),
          supervisor,
        };
        this.approvals.set(approvalId, approval);

        req.status = 'APPROVED';
        req.updated_at = now.toISOString();
        req.approvals = [...(req.approvals || []), approval];

        // Create grant atomically
        grant = await this.internalCreateGrant(req, asset);

        this.appendAuditLog({
          actor_id: params.supervisor_id,
          actor_role: supervisor.role,
          actor_email: supervisor.email,
          action: 'REQUEST_APPROVED',
          target_type: 'REQUEST',
          target_id: req.id,
          asset_id: asset.id,
          asset_tag: asset.tag,
          outcome: 'SUCCESS',
          reason: params.comments || 'Medium-risk request approved by supervisor',
          details: {
            step_number: 1,
            risk_level: 'MEDIUM',
            grant_id: grant.id,
          },
          ip_address: params.meta?.ip_address,
          user_agent: params.meta?.user_agent,
        });
      } else {
        // High risk: 2 distinct supervisors required
        if (req.status === 'PENDING') {
          const approvalId = uuidv4();
          const approval: Approval = {
            id: approvalId,
            request_id: req.id,
            supervisor_id: params.supervisor_id,
            step_number: 1,
            decision: 'APPROVED',
            comments: params.comments || null,
            created_at: now.toISOString(),
            supervisor,
          };
          this.approvals.set(approvalId, approval);

          req.status = 'WAITING_FOR_SECOND_APPROVAL';
          req.updated_at = now.toISOString();
          req.approvals = [...(req.approvals || []), approval];

          this.appendAuditLog({
            actor_id: params.supervisor_id,
            actor_role: supervisor.role,
            actor_email: supervisor.email,
            action: 'REQUEST_FIRST_APPROVAL',
            target_type: 'REQUEST',
            target_id: req.id,
            asset_id: asset.id,
            asset_tag: asset.tag,
            outcome: 'SUCCESS',
            reason: params.comments || 'First supervisor approval recorded for high-risk asset',
            details: {
              step_number: 1,
              risk_level: 'HIGH',
              next_state: 'WAITING_FOR_SECOND_APPROVAL',
            },
            ip_address: params.meta?.ip_address,
            user_agent: params.meta?.user_agent,
          });
        } else if (req.status === 'WAITING_FOR_SECOND_APPROVAL') {
          const approvalId = uuidv4();
          const approval: Approval = {
            id: approvalId,
            request_id: req.id,
            supervisor_id: params.supervisor_id,
            step_number: 2,
            decision: 'APPROVED',
            comments: params.comments || null,
            created_at: now.toISOString(),
            supervisor,
          };
          this.approvals.set(approvalId, approval);

          req.status = 'APPROVED';
          req.updated_at = now.toISOString();
          req.approvals = [...(req.approvals || []), approval];

          // Create grant on second approval
          grant = await this.internalCreateGrant(req, asset);

          this.appendAuditLog({
            actor_id: params.supervisor_id,
            actor_role: supervisor.role,
            actor_email: supervisor.email,
            action: 'REQUEST_SECOND_APPROVAL',
            target_type: 'REQUEST',
            target_id: req.id,
            asset_id: asset.id,
            asset_tag: asset.tag,
            outcome: 'SUCCESS',
            reason: params.comments || 'Second supervisor approval recorded; request fully approved',
            details: {
              step_number: 2,
              risk_level: 'HIGH',
              grant_id: grant.id,
            },
            ip_address: params.meta?.ip_address,
            user_agent: params.meta?.user_agent,
          });
        }
      }

      if (isSupabaseConfigured()) {
        try {
          const supabase = getSupabaseClient();
          await supabase
            .from('access_requests')
            .update({
              status: req.status,
              updated_at: req.updated_at,
            })
            .eq('id', req.id);

          const latestApproval = req.approvals?.[req.approvals.length - 1];
          if (latestApproval) {
            await supabase.from('approvals').upsert({
              id: latestApproval.id,
              request_id: latestApproval.request_id,
              supervisor_id: this.toSbId(supervisor),
              step_number: latestApproval.step_number,
              decision: latestApproval.decision,
              comments: latestApproval.comments,
              created_at: latestApproval.created_at,
            });
          }

          if (grant) {
            await supabase.from('grants').upsert({
              id: grant.id,
              request_id: grant.request_id,
              vendor_id: this.toSbId(req.vendor),
              asset_id: grant.asset_id,
              start_time: grant.start_time,
              expiry_time: grant.expiry_time,
              status: grant.status,
              revoked: grant.revoked,
              created_at: grant.created_at,
              updated_at: grant.updated_at,
            });
          }
        } catch (err: any) {
          console.error('Supabase approve sync error:', err.message);
        }
      }

      return { request: req, grant };
    } finally {
      release();
    }
  }

  // Reject Request
  public async rejectRequest(params: {
    request_id: string;
    supervisor_id: string;
    reason: string;
    meta?: { ip_address?: string; user_agent?: string };
  }): Promise<AccessRequest> {
    const release = await this.globalMutex.acquire();
    try {
      if (!params.reason || params.reason.trim().length < 3) {
        throw new Error('Validation failed: Mandatory rejection reason required');
      }

      const supervisor = this.resolveProfile(params.supervisor_id);
      if (!supervisor || supervisor.role !== 'SUPERVISOR') {
        this.appendAuditLog({
          actor_id: params.supervisor_id,
          actor_role: supervisor ? supervisor.role : 'UNKNOWN',
          actor_email: supervisor ? supervisor.email : 'unknown',
          action: 'REQUEST_REJECTION_ATTEMPT',
          target_type: 'REQUEST',
          target_id: params.request_id,
          outcome: 'DENIED',
          reason: 'Only supervisors can reject requests',
          details: { error: 'UNAUTHORIZED_ROLE' },
          ip_address: params.meta?.ip_address,
          user_agent: params.meta?.user_agent,
        });
        throw new Error('Unauthorized: Only supervisors can reject requests');
      }

      const req = this.requests.get(params.request_id);
      if (!req) {
        throw new Error(`Request not found: ${params.request_id}`);
      }

      if (req.status === 'APPROVED' || req.status === 'REJECTED') {
        throw new Error(`Request is already finalized with status: ${req.status}`);
      }

      const asset = this.assets.get(req.asset_id)!;
      const now = this.getNow();
      const prevStatus = req.status;

      req.status = 'REJECTED';
      req.rejection_reason = params.reason.trim();
      req.rejected_by = params.supervisor_id;
      req.updated_at = now.toISOString();

      const approvalId = uuidv4();
      const approval: Approval = {
        id: approvalId,
        request_id: req.id,
        supervisor_id: params.supervisor_id,
        step_number: prevStatus === 'WAITING_FOR_SECOND_APPROVAL' ? 2 : 1,
        decision: 'REJECTED',
        comments: params.reason.trim(),
        created_at: now.toISOString(),
        supervisor,
      };
      this.approvals.set(approvalId, approval);
      req.approvals = [...(req.approvals || []), approval];

      this.appendAuditLog({
        actor_id: params.supervisor_id,
        actor_role: supervisor.role,
        actor_email: supervisor.email,
        action: 'REQUEST_REJECTED',
        target_type: 'REQUEST',
        target_id: req.id,
        asset_id: asset.id,
        asset_tag: asset.tag,
        outcome: 'SUCCESS',
        reason: params.reason.trim(),
        details: { previous_status: req.status },
        ip_address: params.meta?.ip_address,
        user_agent: params.meta?.user_agent,
      });

      if (isSupabaseConfigured()) {
        try {
          const supabase = getSupabaseClient();
          await supabase
            .from('access_requests')
            .update({
              status: req.status,
              rejection_reason: req.rejection_reason,
              rejected_by: this.toSbId(supervisor),
              updated_at: req.updated_at,
            })
            .eq('id', req.id);

          await supabase.from('approvals').upsert({
            id: approval.id,
            request_id: approval.request_id,
            supervisor_id: this.toSbId(supervisor),
            step_number: approval.step_number,
            decision: approval.decision,
            comments: approval.comments,
            created_at: approval.created_at,
          });
        } catch (err: any) {
          console.error('Supabase reject sync error:', err.message);
        }
      }

      return req;
    } finally {
      release();
    }
  }

  // ============================================================================
  // Rule R6: Concurrency Protection (Single Active Grant per Vendor per Asset)
  // A vendor cannot have two active sessions on the same machine at the same time.
  // If one is already ACTIVE, we throw an error and block the second one.
  // ============================================================================
  private async internalCreateGrant(req: AccessRequest, asset: Asset): Promise<Grant> {
    const existing = Array.from(this.grants.values()).find((g) => g.request_id === req.id);
    if (existing) {
      return existing;
    }

    const now = this.getNow();
    const start = new Date(req.start_time);
    const expiry = new Date(start.getTime() + req.duration_minutes * 60 * 1000);

    // Rule R6 Check: Does this vendor already have an active grant for this machine?
    const existingActive = Array.from(this.grants.values()).find(
      (g) =>
        g.vendor_id === req.vendor_id &&
        g.asset_id === req.asset_id &&
        g.status === 'ACTIVE' &&
        !g.revoked
    );

    if (existingActive) {
      const activeExpiry = new Date(existingActive.expiry_time);
      if ((now >= start && now < expiry) || (start < activeExpiry)) {
        throw new Error(
          `R6 Violation: Vendor already has an active grant (${existingActive.id}) for asset ${asset.tag}`
        );
      }
    }

    let initialStatus: 'SCHEDULED' | 'ACTIVE' | 'EXPIRED';

    if (now < start) {
      initialStatus = 'SCHEDULED';
    } else if (now >= start && now < expiry) {
      initialStatus = 'ACTIVE';
    } else {
      initialStatus = 'EXPIRED';
    }

    const grantId = uuidv4();
    const grant: Grant = {
      id: grantId,
      request_id: req.id,
      vendor_id: req.vendor_id,
      asset_id: req.asset_id,
      start_time: start.toISOString(),
      expiry_time: expiry.toISOString(),
      status: initialStatus,
      revoked: false,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
      vendor: req.vendor,
      asset,
      request: req,
    };

    this.grants.set(grantId, grant);

    this.appendAuditLog({
      actor_id: req.vendor_id,
      actor_role: 'SYSTEM',
      actor_email: 'system@gatekeeper.internal',
      action: 'GRANT_CREATED',
      target_type: 'GRANT',
      target_id: grantId,
      asset_id: asset.id,
      asset_tag: asset.tag,
      outcome: 'SUCCESS',
      reason: 'Grant created upon approved request',
      details: {
        request_id: req.id,
        status: initialStatus,
        start_time: grant.start_time,
        expiry_time: grant.expiry_time,
      },
    });

    return grant;
  }

  // Revoke Grant (R4: Supervisors and Admins, immediate invalidation, mandatory reason)
  public async revokeGrant(params: {
    grant_id: string;
    user_id: string;
    reason: string;
    meta?: { ip_address?: string; user_agent?: string };
  }): Promise<Grant> {
    const release = await this.globalMutex.acquire();
    try {
      if (!params.reason || params.reason.trim().length < 3) {
        throw new Error('Validation failed: Mandatory revocation reason required');
      }

      const revoker = this.resolveProfile(params.user_id);
      if (!revoker || (revoker.role !== 'SUPERVISOR' && revoker.role !== 'ADMIN')) {
        this.appendAuditLog({
          actor_id: params.user_id,
          actor_role: revoker ? revoker.role : 'UNKNOWN',
          actor_email: revoker ? revoker.email : 'unknown',
          action: 'GRANT_REVOCATION_ATTEMPT',
          target_type: 'GRANT',
          target_id: params.grant_id,
          outcome: 'DENIED',
          reason: 'Only supervisors and administrators can revoke grants (R4)',
          details: { error: 'UNAUTHORIZED_ROLE' },
          ip_address: params.meta?.ip_address,
          user_agent: params.meta?.user_agent,
        });
        throw new Error('Unauthorized: Only supervisors and admins can revoke grants');
      }

      const grant = this.grants.get(params.grant_id);
      if (!grant) {
        throw new Error(`Grant not found: ${params.grant_id}`);
      }

      if (grant.revoked || grant.status === 'REVOKED') {
        throw new Error('Grant is already revoked');
      }

      if (grant.status === 'EXPIRED') {
        throw new Error('Cannot revoke an already expired grant');
      }

      const asset = this.assets.get(grant.asset_id)!;
      const now = this.getNow();

      grant.status = 'REVOKED';
      grant.revoked = true;
      grant.revoked_at = now.toISOString();
      grant.revoked_by = params.user_id;
      grant.revocation_reason = params.reason.trim();
      grant.updated_at = now.toISOString();
      grant.revoked_by_user = revoker;

      this.appendAuditLog({
        actor_id: params.user_id,
        actor_role: revoker.role,
        actor_email: revoker.email,
        action: 'GRANT_REVOKED',
        target_type: 'GRANT',
        target_id: grant.id,
        asset_id: asset.id,
        asset_tag: asset.tag,
        outcome: 'SUCCESS',
        reason: params.reason.trim(),
        details: {
          vendor_id: grant.vendor_id,
          revoked_at: grant.revoked_at,
          previous_status: grant.status,
        },
        ip_address: params.meta?.ip_address,
        user_agent: params.meta?.user_agent,
      });

      if (isSupabaseConfigured()) {
        try {
          const supabase = getSupabaseClient();
          await supabase
            .from('grants')
            .update({
              status: grant.status,
              revoked: grant.revoked,
              revoked_at: grant.revoked_at,
              revoked_by: this.toSbId(revoker),
              revocation_reason: grant.revocation_reason,
              updated_at: grant.updated_at,
            })
            .eq('id', grant.id);
        } catch (err: any) {
          console.error('Supabase revoke sync error:', err.message);
        }
      }

      return grant;
    } finally {
      release();
    }
  }

  // ============================================================================
  // Rule R3: Automatic Session Expiration
  // This function checks all grants. If the expiry time has passed,
  // it automatically turns the status to EXPIRED and writes an audit log.
  // Nobody needs to click anything — it happens automatically!
  // ============================================================================
  public async expireGrants(customTime?: Date): Promise<number> {
    const release = await this.globalMutex.acquire();
    try {
      const now = customTime || this.getNow();
      let count = 0;

      for (const grant of this.grants.values()) {
        const start = new Date(grant.start_time);
        const expiry = new Date(grant.expiry_time);
        const asset = this.assets.get(grant.asset_id);

        if (grant.status === 'ACTIVE' && expiry <= now) {
          // Expire active grant
          grant.status = 'EXPIRED';
          grant.updated_at = now.toISOString();
          count++;

          this.appendAuditLog({
            actor_id: grant.vendor_id,
            actor_role: 'SYSTEM',
            actor_email: 'system@gatekeeper.internal',
            action: 'GRANT_EXPIRED',
            target_type: 'GRANT',
            target_id: grant.id,
            asset_id: grant.asset_id,
            asset_tag: asset?.tag,
            outcome: 'SUCCESS',
            reason: 'Grant reached scheduled expiry time and expired automatically (R3)',
            details: {
              expiry_time: grant.expiry_time,
              expired_at: now.toISOString(),
            },
          });
        } else if (grant.status === 'SCHEDULED') {
          if (expiry <= now) {
            // Expire scheduled grant if whole window passed
            grant.status = 'EXPIRED';
            grant.updated_at = now.toISOString();
            count++;

            this.appendAuditLog({
              actor_id: grant.vendor_id,
              actor_role: 'SYSTEM',
              actor_email: 'system@gatekeeper.internal',
              action: 'GRANT_EXPIRED',
              target_type: 'GRANT',
              target_id: grant.id,
              asset_id: grant.asset_id,
              asset_tag: asset?.tag,
              outcome: 'SUCCESS',
              reason: 'Scheduled grant expired after time window elapsed without activation',
              details: {
                expiry_time: grant.expiry_time,
                expired_at: now.toISOString(),
              },
            });
          } else if (start <= now && now < expiry && !grant.revoked) {
            // Activate scheduled grant if no other active grant exists for vendor & asset (R6)
            const otherActive = Array.from(this.grants.values()).find(
              (g) =>
                g.vendor_id === grant.vendor_id &&
                g.asset_id === grant.asset_id &&
                g.status === 'ACTIVE' &&
                !g.revoked &&
                g.id !== grant.id
            );

            if (!otherActive) {
              grant.status = 'ACTIVE';
              grant.updated_at = now.toISOString();

              this.appendAuditLog({
                actor_id: grant.vendor_id,
                actor_role: 'SYSTEM',
                actor_email: 'system@gatekeeper.internal',
                action: 'GRANT_ACTIVATED',
                target_type: 'GRANT',
                target_id: grant.id,
                asset_id: grant.asset_id,
                asset_tag: asset?.tag,
                outcome: 'SUCCESS',
                reason: 'Scheduled grant activated at start time',
                details: {
                  start_time: grant.start_time,
                  expiry_time: grant.expiry_time,
                  activated_at: now.toISOString(),
                },
              });
            }
          }
        }
      }

      return count;
    } finally {
      release();
    }
  }

  // Check grant validity according to R3 rule
  public checkGrantValidity(
    grantId: string,
    atTime?: Date
  ): {
    isValid: boolean;
    status: string;
    grant?: Grant;
    timeRemainingSeconds: number;
    reason?: string;
  } {
    const grant = this.grants.get(grantId);
    if (!grant) {
      return { isValid: false, status: 'NOT_FOUND', timeRemainingSeconds: 0, reason: 'Grant not found' };
    }

    const checkTime = atTime || this.getNow();
    const start = new Date(grant.start_time);
    const expiry = new Date(grant.expiry_time);

    if (grant.revoked) {
      return { isValid: false, status: 'REVOKED', grant, timeRemainingSeconds: 0, reason: 'Grant has been revoked' };
    }

    if (checkTime < start) {
      return {
        isValid: false,
        status: 'SCHEDULED',
        grant,
        timeRemainingSeconds: Math.floor((expiry.getTime() - checkTime.getTime()) / 1000),
        reason: 'Grant is scheduled for the future',
      };
    }

    if (checkTime >= expiry) {
      return { isValid: false, status: 'EXPIRED', grant, timeRemainingSeconds: 0, reason: 'Grant has expired' };
    }

    if (grant.status === 'ACTIVE') {
      const remaining = Math.max(0, Math.floor((expiry.getTime() - checkTime.getTime()) / 1000));
      return { isValid: true, status: 'ACTIVE', grant, timeRemainingSeconds: remaining };
    }

    return {
      isValid: false,
      status: grant.status,
      grant,
      timeRemainingSeconds: 0,
      reason: `Grant status is ${grant.status}`,
    };
  }

  public async initSupabase(): Promise<void> {
    if (!isSupabaseConfigured()) return;
    try {
      const supabase = getSupabaseClient();
      console.log('[Supabase Sync] Synchronizing state with Supabase cloud database...');

      // 1. Fetch assets
      const { data: assets } = await supabase.from('assets').select('*');
      if (assets && assets.length > 0) {
        for (const a of assets) {
          this.assets.set(a.id, a);
        }
        console.log(`[Supabase Sync] Loaded ${assets.length} assets`);
      }

      // 2. Fetch profiles
      const { data: profiles } = await supabase.from('profiles').select('*');
      if (profiles && profiles.length > 0) {
        for (const p of profiles) {
          this.profiles.set(p.id, p);
        }
        console.log(`[Supabase Sync] Loaded ${profiles.length} profiles`);
      }

      // 3. Fetch requests
      const { data: reqs } = await supabase.from('access_requests').select('*');
      if (reqs && reqs.length > 0) {
        for (const r of reqs) {
          const vendor = this.resolveProfile(r.vendor_id);
          const asset = this.assets.get(r.asset_id);
          this.requests.set(r.id, {
            ...r,
            vendor: vendor!,
            asset: asset!,
            approvals: [],
          });
        }
        console.log(`[Supabase Sync] Loaded ${reqs.length} access requests`);
      }

      // 4. Fetch approvals
      const { data: approvals } = await supabase.from('approvals').select('*');
      if (approvals && approvals.length > 0) {
        for (const ap of approvals) {
          const supervisor = this.resolveProfile(ap.supervisor_id);
          const appObj = { ...ap, supervisor };
          this.approvals.set(ap.id, appObj);
          const req = this.requests.get(ap.request_id);
          if (req) {
            req.approvals = req.approvals || [];
            req.approvals.push(appObj);
          }
        }
        console.log(`[Supabase Sync] Loaded ${approvals.length} approvals`);
      }

      // 5. Fetch grants
      const { data: grants } = await supabase.from('grants').select('*');
      if (grants && grants.length > 0) {
        for (const g of grants) {
          const vendor = this.resolveProfile(g.vendor_id);
          const asset = this.assets.get(g.asset_id);
          const request = this.requests.get(g.request_id);
          this.grants.set(g.id, {
            ...g,
            vendor,
            asset,
            request,
          });
        }
        console.log(`[Supabase Sync] Loaded ${grants.length} grants`);
      }

      // 6. Fetch recent audit logs
      const { data: logs } = await supabase
        .from('audit_logs')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(100);
      if (logs && logs.length > 0) {
        this.auditLogs = logs.map((l) => ({
          ...l,
          timestamp: l.timestamp,
        }));
        console.log(`[Supabase Sync] Loaded ${logs.length} audit logs`);
      }
      console.log('[Supabase Sync] Complete! Live data is fully synchronized.');
    } catch (err: any) {
      console.error('[Supabase Sync] Error syncing from Supabase:', err.message);
    }
  }
}

// Global singleton instance
export const dbStore = new DatabaseStore();
