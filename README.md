# 🛡️ GateKeeper — Industrial Asset Access Management
### Kestrel Valley Water Board (KVWB) • Skopia AI Winter Internship 2026 Case Study (`SKAI/CS/2026-DEV`)

[![Live Demo](https://img.shields.io/badge/Live%20Demo-gatekeeper--frontend-emerald?style=for-the-badge&logo=railway)](https://gatekeeper-frontend-production.up.railway.app)
[![API Health](https://img.shields.io/badge/API%20Health-HEALTHY-blue?style=for-the-badge&logo=railway)](https://gatekeeper-backend-production-307ac0e1.up.railway.app/api/health)
[![Vitest](https://img.shields.io/badge/Tests-49%2F49%20Passing%20(100%25)-success?style=for-the-badge)](#7-automated-test-verification)
[![ORM](https://img.shields.io/badge/ORM-None%20(Pure%20Native%20SQL)-informational?style=for-the-badge)](#)

---

## 🌐 Live Deployment Links
* **Live Web App:** [https://gatekeeper-frontend-production.up.railway.app](https://gatekeeper-frontend-production.up.railway.app)
* **Live Backend API:** [https://gatekeeper-backend-production-307ac0e1.up.railway.app/api/health](https://gatekeeper-backend-production-307ac0e1.up.railway.app/api/health)
* **GitHub Repository:** [https://github.com/MohithMalla/gatekeeper](https://github.com/MohithMalla/gatekeeper)

---

## 1. What is GateKeeper?

**GateKeeper** is an access control system built for municipal water treatment plants.

### The Real-World Problem (October 19 Incident)
At the Kestrel Valley Water Board, outside vendor technicians shared a **single, permanent VPN login**. On October 19 at 2:00 AM, an unauthorized user logged in and altered the chlorine dosing setpoint on **PLC-07** to a dangerous level. Because everyone shared one login, the plant could not determine who did it or stop it in real time.

### The Solution
GateKeeper replaces shared, permanent logins with **time-limited, supervisor-approved access**:
1. Vendors request temporary access (15–240 minutes) for a specific asset with a reason.
2. Supervisors review and approve. High-risk equipment requires **two distinct supervisors** to sign off.
3. Access automatically turns off the moment the time expires.
4. Supervisors have an immediate emergency kill-switch.
5. Every single action is permanently recorded in an unalterable audit log.

---

## 2. Quick Demo Accounts

You can log in immediately on the [Live Web App](https://gatekeeper-frontend-production.up.railway.app/login) using any of these pre-configured personas (Password: `Password123!` or `Asha@GateKeeper2026!`):

| Role | Person | Email | What They Can Do |
| :--- | :--- | :--- | :--- |
| **Supervisor (Day)** | **Asha Patel** | `asha@kvwb.water.gov` | Approves requests, signs step 1 of high-risk assets, revokes grants |
| **Supervisor (Night)** | **Joel Vance** | `joel@kvwb.water.gov` | Signs step 2 for high-risk assets (`PLC-07`, `HMI-02`), revokes grants |
| **Plant Admin** | **Marcus Vance** | `marcus@kvwb.water.gov` | Inspects full security audit log, emergency kill-switch |
| **Vendor** | **Karan Sharma** | `karan@aquilonpumps.com` | Submits access requests for raw water intake pumps & filters |
| **Vendor** | **Meera Nair** | `meera@brightlinecontrols.com` | Submits access requests for chlorine dosing & SCADA HMIs |

---

## 3. The 6 Core Rules (Part A: R1 – R6)

| Rule | Name | How It Works in Simple Terms |
| :---: | :--- | :--- |
| **R1** | **Vendor Requests** | Vendors can only request access for **15 to 240 minutes**. They must select 1 specific machine and provide a work reason ($\ge$ 5 characters). Multi-asset requests are rejected. |
| **R2** | **Supervisor Approvals** | Vendors cannot approve their own requests. **Medium-risk assets** (`PLC-03`, `PLC-05`) need **1 supervisor**. **High-risk assets** (`PLC-07 Chlorine`, `HMI-02`) require **2 different supervisors** (Asha *and* Joel). |
| **R3** | **Automatic Cutoff** | Access only works inside the scheduled window. A background timer and second-by-second countdown automatically mark the session **EXPIRED** the second time runs out. |
| **R4** | **Instant Revocation** | A supervisor or admin can hit **Revoke** at any moment. Access is severed immediately with a mandatory reason. Vendors cannot revoke. |
| **R5** | **Flight-Recorder Audit** | Every single action (successful approvals, rejected logins, emergency cutoffs) is permanently written to an append-only database table. Logs cannot be edited or deleted. |
| **R6** | **Concurrency Lock** | A vendor can hold at most **1 active access session** per asset at a time. This prevents opening multiple rogue sessions. |

---

## 4. Part B1: Pure Policy Decision Engine (`decide()`)

Located in [`backend/src/engine/decide.ts`](backend/src/engine/decide.ts), `decide()` is a pure functional policy engine with zero side effects and zero external dependencies:

```typescript
export function decide(request, approver, now): { decision: 'ALLOW' | 'DENY', reason: string }
```

### Deterministic Rule Hierarchy:
1. **Status Guard:** Rejects requests not in `PENDING` or `WAITING_FOR_SECOND_APPROVAL`.
2. **Role Guard:** Rejects non-supervisors (`ROLE_NOT_AUTHORIZED`).
3. **Self-Approval Guard:** Rejects supervisors trying to approve their own requests.
4. **Time Window Guard:** Rejects approvals if the requested time window has already passed.
5. **Duplicate Sign-Off Guard:** Rejects a supervisor trying to approve Step 2 if they already approved Step 1.
6. **Risk-Tiered Quorum:**
   - **Medium Risk:** 1 supervisor $\to$ `ALLOW (APPROVED_WITH_GRANT)`.
   - **High Risk (Step 1):** $\to$ `ALLOW (WAITING_FOR_SECOND_APPROVAL)`.
   - **High Risk (Step 2 by distinct supervisor):** $\to$ `ALLOW (APPROVED_WITH_GRANT)`.

*All 11 unit tests in `tests/part_b1_decide.test.ts` pass in under 30ms.*

---

## 5. Part B2: Water Treatment Plant OT Threat Model

Aligned with **IEC 62443** and **NIST SP 800-82** critical infrastructure standards:

### Top 5 OT Cyber Threats
1. **Shared Credential Hijacking:** External contractors sharing one login $\to$ *Mitigated by individual accounts & short-lived JWT tokens.*
2. **Unauthorized PLC Setpoint Modification:** Overriding physical chemical limits $\to$ *Mitigated by 2-supervisor approval quorum (R2).*
3. **Replay & In-Transit Tampering:** Forging approvals $\to$ *Mitigated by immutable audit trail (R5) and transactional state checks.*
4. **Clock Manipulation Attacks:** Setting device clocks back to keep access alive $\to$ *Mitigated by authoritative server-side UTC timestamps (R3).*
5. **Lateral Traversal:** Moving from an intake pump to a chemical system $\to$ *Mitigated by strict 1-asset request limits (R1) & concurrency locks (R6).*

### Deep-Dive Physical Abuse Cases
* **Abuse Case 1: Chlorine Overdosing (`PLC-07` - High Risk)**
  * *Threat:* An unauthorized session increases sodium hypochlorite dosing to $> 4.0\text{ ppm}$, risking chemical burns, toxic fumes, and drinking water poisoning.
  * *Defense:* Dual-supervisor sign-off is mandatory (`Asha` + `Joel`). An automated SOC kill-switch severs sessions immediately upon anomaly detection.
* **Abuse Case 2: Intake Pump Cavitation DoS (`PLC-05` - Medium Risk)**
  * *Threat:* Rapidly switching intake pumps on and off (12 cycles/min), causing hydraulic water hammer and catastrophic pipe rupture.
  * *Defense:* Hard 15–240 minute bounds (R1), automatic lifecycle cutoff (R3), and instant supervisor revocation (R4).

---

## 6. How to Run Locally

### 1. Clone & Install
```bash
git clone https://github.com/MohithMalla/gatekeeper.git
cd gatekeeper
```

### 2. Start Backend API (Port 5000)
```bash
cd backend
npm install
npm run build
npm start
```

### 3. Start Frontend UI (Port 3000)
```bash
cd ../frontend
npm install
npm run dev
```
Open **`http://localhost:3000`** in your browser.

---

## 7. Automated Test Verification

Run all **49 automated tests** with one command:
```bash
npm --prefix backend test
```

### Test Suite Results:
```text
 Test Files  9 passed (9)
      Tests  49 passed (49)
   Duration  9.00s

 ✓ tests/part_b1_decide.test.ts (11 tests)              - Pure functional policy engine
 ✓ tests/autonomous_soc_kill_switch.test.ts (2 tests)  - Autonomous SOC threat kill-switch
 ✓ tests/r1_vendor_requests.test.ts (7 tests)          - 15-240m duration & reason validation
 ✓ tests/r2_supervisor_approvals.test.ts (6 tests)     - 1 vs 2 supervisor quorum logic
 ✓ tests/r3_automatic_expiration.test.ts (3 tests)     - Lifecycle windows & auto-cutoff
 ✓ tests/r4_immediate_revocation.test.ts (4 tests)     - Instant emergency revocation
 ✓ tests/r5_audit_logging.test.ts (3 tests)            - Immutable flight-recorder audit log
 ✓ tests/r6_one_active_grant_concurrency.test.ts (5 tests) - Single-active-grant mutex locks
 ✓ tests/api_integration.test.ts (8 tests)             - Full HTTP REST API workflows
```

---

## 8. Technical Architecture Highlights

* **Zero-ORM Policy:** Built using pure native SQL, PostgreSQL partial unique indexes (`uq_active_grant_per_vendor_asset`), and database check constraints. Strictly no Prisma, Drizzle, or TypeORM.
* **Live Supabase PostgreSQL Database:** 100+ seed records live in Supabase (`ypikshvqmvpiwbbdwwno.supabase.co`) with an automated in-memory transactional fallback for offline testing.
* **Autonomous SOC Actuator:** Includes `POST /api/system/simulate-threat` to trigger automated threat cutoffs on anomalous OT telemetry.
* **Full IST Localization:** Frontend displays readable Indian Standard Time (`UTC+05:30`) with a 1-click UTC switcher.

---

## 9. Submission Info

* **Candidate:** Mohithsai Malla
* **Assignment:** Skopia AI Winter Internship 2026 (`SKAI/CS/2026-DEV`)
* **Recipient:** `nilabha.mukherjee@skopiaai.com`
* **Deadline:** 30 November 2026, 11:59 PM IST
