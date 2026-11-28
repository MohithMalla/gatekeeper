import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  AlertTriangle,
  Users,
  CheckCircle2,
  Clock,
  KeyRound,
  Server,
  FileText,
  FastForward,
  HelpCircle,
  ArrowRight,
  BookOpen,
} from 'lucide-react';

interface SystemGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SystemGuideModal: React.FC<SystemGuideModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'roles' | 'rules' | 'simulation'>('overview');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shrink-0">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight">GateKeeper Simple Guide</h2>
              <p className="text-[11px] sm:text-xs text-emerald-300/80 font-normal">Everything you need to know in plain English</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-2 sm:px-6 shrink-0 text-xs font-semibold text-slate-600 overflow-x-auto">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-2.5 sm:py-3 px-2.5 sm:px-3 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'overview'
                ? 'border-emerald-600 text-emerald-700 font-bold bg-white'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Story & Purpose</span>
          </button>
          <button
            onClick={() => setActiveTab('roles')}
            className={`py-2.5 sm:py-3 px-2.5 sm:px-3 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'roles'
                ? 'border-emerald-600 text-emerald-700 font-bold bg-white'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Who is Who</span>
          </button>
          <button
            onClick={() => setActiveTab('rules')}
            className={`py-2.5 sm:py-3 px-2.5 sm:px-3 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'rules'
                ? 'border-emerald-600 text-emerald-700 font-bold bg-white'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>6 Security Rules</span>
          </button>
          <button
            onClick={() => setActiveTab('simulation')}
            className={`py-2.5 sm:py-3 px-2.5 sm:px-3 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'simulation'
                ? 'border-emerald-600 text-emerald-700 font-bold bg-white'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            <FastForward className="h-4 w-4" />
            <span>Time-Travel Buttons</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs text-slate-600 leading-relaxed">
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200/80 flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-amber-900 text-sm mb-1">Why GateKeeper was Created (The Oct 19 Incident)</h4>
                  <p className="text-amber-800 text-xs">
                    At 2:00 AM on October 19, an unauthorized person used a shared VPN account to change the chlorine dosing setpoints at the Kestrel Valley Water Board drinking plant. While operators caught and reversed it, the board realized:
                    <strong> shared, always-on VPNs are dangerous.</strong>
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200/80">
                <h4 className="font-bold text-emerald-950 text-sm mb-2">How GateKeeper Fixes This:</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-white p-3 rounded-lg border border-emerald-100 shadow-2xs">
                    <div className="font-bold text-slate-800 mb-1">1. Ask First</div>
                    <p className="text-[11px] text-slate-500">Vendors can no longer log in whenever they want. They must request access for 1 machine with a clear reason.</p>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-emerald-100 shadow-2xs">
                    <div className="font-bold text-slate-800 mb-1">2. Supervisor Checks</div>
                    <p className="text-[11px] text-slate-500">A supervisor reviews every request. High-risk chemical systems require 2 supervisors to sign off.</p>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-emerald-100 shadow-2xs">
                    <div className="font-bold text-slate-800 mb-1">3. Auto-Expires</div>
                    <p className="text-[11px] text-slate-500">Access works only during the approved time. When time runs out, it disconnects itself automatically.</p>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <h4 className="font-bold text-slate-900 text-sm mb-2">What Each Page Does:</h4>
                <ul className="space-y-2.5">
                  <li className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-2">
                    <span className="font-bold text-slate-800 sm:min-w-[130px]">📊 Dashboard:</span>
                    <span>Bird's-eye view of active access keys, pending reviews, and plant safety status.</span>
                  </li>
                  <li className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-2">
                    <span className="font-bold text-slate-800 sm:min-w-[130px]">📝 Access Requests:</span>
                    <span>Where vendors create new requests, and where supervisors approve or reject them.</span>
                  </li>
                  <li className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-2">
                    <span className="font-bold text-slate-800 sm:min-w-[130px]">🔑 Active Grants:</span>
                    <span>Shows every approved access key, live countdown timers, and instant emergency revocation.</span>
                  </li>
                  <li className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-2">
                    <span className="font-bold text-slate-800 sm:min-w-[130px]">🏭 Plant Assets:</span>
                    <span>The 4 plant machines (pumps, screens, chlorine dosing) and their risk classifications.</span>
                  </li>
                  <li className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-2">
                    <span className="font-bold text-slate-800 sm:min-w-[130px]">📜 Audit Trail:</span>
                    <span>The tamper-proof "flight recorder" that permanently records every single action and rejection.</span>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'roles' && (
            <div className="space-y-3">
              <p className="text-slate-600">GateKeeper has 3 distinct roles so everyone has exactly the right permissions:</p>

              <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/60">
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-600 text-white uppercase">Supervisor</span>
                  <span className="font-bold text-slate-800">Asha Patel (Day Shift) & Joel Vance (Night Shift)</span>
                </div>
                <p className="text-[11px] text-slate-600">
                  Responsible plant managers. They review vendor requests, approve or reject them, and can immediately terminate any active access in an emergency.
                  <br />
                  <em>Safety Rule: A supervisor can never approve their own request, and high-risk assets require both supervisors!</em>
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/60">
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white uppercase">Vendor</span>
                  <span className="font-bold text-slate-800">Karan Sharma (Aquilon Pumps) & Meera Nair (Brightline Controls)</span>
                </div>
                <p className="text-[11px] text-slate-600">
                  Equipment technicians who maintain the pumps and control systems. They submit requests for a specific machine when maintenance is needed.
                  <br />
                  <em>Safety Rule: Vendors can only view their own requests and can never approve or revoke anything.</em>
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-purple-200 bg-purple-50/60">
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-600 text-white uppercase">Plant Admin</span>
                  <span className="font-bold text-slate-800">Central Plant Administrator</span>
                </div>
                <p className="text-[11px] text-slate-600">
                  Senior oversight with full visibility over all historical audit logs, all active plant keys, and universal emergency revocation authority.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'rules' && (
            <div className="space-y-2.5">
              <p className="text-slate-600 mb-1">Here is how GateKeeper enforces the 6 core security rules from the case study:</p>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <span className="font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded text-[11px] shrink-0">R1</span>
                <div>
                  <div className="font-bold text-slate-800">Vendor Requests Only</div>
                  <p className="text-[11px] text-slate-500">Only verified vendors can ask for access. Each request is for 1 asset only, with a reason (min 5 characters) and a duration between 15 and 240 minutes.</p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <span className="font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded text-[11px] shrink-0">R2</span>
                <div>
                  <div className="font-bold text-slate-800">Supervisor Approvals & 2-Person Rule</div>
                  <p className="text-[11px] text-slate-500">Medium-risk assets need 1 supervisor. Critical high-risk assets (Chlorine Dosing and Main HMI) require 2 separate supervisors to approve!</p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <span className="font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded text-[11px] shrink-0">R3</span>
                <div>
                  <div className="font-bold text-slate-800">Automatic Expiration</div>
                  <p className="text-[11px] text-slate-500">Access is valid only during the approved window. When the timer hits zero, GateKeeper automatically cuts access with no human clicking anything.</p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <span className="font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded text-[11px] shrink-0">R4</span>
                <div>
                  <div className="font-bold text-slate-800">Immediate Revocation</div>
                  <p className="text-[11px] text-slate-500">A supervisor or admin can immediately revoke an active grant at any moment with a mandatory reason in case of emergency.</p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <span className="font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded text-[11px] shrink-0">R5</span>
                <div>
                  <div className="font-bold text-slate-800">Tamper-Proof Audit Logging</div>
                  <p className="text-[11px] text-slate-500">Every single action — including failed logins and rejected requests — is permanently logged in the audit trail. It can never be edited or deleted.</p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5">
                <span className="font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded text-[11px] shrink-0">R6</span>
                <div>
                  <div className="font-bold text-slate-800">One Active Grant Per Asset</div>
                  <p className="text-[11px] text-slate-500">A vendor cannot hold two overlapping active grants on the same machine. This prevents accidental duplicate commands or race conditions.</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'simulation' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                <h4 className="font-bold text-emerald-950 text-sm mb-1 flex items-center gap-2">
                  <FastForward className="h-4 w-4 text-emerald-600" />
                  Why the "+15m" and "+60m" Buttons Exist
                </h4>
                <p className="text-emerald-900 text-xs">
                  In a real water plant, a vendor might request access for 60 minutes or 2 hours.
                  When you or the interviewer want to verify that access <strong>automatically expires on its own (Requirement R3)</strong>, nobody wants to wait 60 minutes in front of a screen!
                </p>
              </div>

              <div className="space-y-2">
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900">⏩ +15m Button</span>
                    <p className="text-[11px] text-slate-500">Jumps system time forward by 15 minutes. Great for moving time into a scheduled access window.</p>
                  </div>
                  <span className="px-2 py-1 rounded bg-white border border-slate-200 text-[10px] font-mono font-bold text-emerald-700">+15 mins</span>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900">⏩ +60m Button</span>
                    <p className="text-[11px] text-slate-500">Jumps system time forward by 1 hour. Instantly tests whether active grants expire on time.</p>
                  </div>
                  <span className="px-2 py-1 rounded bg-white border border-slate-200 text-[10px] font-mono font-bold text-emerald-700">+60 mins</span>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900">↺ Reset Button</span>
                    <p className="text-[11px] text-slate-500">Returns the system clock back to real-world current time.</p>
                  </div>
                  <span className="px-2 py-1 rounded bg-white border border-slate-200 text-[10px] font-mono font-bold text-slate-600">Reset</span>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900">Switch to IST / UTC</span>
                    <p className="text-[11px] text-slate-500">Toggles the header clock between Indian Standard Time (IST) and universal plant time (UTC).</p>
                  </div>
                  <span className="px-2 py-1 rounded bg-white border border-slate-200 text-[10px] font-mono font-bold text-slate-600">Timezone</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <span className="text-[11px] text-slate-500">Kestrel Valley Water Board · GateKeeper 2026</span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
          >
            Got it, close guide
          </button>
        </div>
      </div>
    </div>
  );
};
