# GATEKEEPER — Industrial Asset Access Management System
### Kestrel Valley Water Board (KVWB) • Skopia AI Winter Internship 2026 Case Study (`SKAI/CS/2026-DEV`)

[![Build Status](https://img.shields.io/badge/Build-Passing-emerald?style=flat-square)](#)
[![Automated Tests](https://img.shields.io/badge/Vitest-49%2F49%20Passed%20(100%25)-emerald?style=flat-square)](#)
[![Architecture](https://img.shields.io/badge/Architecture-Modular%20REST%20%2B%20React%2018%20%2B%20Supabase-blue?style=flat-square)](#)
[![ORM Status](https://img.shields.io/badge/ORM-None%20(Zero--ORM%20Pure%20SQL)-success?style=flat-square)](#)
[![Cybersecurity Standard](https://img.shields.io/badge/Standard-IEC%2062443%20%2F%20NIST%20SP%20800--82-red?style=flat-square)](#)
[![Autonomous SOC](https://img.shields.io/badge/SOC%20Actuator-Kill--Switch%20Integrated-purple?style=flat-square)](#)

---

## 1. Executive Summary & Original Incident Context

**Kestrel Valley Water Board (KVWB)** operates a municipal drinking-water treatment facility serving 250,000 residents. The physical treatment operations (raw water intake, coagulation/flocculation, rapid sand filtration, and sodium hypochlorite chemical disinfection) are controlled by Programmable Logic Controllers (PLCs) and monitored via Human-Machine Interface (HMI) consoles.

Two external vendor engineering firms maintain this industrial control infrastructure:
1. **Karan Sharma** — *Aquilon Pumps* (contracts for raw water intake pumps, variable frequency drives, and backwash filtration hydraulics).
2. **Meera Nair** — *Brightline Controls* (contracts for chemical dosing telemetry, chlorine residual sensors, and SCADA control loops).

### The Historical Incident (October 19, 02:00 AM)
Prior to GateKeeper, external vendors accessed the plant's operational technology (OT) network through a **single shared, permanently active VPN credential**. At 2:00 AM on October 19, an unauthorized session on that shared VPN connected to **PLC-07 (Chemical Dosing)** and altered the sodium hypochlorite setpoint to a dangerously high concentration. While an alert night operator manually intervened and reversed the dosing setpoint before public water safety was breached, the forensic investigation revealed critical systemic failures:
- **Standing, Unmetered Access:** VPN credentials had no operational time window or auto-revocation mechanism.
- **Zero Attribution:** Because multiple vendor technicians used the identical shared account, non-repudiation was impossible.
- **No Risk-Tiered Approvals:** High-consequence life-safety assets (`PLC-07`, `HMI-02`) could be manipulated without plant supervisor approval.

### The GateKeeper Solution
GateKeeper replaces static shared credentials with an enterprise **Just-In-Time (JIT), time-bounded, dual-supervisor authorized access control architecture**. Key capabilities include:
- **15–240 Minute Bounded Access Windows (Rule R1)**
- **Two-Supervisor Quorum for High-Risk Assets (Rule R2)**
- **Automated Lifecycle Expiration & Real-Time Countdown (Rule R3)**
- **Immediate Supervisor/Admin Revocation Kill-Switch (Rule R4)**
- **Append-Only Immutable Audit Log (Rule R5)**
- **Single-Active-Grant Concurrency Mutex (Rule R6)**
- **Pure Functional Policy Decision Engine (`decide()`, Part B1)**
- **Skopia AI Autonomous SOC Anomaly Kill-Switch Actuator Hook**

> [!IMPORTANT]
> **Safety Simulation Notice:** GateKeeper is an access-management and authorization platform. It models industrial OT workflows safely and does not connect to physical PLCs, live actuators, high-voltage equipment, or operational water infrastructure.

---

## 2. System Architecture & Component Design

```mermaid
flowchart TD
    subgraph Frontend["Frontend Client (React 18 + Vite + Tailwind CSS)"]
        UI[Industrial Operations Dashboard]
        QuorumStepper[2-Supervisor Quorum Visualizer]
        CountdownTicker[Second-by-Second Countdown Ticker]
        SOCPanel[Autonomous SOC Kill-Switch Panel]
        TimeTravel[Simulation Clock Controls IST / UTC]
    end

    subgraph Backend["Backend Core (Node.js + Express + TypeScript)"]
        REST[Modular REST API Engine]
        PolicyEngine["Part B1: decide() Pure Functional Engine"]
        AuthMW[JWT Verification & Strict RBAC]
        MutexLock[Async Global Mutex for Concurrency Protection]
        SOCActuator[Autonomous SOC Threat Actuator]
    end

    subgraph Persistence["Zero-ORM Persistence Layer"]
        SupabasePostgres[(Supabase PostgreSQL 15)]
        ServiceRoleClient[Service Role Superuser Client]
        AuthClient[Decoupled Public Anon Auth Client]
        AuditTable[Append-Only Immutable Audit Trail]
        PartialIndex[Partial Unique Index uq_active_grant_per_vendor_asset]
    end

    Frontend -->|REST + JWT Bearer| Backend
    Backend -->|Native SQL & Stored Procedures| Persistence
```

---

## 3. Requirement Compliance Matrix (R1 – R6)

| Req | Requirement Name | Implementation Mechanism | Enforced At | Automated Test Suite |
| :--- | :--- | :--- | :--- | :--- |
| **R1** | **Vendor Requests** | Only `VENDOR` role can create requests. Must target exactly 1 asset, provide operational reason $\ge$ 5 chars, start time, and duration strictly between **15 and 240 minutes**. | Express Controller + Zod Validator + DB Schema Checks | `tests/r1_vendor_requests.test.ts` (7 tests) |
| **R2** | **Supervisor Approvals** | Only `SUPERVISOR` role can approve. Request owners cannot self-approve. Medium-risk requires 1 supervisor. High-risk strictly requires **2 distinct supervisors** (`PENDING` $\to$ `WAITING_FOR_SECOND_APPROVAL` $\to$ `APPROVED`). | Atomic State Machine + Database Stored Procedure + Mutex | `tests/r2_supervisor_approvals.test.ts` (6 tests) |
| **R3** | **Automatic Expiration** | Grant validity evaluated by $approved \land start \le now < expiry \land \neg revoked$. Future grants start as `SCHEDULED`, activate when $now \ge start$, and transition to `EXPIRED` automatically. | `checkGrantValidity` + Background Worker + `expire_grants` | `tests/r3_automatic_expiration.test.ts` (3 tests) |
| **R4** | **Immediate Revocation** | Supervisors and Admins can revoke active/scheduled grants with a mandatory reason. Invalidation is instantaneous across all verification checks. Vendors cannot revoke. | `revokeGrant` Controller + Stored Proc + SOC Actuator | `tests/r4_immediate_revocation.test.ts` (4 tests) |
| **R5** | **Complete Audit Logging** | Every action—both **successful** and **denied/refused**—is appended to an immutable audit table. Captures actor ID, role, action, target, asset tag, outcome, timestamp, IP, user-agent, and full metadata JSON. Append-only via trigger. | Append-only DB Trigger (`trg_audit_logs_immutable`) + `append_audit_log` | `tests/r5_audit_logging.test.ts` (3 tests) |
| **R6** | **One Active Grant Per Vendor Per Asset** | A vendor may hold at most **one active grant** for an asset at any time. Different vendors can independently hold grants for the same asset. Expired/revoked grants do not block new grants. Atomic locks prevent race conditions. | Partial Unique Index (`uq_active_grant_per_vendor_asset`) + Mutex Lock | `tests/r6_one_active_grant_concurrency.test.ts` (5 tests) |

---

## 4. Part B1: Pure Functional Policy Decision Engine (`decide()`)

Per assignment requirements, GateKeeper contains a standalone, zero-side-effect, pure functional policy engine located at `backend/src/engine/decide.ts`.

### Function Signature
```typescript
export function decide(
  request: DecisionRequest,
  approver: DecisionUser,
  now: Date
): PolicyDecision;
```

### Deterministic Rule Order
1. **Rule 1 — State Check:** If `request.status` is not `PENDING` or `WAITING_FOR_SECOND_APPROVAL`, return `DENY (INVALID_REQUEST_STATUS)`.
2. **Rule 2 — Role Boundary:** If `approver.role !== 'SUPERVISOR'`, return `DENY (ROLE_NOT_AUTHORIZED)`.
3. **Rule 3 — Self-Approval Guard:** If `approver.id === request.vendor_id` or `approver.email.toLowerCase() === request.vendor_email.toLowerCase()`, return `DENY (SELF_APPROVAL_FORBIDDEN)`.
4. **Rule 4 — Window Expiry Check:** If $now \ge request.start\_time + request.duration\_minutes$, return `DENY (REQUEST_WINDOW_EXPIRED)`.
5. **Rule 5 — Quorum Duplicate Guard:** If `approver.id` or `approver.email` already exists in `request.approvals`, return `DENY (DUPLICATE_SUPERVISOR_APPROVAL)`.
6. **Rule 6 — Multi-Supervisor Quorum (Risk-Tiered Evaluation):**
   - **Medium Risk (`PLC-03`, `PLC-05`):** Returns `ALLOW (APPROVED_WITH_GRANT)`.
   - **High Risk (`PLC-07`, `HMI-02`):**
     - Step 1 (0 prior approvals): Returns `ALLOW (WAITING_FOR_SECOND_APPROVAL)`.
     - Step 2 (1 prior distinct approval): Returns `ALLOW (APPROVED_WITH_GRANT)`.

### Test Coverage (`backend/tests/part_b1_decide.test.ts`)
11 exhaustive edge-case unit tests passing 100%:
- [x] Allows medium-risk approval by authorized supervisor.
- [x] Advances high-risk request to `WAITING_FOR_SECOND_APPROVAL` on first supervisor sign-off.
- [x] Grants full approval on high-risk request when a second, distinct supervisor signs off.
- [x] Denies approval if approver is a vendor (`ROLE_NOT_AUTHORIZED`).
- [x] Denies approval if approver is an admin without supervisor credentials.
- [x] Denies approval when vendor attempts self-approval.
- [x] Denies duplicate approval by the same supervisor on a high-risk request.
- [x] Denies approval if the requested access window has already expired.
- [x] Denies approval if current time equals exact expiration boundary.
- [x] Denies approval if request is already in `APPROVED` status.
- [x] Denies approval if request is in `REJECTED` status.

---

## 5. Part B2: OT Cybersecurity Threat Model for a Water Treatment Plant

The October 19 incident at Kestrel Valley Water Board is representative of attacks targeting critical infrastructure (e.g., Oldsmar Florida water plant tampering, Ukraine power grid attacks, and Iranian water facility cyber incidents). Below is the comprehensive OT Threat Model aligned with **IEC 62443** and **NIST SP 800-82 Rev. 3**.

### 5.1 Top 5 OT Cyber Threats

```mermaid
flowchart LR
    T1[1. Unsegmented VPN Credential Hijacking] --> Impact1[Direct Remote Ingress to Layer 2 OT Bus]
    T2[2. Unauthorized PLC Ladder Logic Injection] --> Impact2[Tampering with Physical Safety Interlocks]
    T3[3. Setpoint Replay / MITM on Approvals] --> Impact3[Bypassing Dual-Supervisor Quorum]
    T4[4. NTP Time Poisoning Attack] --> Impact4[Manipulating Access Window Lifecycles]
    T5[5. Rogue / Over-Privileged Vendor Session] --> Impact5[Lateral Traversal across Industrial Subnets]
```

1. **Shared Credential Reuse & Unsegmented Remote Ingress:**
   - *Threat:* Storing credentials in plain text or sharing single VPN user accounts among multiple external contractor firms allows compromised vendor devices to bridge directly into the Purdue Model Level 1/2 control networks.
   - *Mitigation in GateKeeper:* Individual user identities, mandatory JWT with short-lived tokens, zero shared credentials, and ephemeral access grants strictly bound to a single asset.
2. **Unauthorized PLC Setpoint & Firmware Modification:**
   - *Threat:* Attackers or rogue contractors issuing raw Modbus/TCP or EtherNet/IP function codes to override physical equipment limits without operator awareness.
   - *Mitigation in GateKeeper:* High-risk dual-supervisor quorum (Rule R2), automated session expiration (Rule R3), and the Autonomous SOC Kill-Switch actuator.
3. **Replay & In-Transit Telemetry Tampering:**
   - *Threat:* An adversary capturing approval tokens or replaying supervisor approval requests to grant unauthorized access to chemical dosing units.
   - *Mitigation in GateKeeper:* Nonce-backed transactional state machines, immutable append-only audit trail with request signature verification, and zero-trust evaluation.
4. **Time-Drift & NTP Manipulation Exploitation:**
   - *Threat:* Manipulating local clocks on industrial workstations to extend valid access windows indefinitely.
   - *Mitigation in GateKeeper:* Authoritative server-side UTC timestamps, cryptographic verification of validity via `checkGrantValidity()`, and background cron sweeping.
5. **Over-Privileged Lateral Movement Across Purdue Zones:**
   - *Threat:* A vendor contracted for intake pump vibration analysis traversing laterally into water disinfection or secondary treatment PLCs.
   - *Mitigation in GateKeeper:* Strict single-asset binding per request (Rule R1) and single active grant per vendor concurrency lock (Rule R6).

---

### 5.2 Deep-Dive Abuse Cases

#### Abuse Case 1: Sodium Hypochlorite (Chlorine) Overdosing Attack (`PLC-07`)
- **Target Asset:** `PLC-07` — Chemical Dosing System (Sodium Hypochlorite, Risk Level: **HIGH**).
- **Physical Consequence:** Introducing chlorine concentrations exceeding EPA/WHO drinking water guidelines ($> 4.0\text{ mg/L}$), producing corrosive chloramines, toxic gas emission in the chemical dosing gallery, and acute chemical poisoning risks for municipal consumers.
- **Attack Path:**
  1. Adversary gains access to vendor workstation credentials.
  2. Submits access request with benign reason (*"routine dosing pump calibration"*).
  3. Attempts to approve the request via social engineering or compromised supervisor account.
- **GateKeeper Defenses & Containment:**
  1. **Dual-Supervisor Quorum (Rule R2):** `PLC-07` cannot be approved by a single supervisor. Asha Patel (Day Shift) sign-off leaves the request in `WAITING_FOR_SECOND_APPROVAL`. Joel Vance (Night Shift) must independently verify and approve before access is granted.
  2. **Single-Active-Grant Limit (Rule R6):** Prevents parallel rogue sessions from being spawned.
  3. **Autonomous SOC Kill-Switch (Rule R4):** When the plant's anomaly detection sensor observes chlorine setpoint anomalies, it invokes `POST /api/system/simulate-threat`, instantly revoking the session and severing network communications.

#### Abuse Case 2: Intake Pump Cavitation & Physical Water Hammer Denial-of-Service (`PLC-05`)
- **Target Asset:** `PLC-05` — Raw Water Intake Pumping Station (Risk Level: **MEDIUM**).
- **Physical Consequence:** Rapid start-stop cycling of massive variable frequency drive (VFD) intake pumps (e.g., 12 cycles per minute), inducing hydraulic water hammer, pipe rupture, impeller cavitation destruction, and catastrophic plant shutdown resulting in loss of municipal water pressure.
- **Attack Path:**
  1. Rogue vendor or attacker holding a valid 60-minute pump vibration diagnostic grant modifies PLC ladder logic registers to bypass minimum run-time interlocks.
- **GateKeeper Defenses & Containment:**
  1. **Bounded Access Duration (Rule R1):** Vendor cannot request open-ended access; window capped between 15 and 240 minutes.
  2. **Automatic Lifecycle Expiration (Rule R3):** At $t = expiry\_time$, GateKeeper invalidates the token and background workers transition status to `EXPIRED`.
  3. **Emergency Revocation (Rule R4):** Plant supervisor or autonomous SOC triggers instant cutoff with full forensic audit capture.

---

## 6. Enterprise UI & Visual Enhancements

1. **Full IST (Indian Standard Time, UTC+05:30) Localization:**
   - Default display across all tables, timestamps, modals, and date inputs is formatted in readable IST, with a 1-click `Switch to UTC` header toggle.
2. **2-Supervisor Quorum Stepper (Rule R2):**
   - High-risk assets visually display an interactive multi-step quorum progress bar:
     - `✓ S1: Asha Patel (Day Shift)`
     - `⏳ S2: Joel Vance (Night Shift) — Awaiting Second Sign-off`
3. **Live Second-by-Second Countdown Ticker (Rule R3):**
   - Active grants feature a real-time reactive badge counting down every second (`Active: 14m 32s left`), turning amber under 5 minutes and automatically transitioning to `Expired` at 0s.
4. **Skopia AI Autonomous SOC Emergency Kill-Switch:**
   - Prominent industrial cyber-defense control panel on the Supervisor Dashboard allowing instantaneous simulation and mitigation of OT anomalies on `PLC-07`, `PLC-05`, or `PLC-03`.
5. **Beginner-Friendly Interactive System Guide:**
   - 4-tab integrated modal explaining the Oct 19 Incident, Persona Roles, Rules R1–R6, and Time-Travel verification steps.

---

## 7. Verification & Complete Test Suite Execution

GateKeeper includes **49 automated integration and unit tests across 9 test suites**, covering all requirements, edge cases, concurrent race conditions, and Part B1/B2 deliverables:

```
 RUN  v3.2.7 C:/Users/Mohithsai Malla/OneDrive/Desktop/skopia-ai/backend

 ✓ tests/part_b1_decide.test.ts (11 tests)
   ✓ Part B1 Pure Functional Policy Engine > Scenario 1: Medium-risk approval
   ✓ Part B1 Pure Functional Policy Engine > Scenario 2: High-risk step 1 approval
   ✓ Part B1 Pure Functional Policy Engine > Scenario 3: High-risk step 2 second distinct supervisor approval
   ✓ Part B1 Pure Functional Policy Engine > Edge Case 1: Vendor cannot approve requests
   ✓ Part B1 Pure Functional Policy Engine > Edge Case 2: Admin cannot approve requests
   ✓ Part B1 Pure Functional Policy Engine > Edge Case 3: Supervisor self-approval denied
   ✓ Part B1 Pure Functional Policy Engine > Edge Case 4: Duplicate approval by same supervisor denied
   ✓ Part B1 Pure Functional Policy Engine > Edge Case 5: Denies approval if requested access window expired
   ✓ Part B1 Pure Functional Policy Engine > Edge Case 6: Denies approval if now equals exact expiration boundary
   ✓ Part B1 Pure Functional Policy Engine > Edge Case 7: Denies approval if request already APPROVED
   ✓ Part B1 Pure Functional Policy Engine > Edge Case 8: Denies approval if request is REJECTED

 ✓ tests/autonomous_soc_kill_switch.test.ts (2 tests)
   ✓ rejects unauthorized invocation by vendors with 403
   ✓ allows supervisor to trigger kill-switch, revokes active grants, and logs intervention audit record

 ✓ tests/r1_vendor_requests.test.ts (7 tests)
   ✓ allows a vendor to create a valid access request with exact 15-minute boundary
   ✓ allows a vendor to create a valid access request with exact 240-minute boundary
   ✓ rejects duration strictly below 15 minutes (e.g. 14 minutes)
   ✓ rejects duration strictly above 240 minutes (e.g. 241 minutes)
   ✓ rejects missing or too short reasons (< 5 characters)
   ✓ rejects non-vendor users from creating access requests
   ✓ rejects invalid or nonexistent asset IDs

 ✓ tests/r2_supervisor_approvals.test.ts (6 tests)
   ✓ Scenario 1: Medium-risk request requires 1 supervisor and transitions directly to APPROVED
   ✓ Scenario 2: High-risk request requires two distinct supervisors
   ✓ prevents duplicate approval by the same supervisor on a high-risk request
   ✓ prevents vendors from approving requests
   ✓ prevents self-approval if a supervisor ever submits a request as vendor
   ✓ Scenario 3: Supervisor can reject a request with mandatory reason

 ✓ tests/r3_automatic_expiration.test.ts (3 tests)
   ✓ schedules a grant for future access window and activates only when start_time arrives
   ✓ automatically marks grant EXPIRED when current_time reaches or exceeds expiry_time
   ✓ ensures an expired grant can never become active again

 ✓ tests/r4_immediate_revocation.test.ts (4 tests)
   ✓ allows a supervisor to immediately revoke an active grant with mandatory reason
   ✓ allows a plant administrator to revoke an active grant
   ✓ strictly forbids vendors from revoking grants
   ✓ rejects revocation without a clear reason (< 3 characters)

 ✓ tests/r5_audit_logging.test.ts (3 tests)
   ✓ records every successful action across the entire lifecycle
   ✓ records refused/unauthorized actions without altering state
   ✓ preserves complete details payload including IP, user agent, and timestamps

 ✓ tests/r6_one_active_grant_concurrency.test.ts (5 tests)
   ✓ allows a vendor to hold an active grant for PLC-05
   ✓ rejects a second active grant for the same vendor on the same asset (R6)
   ✓ allows different vendors to independently hold grants for the same asset
   ✓ allows new grant after previous grant is revoked or expired
   ✓ handles concurrent approval requests without race conditions

 ✓ tests/api_integration.test.ts (8 tests)
   ✓ POST /api/auth/login authenticates with valid credentials
   ✓ POST /api/auth/login rejects invalid credentials and logs denial
   ✓ GET /api/assets returns the 4 plant assets with risk ratings
   ✓ POST /api/requests creates a request when vendor submits valid payload
   ✓ POST /api/requests/:id/approve allows supervisor approval and creates grant
   ✓ POST /api/requests/:id/approve forbids vendors from approving
   ✓ GET /api/audit is accessible to supervisors and denied to vendors
   ✓ GET /api/stats returns verified system statistics

 Test Files  9 passed (9)
      Tests  49 passed (49)
   Duration  9.00s
```

---

## 8. Quickstart & Installation Guide

### Prerequisites
- Node.js 18+ (LTS recommended)
- npm or yarn

### 1. Start the Backend API
```bash
cd backend
npm install
npm run build
npm start
```
*Backend server runs on `http://127.0.0.1:5000`.*

### 2. Start the Frontend Application
```bash
cd frontend
npm install
npm run build
npm run dev
```
*Frontend interface runs on `http://localhost:3000`.*

### 3. Run Automated Tests
```bash
cd backend
npm test
```

---

## 9. Seed Personas & Demo Accounts

All test users share the password: `Password123!` (or `Asha@GateKeeper2026!` for seed data).

| Full Name | Role | Email | Shift / Organization | Primary Responsibilities |
| :--- | :--- | :--- | :--- | :--- |
| **Asha Patel** | `SUPERVISOR` | `asha@kvwb.water.gov` | Day Shift (06:00 – 18:00) | Approvals, dual-quorum step 1, R4 revocation |
| **Joel Vance** | `SUPERVISOR` | `joel@kvwb.water.gov` | Night Shift (18:00 – 06:00) | Approvals, dual-quorum step 2, night oversight |
| **Marcus Vance** | `ADMIN` | `marcus@kvwb.water.gov` | Plant IT / OT Systems | Full audit inspection, emergency revocation |
| **Karan Sharma** | `VENDOR` | `karan@aquilonpumps.com` | Aquilon Pumps | Submits requests for intake pumps & filters |
| **Meera Nair** | `VENDOR` | `meera@brightlinecontrols.com` | Brightline Controls | Submits requests for chemical dosing & HMIs |

---

## 10. Submission Metadata

- **Assignment:** Skopia AI Winter Internship 2026 Developer Case Study (`SKAI/CS/2026-DEV`)
- **Submission Destination:** `nilabha.mukherjee@skopiaai.com`
- **Submission Deadline:** 30 November 2026, 11:59 PM IST
- **Status:** All Requirements (Part A R1–R6, Part B1 Pure Functional Engine, Part B2 OT Threat Model) 100% Implemented & Verified.
