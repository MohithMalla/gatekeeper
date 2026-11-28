import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  Search,
  Filter,
  Clock,
  ShieldAlert,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  X,
  Play,
  RotateCw,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Grant } from '../types';
import { GrantStatusBadge, RiskBadge } from '../components/Badges';
import { formatTimeISTShort } from '../utils/timeUtils';

export const GrantsPage: React.FC = () => {
  const { user, isSupervisor, isAdmin } = useAuth();

  const [grants, setGrants] = useState<Grant[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Revocation Modal State (R4)
  const [selectedGrantForRevoke, setSelectedGrantForRevoke] = useState<Grant | null>(null);
  const [revocationReason, setRevocationReason] = useState('');
  const [isRevoking, setIsRevoking] = useState(false);

  // Live Validity Check Modal
  const [validityResult, setValidityResult] = useState<any | null>(null);

  const loadData = async () => {
    try {
      const res = await api.grants.list({
        status: statusFilter || undefined,
        search: search || undefined,
      });
      setGrants(res.grants);
    } catch (err) {
      console.error('Failed to load grants:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 10000); // 10s polling for live countdowns
    const handleRefresh = () => loadData();
    window.addEventListener('gatekeeper:refresh', handleRefresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener('gatekeeper:refresh', handleRefresh);
    };
  }, [statusFilter, search]);

  const handleRevoke = async () => {
    if (!selectedGrantForRevoke) return;
    if (!revocationReason || revocationReason.trim().length < 3) {
      alert('Mandatory revocation reason required');
      return;
    }

    setIsRevoking(true);
    try {
      await api.grants.revoke(selectedGrantForRevoke.id, revocationReason.trim());
      setSelectedGrantForRevoke(null);
      setRevocationReason('');
      loadData();
      window.dispatchEvent(new Event('gatekeeper:refresh'));
    } catch (err: any) {
      alert(`Revocation failed: ${err.message}`);
    } finally {
      setIsRevoking(false);
    }
  };

  const handleCheckValidity = async (grantId: string) => {
    try {
      const res = await api.grants.checkValidity(grantId);
      setValidityResult(res.result);
    } catch (err: any) {
      alert(`Validity check failed: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Friendly Explainer Banner */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="h-6 w-6 rounded-md bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">🔑</span>
          <span>
            <strong>How Access Grants Work:</strong> Each approved request generates a time-limited grant. Access works <strong>strictly inside the window</strong> (Rule R3) and automatically disconnects on expiry. Supervisors can click <strong>Revoke</strong> at any time for emergency cutoff (Rule R4).
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-500 shrink-0">
          <span className="inline-flex items-center gap-1 font-medium"><span className="h-2 w-2 rounded-full bg-blue-500"></span>Scheduled (Future)</span>
          <span className="inline-flex items-center gap-1 font-medium"><span className="h-2 w-2 rounded-full bg-emerald-500"></span>Active (Live)</span>
          <span className="inline-flex items-center gap-1 font-medium"><span className="h-2 w-2 rounded-full bg-slate-400"></span>Expired (Done)</span>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 flex-1">
          {/* Search */}
          <div className="relative w-full sm:w-auto sm:min-w-[220px] flex-1">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search grants by asset, vendor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 sm:py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
            />
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">All Grants</option>
            <option value="ACTIVE">Active</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="EXPIRED">Expired</option>
            <option value="REVOKED">Revoked</option>
          </select>
        </div>

        <button
          onClick={() => loadData()}
          className="w-full sm:w-auto p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs flex items-center justify-center gap-1.5 font-semibold transition-colors cursor-pointer shrink-0"
        >
          <RotateCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Windows</span>
        </button>
      </div>

      {/* Grants Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="md:hidden px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
          <span>🔑 Active & Scheduled Grants</span>
          <span className="text-[10px] text-slate-400">↔️ Swipe to see all</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[720px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3">Asset</th>
                <th className="px-5 py-3">Vendor</th>
                <th className="px-5 py-3">Access Window (IST)</th>
                <th className="px-5 py-3">Status / Countdown</th>
                <th className="px-5 py-3">Validity Verification</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {grants.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                    No access grants found.
                  </td>
                </tr>
              ) : (
                grants.map((grant) => (
                  <tr key={grant.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-900">{grant.asset?.tag}</span>
                        <RiskBadge risk={grant.asset?.risk_level || 'MEDIUM'} />
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{grant.asset?.name}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">{grant.vendor?.full_name}</div>
                      <div className="text-[11px] text-slate-500">{grant.vendor?.organization}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap font-mono text-[11px] text-slate-600">
                      <div>
                        <span className="text-slate-400 font-semibold">Start:</span>{' '}
                        {formatTimeISTShort(grant.start_time)}
                      </div>
                      <div>
                        <span className="text-slate-400 font-semibold">End:</span>{' '}
                        {formatTimeISTShort(grant.expiry_time)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <GrantStatusBadge
                        status={grant.status}
                        remainingSeconds={grant.time_remaining_seconds}
                        expiryTime={grant.expiry_time}
                        onExpire={() => loadData()}
                      />
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <button
                        onClick={() => handleCheckValidity(grant.id)}
                        className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] flex items-center gap-1 transition-colors"
                      >
                        <Play className="h-3 w-3 text-emerald-600" />
                        <span>Verify R3 Rule</span>
                      </button>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-right">
                      {(isSupervisor || isAdmin) &&
                        grant.status === 'ACTIVE' &&
                        !grant.revoked && (
                          <button
                            onClick={() => setSelectedGrantForRevoke(grant)}
                            className="px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] transition-colors"
                          >
                            Revoke Access
                          </button>
                        )}
                      {grant.status === 'REVOKED' && (
                        <span className="text-[11px] text-rose-600 font-medium">
                          Revoked by {grant.revoked_by_user?.full_name || 'Supervisor'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* REVOCATION MODAL (R4) */}
      {selectedGrantForRevoke && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[92vh] overflow-y-auto p-4 sm:p-6 shadow-2xl border border-rose-200 relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setSelectedGrantForRevoke(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                <XCircle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Revoke Active Grant Immediately</h3>
                <p className="text-xs text-rose-600 font-semibold">Immediate access invalidation (R4)</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 mb-4">
              You are revoking active authorization for{' '}
              <strong className="text-slate-900">{selectedGrantForRevoke.vendor?.full_name}</strong> on{' '}
              <strong className="text-slate-900">{selectedGrantForRevoke.asset?.tag}</strong>. Access will
              terminate immediately and an audit log event will be written.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Mandatory Revocation Reason *
                </label>
                <textarea
                  value={revocationReason}
                  onChange={(e) => setRevocationReason(e.target.value)}
                  placeholder="e.g. Safety shutdown, unexpected chemical dosing fluctuation, or maintenance complete..."
                  rows={3}
                  required
                  className="w-full text-xs bg-slate-50 border border-rose-200 rounded-lg p-2.5 focus:ring-2 focus:ring-rose-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedGrantForRevoke(null)}
                  className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRevoke}
                  disabled={isRevoking}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs shadow-sm disabled:opacity-50"
                >
                  {isRevoking ? 'Revoking...' : 'Confirm Revocation'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VALIDITY VERIFICATION MODAL (R3) */}
      {validityResult && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[92vh] overflow-y-auto p-4 sm:p-6 shadow-2xl border border-slate-200 relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setValidityResult(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div
                className={`h-10 w-10 rounded-xl flex items-center justify-center border ${
                  validityResult.isValid
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                    : 'bg-rose-50 border-rose-200 text-rose-600'
                }`}
              >
                {validityResult.isValid ? (
                  <CheckCircle2 className="h-6 w-6" />
                ) : (
                  <XCircle className="h-6 w-6" />
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Backend Access Rule Verdict</h3>
                <p className="text-xs text-slate-500">Live evaluation against Requirement R3</p>
              </div>
            </div>

            <div
              className={`p-3.5 rounded-xl border mb-4 text-xs font-semibold ${
                validityResult.isValid
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {validityResult.isValid ? (
                <div>ACCESS PERMITTED: Grant is in active time window and not revoked.</div>
              ) : (
                <div>ACCESS DENIED: {validityResult.reason || 'Invalid window or revoked'}</div>
              )}
            </div>

            <div className="bg-slate-900 text-slate-200 p-3.5 rounded-xl font-mono text-[11px] space-y-1 mb-4">
              <div>is_valid: {String(validityResult.isValid)}</div>
              <div>status: "{validityResult.status}"</div>
              <div>time_remaining_seconds: {validityResult.timeRemainingSeconds}s</div>
              <div>rule: "start_time &lt;= now &lt; expiry_time AND revoked = false"</div>
            </div>

            <button
              onClick={() => setValidityResult(null)}
              className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors"
            >
              Close Verification
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
