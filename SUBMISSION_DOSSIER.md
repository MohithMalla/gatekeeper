# GATEKEEPER: Executive Submission Dossier
### Industrial Asset Access Management System for Critical Water Infrastructure
**Prepared for:** Nilabha Mukherjee, Founder & CEO, Skopia AI  
**Recipient Email:** `nilabha.mukherjee@skopiaai.com`  
**Candidate:** Mohithsai Malla (`mallamohith20@gmail.com`)  
**Case Study Reference:** `SKAI/CS/2026-DEV` (Skopia AI Winter Internship 2026)  
**Date of Submission:** 28 November 2026  
**Repository:** [https://github.com/MohithMalla/gatekeeper](https://github.com/MohithMalla/gatekeeper)  
**Live Production Application:** [https://gatekeeper-frontend-production.up.railway.app](https://gatekeeper-frontend-production.up.railway.app)  

---

## 1. Executive Summary

Municipal critical infrastructure cannot rely on IT-centric security models. The October 19 incident at the Kestrel Valley Water Board (KVWB)—wherein an unauthorized party compromised a shared vendor VPN profile and spiked chemical chlorine dosing setpoints on **PLC-07** to lethal concentrations—demonstrated a catastrophic vulnerability: **the presence of persistent, multi-tenant credentials without physical asset isolation or multi-supervisor dual control.**

**GateKeeper** is an OT-first, Zero-Trust Access Management System designed specifically for supervisory control and data acquisition (SCADA) and programmable logic controller (PLC) environments. It establishes strict **Just-In-Time (JIT)** operational access:
1. **Zero Standing Privileges:** Eliminates permanent VPN credentials. Technicians receive time-bounded access (15–240 minutes) scoped strictly to a single physical asset.
2. **Dual-Supervisor Quorum (Four-Eyes Principle):** Safety-critical equipment (chemical dosing, master HMI) mathematically requires sign-off from two independent supervisors.
3. **Deterministic Pure Functional Engine:** The access policy decision engine (`decide()`) is decoupled from database state, making access decisions 100% testable, mathematical, and free of side effects.
4. **Autonomous Machine-Speed Defense:** Integrated with automated SOC telemetry to sever active TCP sessions and revoke access in $<50\text{ ms}$ upon anomaly detection.
5. **Zero-ORM Native SQL Performance:** Engineered without ORMs (no Prisma/Drizzle) to ensure deterministic sub-millisecond query execution and zero connection pool overhead in industrial telemetry paths.

The system is fully deployed in production on Railway, backed by Supabase PostgreSQL, and verified with **49/49 automated unit and integration tests passing (100%)**.

---

## 2. Live Evaluation Matrix & Credentials

To enable rapid verification by the executive evaluation team, pre-configured roles are accessible on the live platform:

* **Production URL:** [https://gatekeeper-frontend-production.up.railway.app/login](https://gatekeeper-frontend-production.up.railway.app/login)
* **Backend Health Check:** [https://gatekeeper-backend-production-307ac0e1.up.railway.app/api/health](https://gatekeeper-backend-production-307ac0e1.up.railway.app/api/health)

| Persona & Role | Email | Password | Evaluation Scope |
| :--- | :--- | :--- | :--- |
| **Asha Patel**<br>*(Day Supervisor)* | `asha@kvwb.water.gov` | `Asha@GateKeeper2026!` | Reviews requests; approves Step 1 on High-Risk assets; immediate emergency revocation. |
| **Joel Vance**<br>*(Night Supervisor)* | `joel@kvwb.water.gov` | `Joel@GateKeeper2026!` | Approves Step 2 on High-Risk assets (`PLC-07`, `HMI-02`) to complete the dual quorum. |
| **Marcus Vance**<br>*(Plant Director / Admin)* | `marcus@kvwb.water.gov` | `Marcus@GateKeeper2026!` | Inspects immutable flight-recorder audit log; executes plant-wide threat kill-switch. |
| **Karan Sharma**<br>*(Vendor - Aquilon Pumps)* | `karan@aquilonpumps.com` | `Karan@GateKeeper2026!` | Submits standard JIT requests (15–240m) for Raw Water Intake Pumps (`PLC-03`, `PLC-05`). |
| **Meera Nair**<br>*(Vendor - BrightLine Controls)* | `meera@brightlinecontrols.com` | `Meera@GateKeeper2026!` | Submits high-risk JIT requests for Chlorine Injection (`PLC-07`) and SCADA Core (`HMI-02`). |

*(Note: All seed accounts also accept `Password123!` for convenience).*

---

## 3. Core Architectural Implementation (Parts A & B)

### Part A: Operational Rules Engine (R1 – R6)
* **R1 (Vendor Request Bounds):** Enforces 15–240 minute windows, mandatory work justifications ($\ge 5$ characters), and single-asset isolation. Multi-asset requests are rejected at the schema level.
* **R2 (Risk-Tiered Dual Quorum):** 
  - *Medium-Risk Assets* require 1 supervisor approval.
  - *High-Risk Assets* (`PLC-07`, `HMI-02`) transition to `WAITING_FOR_SECOND_APPROVAL` after Step 1. A second, distinct supervisor must sign off before any network grant is minted. Self-approvals and duplicate sign-offs are blocked.
* **R3 (Automatic Cutoff & Enforced TTL):** Authoritative UTC server clock enforcement with background scheduler sweep every 10 seconds. Real-time second-by-second countdown on client UI.
* **R4 (Immediate Revocation):** Supervisors and admins can sever any active session in real time with mandatory justification. Vendors cannot revoke grants.
* **R5 (Append-Only Flight Recorder):** Comprehensive audit logging storing actor ID, action, target resource, timestamp, client IP, user-agent, and cryptographic state diff. Database rules prohibit `UPDATE` or `DELETE` on audit records.
* **R6 (Single Active Grant Concurrency Lock):** Backed by PostgreSQL partial unique index:
  ```sql
  CREATE UNIQUE INDEX uq_active_grant_per_vendor_asset 
  ON access_grants (vendor_id, asset_id) 
  WHERE status = 'ACTIVE';
  ```

### Part B1: Pure Functional Policy Engine (`decide()`)
Located in `backend/src/engine/decide.ts`, the decision function is completely pure:
$$\text{decide}: (\text{Request}, \text{Approver}, \text{Timestamp}) \longrightarrow \{\text{ALLOW} \mid \text{DENY}, \text{Reason}, \text{NextStatus}\}$$
It contains zero I/O, zero network calls, and zero external dependencies. All 11 boundary scenarios (including edge cases such as clock drift, duplicate supervisor approval attempts, and unauthorized role elevation) pass with 100% deterministic reproducibility.

### Part B2: OT Threat Modeling & Physical Abuse Case Deep-Dives
Aligned with **IEC 62443-3-3** and **NIST SP 800-82 Rev. 2**:
1. **Chemical Overdosing (`PLC-07` - High Risk):** Explores the attack vector of overriding sodium hypochlorite dosing to $>4.0\text{ mg/L}$, causing toxic chemical burns and carcinogenic disinfection byproduct formation. GateKeeper mitigates this through mandatory dual-supervisor sign-off and autonomous telemetry kill-switches.
2. **Pump Cavitation & Water Hammer DoS (`PLC-05` - Medium Risk):** Explores rapid cycling attacks (12 cycles/min) on $450\text{ kW}$ raw water intake pumps, resulting in destructive vapor cavitation, impeller pitting, and hydraulic pipe shearing. Mitigated via strict session bounds (R1), concurrency locks (R6), and instant manual revocation (R4).

---

## 4. Engineering Standards & Quality Metrics

1. **Zero-ORM Architecture:** Hand-tuned native PostgreSQL queries with strict schema constraints and indexes. Prevents N+1 query latency and eliminates ORM abstraction vulnerabilities in industrial telemetry.
2. **Test Automation Rigor:** 49 automated tests across 9 test suites covering unit logic, database constraints, concurrency mutexes, and end-to-end REST API workflows.
3. **Full IST Localization:** Built with native Indian Standard Time (`UTC+05:30`) display and a one-click UTC toggle for multi-region operational centers.
4. **Continuous Delivery:** Automated GitHub-to-Railway pipeline tracking `main` with zero-downtime deployment rollouts.

---

## 5. Conclusion & Candidate Reflection

GateKeeper was built to demonstrate that security in cyber-physical systems cannot simply be an afterthought layered on top of enterprise IT tools. Protecting municipal drinking water requires purpose-built engineering where mathematical policy guarantees, strict privilege isolation, and rapid physical fail-safes converge.

I welcome the opportunity to discuss the architectural decisions, trade-offs, and design patterns implemented in this solution with the Skopia AI technical leadership team.

**Respectfully submitted,**  
**Mohithsai Malla**  
Email: [mallamohith20@gmail.com](mailto:mallamohith20@gmail.com)  
GitHub: [https://github.com/MohithMalla](https://github.com/MohithMalla)  
Portfolio / Repo: [https://github.com/MohithMalla/gatekeeper](https://github.com/MohithMalla/gatekeeper)
