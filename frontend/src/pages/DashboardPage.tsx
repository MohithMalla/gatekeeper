import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GitPullRequest,
  KeyRound,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  ShieldAlert,
  ArrowUpRight,
  Plus,
  RefreshCw,
  Server,
  Zap,
  Radio,
  AlertOctagon,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { DashboardStats, AccessRequest } from '../types';
import { RequestStatusBadge, RiskBadge } from '../components/Badges';

export const DashboardPage: React.FC = () => {
  const { user, isSupervisor, isAdmin, isVendor } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [pendingRequests, setPendingRequests] = useState<AccessRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Autonomous SOC Kill-Switch State (Skopia AI Threat Response Pipeline)
  const [selectedThreatAsset, setSelectedThreatAsset] = useState('PLC-07');
  const [selectedThreatType, setSelectedThreatType] = useState('UNAUTHORIZED_SETPOINT_WRITE_DETECTED');
  const [isExecutingKillSwitch, setIsExecutingKillSwitch] = useState(false);
  const [killSwitchAlert, setKillSwitchAlert] = useState<{
    success: boolean;
    message: string;
    revokedCount: number;
    assetTag: string;
    timestamp: string;
  } | null>(null);

  const handleExecuteKillSwitch = async () => {
    if (!window.confirm(`⚠️ EMERGENCY OVERRIDE CONFIRMATION:\n\nTrigger Skopia AI Autonomous SOC Kill-Switch on ${selectedThreatAsset}?\n\nThis will immediately execute Rule R4 emergency revocation across all active vendor sessions.`)) {
      return;
    }
    setIsExecutingKillSwitch(true);
    try {
      const res = await api.system.simulateThreat({
        asset_tag: selectedThreatAsset,
        threat_type: selectedThreatType,
      });
      if (res.success) {
        setKillSwitchAlert({
          success: true,
          message: res.threat.message,
          revokedCount: res.threat.revoked_count,
          assetTag: res.threat.asset_tag,
          timestamp: res.threat.timestamp,
        });
        loadData();
        window.dispatchEvent(new CustomEvent('gatekeeper:refresh'));
      }
    } catch (err: any) {
      alert(`Kill-switch execution error: ${err.message || 'Unknown error'}`);
    } finally {
      setIsExecutingKillSwitch(false);
    }
  };

  const loadData = async () => {
    try {
      const [statsRes, reqsRes] = await Promise.all([
        api.stats.get(),
        api.requests.list({ status: isSupervisor ? undefined : 'PENDING' }),
      ]);
      setStats(statsRes.stats);
      setPendingRequests(
        reqsRes.requests
          .filter((r) => r.status === 'PENDING' || r.status === 'WAITING_FOR_SECOND_APPROVAL')
          .slice(0, 5)
      );
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const handleRefresh = () => loadData();
    window.addEventListener('gatekeeper:refresh', handleRefresh);
    const interval = setInterval(loadData, 15000);
    return () => {
      window.removeEventListener('gatekeeper:refresh', handleRefresh);
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="space-y-5 sm:space-y-8 max-w-7xl mx-auto">
      {/* Top Banner / Welcome */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
              Welcome back, {user?.full_name}
            </h2>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
              {user?.organization}
            </span>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl">
            {isVendor
              ? 'Request and monitor your time-limited, approved access grants for Kestrel Valley Water Board PLCs and SCADA systems.'
              : 'Review operational access requests, enforce two-supervisor approvals for high-risk assets, and audit real-time plant authorizations.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {isVendor && (
            <button
              onClick={() => navigate('/requests?action=new')}
              className="px-3.5 sm:px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs tracking-wide flex items-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>New Access Request</span>
            </button>
          )}
          <button
            onClick={() => {
              setIsLoading(true);
              loadData();
            }}
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200 text-xs transition-colors cursor-pointer"
            title="Refresh dashboard data"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
        {/* Active Grants */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Active Grants
            </span>
            <div className="h-8 w-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <KeyRound className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">
              {stats?.activeGrants ?? 0}
            </span>
            <span className="text-xs text-emerald-600 font-semibold flex items-center">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse mr-1" />
              Live window
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {stats?.scheduledGrants ?? 0} future grants scheduled
          </p>
        </div>

        {/* Pending Approvals */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Pending Approvals
            </span>
            <div className="h-8 w-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">
              {stats?.pendingRequests ?? 0}
            </span>
            <span className="text-xs text-amber-600 font-semibold">Awaiting review</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {stats?.waitingSecondApproval ?? 0} high-risk waiting 2nd supervisor
          </p>
        </div>

        {/* Waiting Second Approval */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              2nd Approvals Needed
            </span>
            <div className="h-8 w-8 rounded-lg bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600">
              <ShieldAlert className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">
              {stats?.waitingSecondApproval ?? 0}
            </span>
            <span className="text-xs text-purple-600 font-semibold">High-Risk Assets</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Chlorine Dosing & Operator HMI</p>
        </div>

        {/* Expired / Revoked */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Revoked / Expired
            </span>
            <div className="h-8 w-8 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
              <XCircle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">
              {(stats?.expiredGrants ?? 0) + (stats?.revokedGrants ?? 0)}
            </span>
            <span className="text-xs text-slate-500 font-semibold">
              {stats?.revokedGrants ?? 0} revoked
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {stats?.expiredGrants ?? 0} completed access windows
          </p>
        </div>
      </div>

      {/* Autonomous SOC Threat Kill-Switch Panel (Rule R4 Enforcement Actuator) */}
      {(isSupervisor || isAdmin) && (
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-rose-950 rounded-2xl p-4 sm:p-6 border border-rose-800/40 shadow-xl text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
            <Radio className="h-44 w-44 text-rose-500 animate-pulse" />
          </div>

          <div className="relative z-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 pb-4 border-b border-rose-800/30">
              <div className="flex items-start sm:items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0 mt-0.5 sm:mt-0">
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-extrabold tracking-tight text-white">
                      Skopia AI Autonomous SOC — Threat Kill-Switch
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/30 text-rose-300 border border-rose-500/50 flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-ping" />
                      OT ACTIVE GUARD
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Actuator interface for automated OT anomaly response. Instantly severs rogue vendor sessions and writes forensic audit records (Rule R4).
                  </p>
                </div>
              </div>

              <div className="text-left md:text-right shrink-0">
                <span className="text-[11px] text-slate-400 block">Enforcement Standard</span>
                <span className="text-xs font-mono font-semibold text-rose-300">IEC 62443 / NIST SP 800-82</span>
              </div>
            </div>

            {killSwitchAlert && (
              <div className="mt-4 p-3.5 sm:p-4 rounded-xl bg-rose-950/80 border border-rose-700 text-rose-200 text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-3 animate-in fade-in">
                <div className="flex items-start gap-2.5">
                  <AlertOctagon className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-white block">{killSwitchAlert.message}</span>
                    <span className="text-[11px] text-rose-300">
                      Severed {killSwitchAlert.revokedCount} active session(s) on asset {killSwitchAlert.assetTag}. Forensic audit log recorded to immutable store.
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setKillSwitchAlert(null)}
                  className="self-end sm:self-auto text-rose-400 hover:text-white text-xs font-bold px-2 py-1"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="mt-4 sm:mt-5 grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Simulated OT Threat Scenario
                </label>
                <select
                  value={selectedThreatType}
                  onChange={(e) => setSelectedThreatType(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-hidden focus:ring-2 focus:ring-rose-500"
                >
                  <option value="UNAUTHORIZED_SETPOINT_WRITE_DETECTED">
                    Chlorine Overdosing (Setpoint &gt; 4.0 ppm)
                  </option>
                  <option value="ANOMALOUS_RAPID_CYCLING">
                    Pump Cavitation Rapid Cycling (12 cycles/min)
                  </option>
                  <option value="UNAUTHORIZED_FIRMWARE_DOWNLOAD_ATTEMPT">
                    Unauthorized Firmware Flashing Attempt
                  </option>
                  <option value="LATERAL_TRAVERSAL_SUSPICION">
                    Modbus Reconnaissance & Lateral Traversal
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Target OT Asset
                </label>
                <select
                  value={selectedThreatAsset}
                  onChange={(e) => setSelectedThreatAsset(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-hidden focus:ring-2 focus:ring-rose-500 font-mono"
                >
                  <option value="PLC-07">PLC-07 — Chemical Dosing (Chlorine) [HIGH RISK]</option>
                  <option value="PLC-05">PLC-05 — Intake Pumping Station [MEDIUM RISK]</option>
                  <option value="PLC-03">PLC-03 — Filter Backwash System [MEDIUM RISK]</option>
                  <option value="HMI-02">HMI-02 — Secondary Operator Terminal [HIGH RISK]</option>
                </select>
              </div>

              <div>
                <button
                  onClick={handleExecuteKillSwitch}
                  disabled={isExecutingKillSwitch}
                  className="w-full py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 active:bg-rose-700 disabled:opacity-60 text-white font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-lg shadow-rose-900/40 transition-all cursor-pointer"
                >
                  <Zap className={`h-4 w-4 ${isExecutingKillSwitch ? 'animate-bounce' : ''}`} />
                  <span>{isExecutingKillSwitch ? 'Severing Sessions...' : '⚡ Trigger Autonomous Kill-Switch'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Action Queue & Activity Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-8">
        {/* Action Queue */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200/80 shadow-sm p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                {isSupervisor ? 'Immediate Approval Queue' : 'Recent Access Requests'}
              </h3>
              <p className="text-xs text-slate-500">
                {isSupervisor
                  ? 'Requests requiring supervisor review or second-stage sign-off'
                  : 'Track status of your submitted access requests'}
              </p>
            </div>
            <button
              onClick={() => navigate('/requests')}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
            >
              <span>View All</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {pendingRequests.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-slate-100 rounded-xl">
              <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2 opacity-80" />
              <p className="text-xs font-semibold text-slate-700">All queues are clear</p>
              <p className="text-[11px] text-slate-400 mt-0.5">No access requests pending action.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingRequests.map((req) => (
                <div
                  key={req.id}
                  onClick={() => navigate(`/requests?id=${req.id}`)}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between hover:bg-slate-50/80 px-2.5 rounded-lg cursor-pointer transition-colors gap-2"
                >
                  <div className="space-y-1 min-w-0 pr-0 sm:pr-4">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {req.asset?.tag}
                      </span>
                      <span className="text-xs text-slate-500 font-medium truncate">
                        • {req.asset?.name}
                      </span>
                      <RiskBadge risk={req.asset?.risk_level || 'MEDIUM'} />
                    </div>
                    <p className="text-xs text-slate-600 truncate font-normal">{req.reason}</p>
                    <div className="text-[11px] text-slate-400 flex items-center gap-2 sm:gap-3 flex-wrap">
                      <span>Vendor: {req.vendor?.full_name} ({req.vendor?.organization})</span>
                      <span>Duration: {req.duration_minutes}m</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
                    <RequestStatusBadge status={req.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 7-Day Activity Chart */}
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4 sm:p-6 flex flex-col">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">Access Activity</h3>
            <p className="text-xs text-slate-500">7-day requests & approvals</p>
          </div>

          <div className="flex-1 min-h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={stats?.activityTimeline || []}
                margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="reqGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="appGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                  tickFormatter={(val) => val.slice(5)}
                />
                <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#1E293B',
                    borderRadius: '8px',
                    fontSize: '11px',
                    color: '#FFF',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="requests"
                  stroke="#10B981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#reqGradient)"
                  name="Requests"
                />
                <Area
                  type="monotone"
                  dataKey="approvals"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#appGradient)"
                  name="Approvals"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-around text-xs">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="text-slate-500">Requests</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              <span className="text-slate-500">Approvals</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
