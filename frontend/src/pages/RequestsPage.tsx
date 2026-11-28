import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  GitPullRequest,
  Search,
  Filter,
  Plus,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  User,
  Server,
  Calendar,
  X,
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  ArrowRight,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { AccessRequest, Asset } from '../types';
import { RequestStatusBadge, RiskBadge } from '../components/Badges';
import { getNowISTInputString, parseISTInputToUTC, formatTimeISTShort } from '../utils/timeUtils';

export const RequestsPage: React.FC = () => {
  const { user, isSupervisor, isVendor, isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [assetFilter, setAssetFilter] = useState('');

  // Modals
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<AccessRequest | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // New Request Form State (R1)
  const [newAssetId, setNewAssetId] = useState('');
  const [newReason, setNewReason] = useState('');
  const [newStartTime, setNewStartTime] = useState(getNowISTInputString());
  const [newDuration, setNewDuration] = useState(60);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Review / Approval Form State (R2)
  const [supervisorComments, setSupervisorComments] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  const loadData = async () => {
    try {
      const [reqRes, assetRes] = await Promise.all([
        api.requests.list({
          search: search || undefined,
          status: statusFilter || undefined,
          asset_id: assetFilter || undefined,
        }),
        api.assets.list(),
      ]);
      console.log('[GateKeeper UI] Requests fetched from API:', reqRes.requests.length, reqRes.requests);
      setRequests(reqRes.requests);
      setAssets(assetRes.assets);
      if (assetRes.assets.length > 0) {
        setNewAssetId((prev) => (prev ? prev : assetRes.assets[0].id));
      }

      // Check query param action or id
      const reqId = searchParams.get('id');
      if (reqId) {
        const found = reqRes.requests.find((r) => r.id === reqId);
        if (found) setSelectedRequest(found);
      }
      if (searchParams.get('action') === 'new' && isVendor) {
        setIsNewModalOpen(true);
      }
    } catch (err) {
      console.error('Failed to load requests:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, statusFilter, assetFilter]);

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const assetIdToUse = newAssetId || (assets.length > 0 ? assets[0].id : '');
    if (!assetIdToUse) {
      setFormError('Please select a target asset');
      return;
    }
    if (!newReason || newReason.trim().length < 5) {
      setFormError('Reason must be at least 5 characters (R1)');
      return;
    }
    if (newDuration < 15 || newDuration > 240) {
      setFormError('Duration must be between 15 and 240 minutes (R1)');
      return;
    }

    setFormError(null);
    setIsSubmitting(true);
    try {
      const parsedStartTime = parseISTInputToUTC(newStartTime);
      console.log('[GateKeeper UI] Creating access request with payload (converted from IST):', {
        asset_id: assetIdToUse,
        reason: newReason.trim(),
        start_time_ist: newStartTime,
        start_time_utc: parsedStartTime,
        duration_minutes: Number(newDuration),
      });
      const createdRes = await api.requests.create({
        asset_id: assetIdToUse,
        reason: newReason.trim(),
        start_time: parsedStartTime,
        duration_minutes: Number(newDuration),
      });
      console.log('[GateKeeper UI] Access request created response:', createdRes);
      setIsNewModalOpen(false);
      setNewReason('');
      if (assets.length > 0) setNewAssetId(assets[0].id);
      setNewDuration(60);
      setSuccessBanner('✅ Access request submitted successfully! It has been recorded in Supabase and queued for review.');
      setTimeout(() => setSuccessBanner(null), 6000);
      await loadData();
      window.dispatchEvent(new Event('gatekeeper:refresh'));
    } catch (err: any) {
      console.error('Request submission failed:', err);
      setFormError(err.message || 'Failed to submit request');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedRequest) return;
    setIsSubmitting(true);
    try {
      await api.requests.approve(selectedRequest.id, supervisorComments);
      setSelectedRequest(null);
      setSupervisorComments('');
      loadData();
      window.dispatchEvent(new Event('gatekeeper:refresh'));
    } catch (err: any) {
      alert(`Approval failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!selectedRequest) return;
    if (!rejectionReason || rejectionReason.trim().length < 3) {
      alert('Mandatory rejection reason required');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.requests.reject(selectedRequest.id, rejectionReason.trim());
      setSelectedRequest(null);
      setRejectionReason('');
      setIsRejecting(false);
      loadData();
      window.dispatchEvent(new Event('gatekeeper:refresh'));
    } catch (err: any) {
      alert(`Rejection failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {successBanner && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{successBanner}</span>
          </div>
          <button onClick={() => setSuccessBanner(null)} className="text-emerald-600 hover:text-emerald-800">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Beginner-Friendly Context Banner */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-50 to-blue-50 border border-emerald-200 text-xs text-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="h-7 w-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-sm shrink-0">⏱️</span>
          <div>
            <div className="font-bold text-slate-900">
              {isVendor ? 'Track Your Requests & Live Access' : 'Operational Access Control & Approvals'}
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Approved requests generate active access grants with a <strong>live second-by-second countdown timer</strong>.
            </p>
          </div>
        </div>
        <Link
          to="/grants"
          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-2xs transition-colors shrink-0"
        >
          <KeyRound className="h-3.5 w-3.5" />
          <span>Go to Active Grants (Live Countdown)</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Controls Bar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 flex-1">
          {/* Search */}
          <div className="relative w-full sm:w-auto sm:min-w-[220px] flex-1">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by ID, asset, vendor, reason..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 sm:py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="flex-1 sm:flex-initial text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="WAITING_FOR_SECOND_APPROVAL">Waiting 2nd Approval</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>

            {/* Asset Filter */}
            <select
              value={assetFilter}
              onChange={(e) => setAssetFilter(e.target.value)}
              className="flex-1 sm:flex-initial text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">All Assets</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.tag} ({a.name})
                </option>
              ))}
            </select>
          </div>
        </div>

        {isVendor && (
          <button
            onClick={() => {
              if (assets.length > 0) {
                setNewAssetId((prev) => (prev ? prev : assets[0].id));
              }
              setNewStartTime(getNowISTInputString());
              setFormError(null);
              setIsNewModalOpen(true);
            }}
            className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs tracking-wide flex items-center justify-center gap-2 shadow-sm transition-all shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>New Access Request</span>
          </button>
        )}
      </div>

      {/* Requests Data Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="md:hidden px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
          <span>📋 Requests List</span>
          <span className="text-[10px] text-slate-400">↔️ Swipe to see all</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3">Asset</th>
                <th className="px-5 py-3">Risk Level</th>
                <th className="px-5 py-3">Vendor</th>
                <th className="px-5 py-3">Start Window (IST)</th>
                <th className="px-5 py-3">Duration</th>
                <th className="px-5 py-3">Reason</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                    No access requests found matching the current filters.
                  </td>
                </tr>
              ) : (
                requests.map((req) => (
                  <tr
                    key={req.id}
                    className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                    onClick={() => setSelectedRequest(req)}
                  >
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900">{req.asset?.tag}</div>
                      <div className="text-[11px] text-slate-500">{req.asset?.name}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <RiskBadge risk={req.asset?.risk_level || 'MEDIUM'} />
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">{req.vendor?.full_name}</div>
                      <div className="text-[11px] text-slate-500">{req.vendor?.organization}</div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-slate-700 font-mono text-[11px] font-medium">
                      {formatTimeISTShort(req.start_time)}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-slate-700 font-semibold">
                      {req.duration_minutes} mins
                    </td>
                    <td className="px-5 py-3.5 max-w-xs truncate text-slate-600">
                      {req.reason}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <RequestStatusBadge status={req.status} />
                        {req.grant?.status === 'REVOKED' && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1">
                            <XCircle className="h-3 w-3 text-rose-600" />
                            <span>Revoked</span>
                          </span>
                        )}
                        {req.grant?.status === 'EXPIRED' && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                            Expired
                          </span>
                        )}
                      </div>

                      {/* High-Risk 2-Supervisor Quorum Progress Mini-Stepper (R2) */}
                      {req.asset?.risk_level === 'HIGH' && (
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <span
                            title={(req.approvals?.length || 0) >= 1 ? `Step 1 Approved by ${req.approvals![0]?.supervisor?.full_name || 'Supervisor'}` : 'Step 1: Awaiting 1st Supervisor'}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-0.5 ${(req.approvals?.length || 0) >= 1 ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-slate-100 text-slate-500 border border-slate-200'}`}
                          >
                            {(req.approvals?.length || 0) >= 1 ? '✓ S1: Asha' : '○ S1'}
                          </span>
                          <span className="text-slate-300 text-[10px]">→</span>
                          <span
                            title={(req.approvals?.length || 0) >= 2 ? `Step 2 Approved by ${req.approvals![1]?.supervisor?.full_name || 'Supervisor'}` : req.status === 'WAITING_FOR_SECOND_APPROVAL' ? 'Step 2: Awaiting Joel Vance (Night Shift)' : 'Step 2: Locked'}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-0.5 ${(req.approvals?.length || 0) >= 2 ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : req.status === 'WAITING_FOR_SECOND_APPROVAL' ? 'bg-amber-100 text-amber-800 border border-amber-300 animate-pulse' : 'bg-slate-100 text-slate-400 border border-slate-200'}`}
                          >
                            {(req.approvals?.length || 0) >= 2 ? '✓ S2: Joel' : req.status === 'WAITING_FOR_SECOND_APPROVAL' ? '⏳ S2: Joel' : '○ S2'}
                          </span>
                        </div>
                      )}

                      {/* Associated Grant Status Link */}
                      {req.status === 'APPROVED' && (
                        <div className="mt-1.5">
                          {req.grant?.status === 'REVOKED' ? (
                            <Link
                              to="/grants"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold transition-colors shadow-2xs"
                            >
                              <XCircle className="h-3 w-3 text-rose-600" />
                              <span>Grant Revoked (View) →</span>
                            </Link>
                          ) : req.grant?.status === 'EXPIRED' ? (
                            <Link
                              to="/grants"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200 text-[10px] font-semibold transition-colors"
                            >
                              <Clock className="h-3 w-3 text-slate-500" />
                              <span>Grant Expired (View) →</span>
                            </Link>
                          ) : req.grant?.status === 'SCHEDULED' ? (
                            <Link
                              to="/grants"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[10px] font-bold transition-colors"
                            >
                              <Clock className="h-3 w-3 text-blue-600" />
                              <span>Scheduled Grant →</span>
                            </Link>
                          ) : (
                            <Link
                              to="/grants"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold transition-colors shadow-2xs"
                            >
                              <KeyRound className="h-3 w-3 text-emerald-600" />
                              <span>Live Countdown →</span>
                            </Link>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRequest(req);
                        }}
                        className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] transition-colors"
                      >
                        {isSupervisor && (req.status === 'PENDING' || req.status === 'WAITING_FOR_SECOND_APPROVAL')
                          ? 'Review'
                          : 'Details'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* NEW REQUEST MODAL (Vendor R1) */}
      {isNewModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-4 sm:p-6 shadow-2xl border border-slate-200 relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setIsNewModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="h-9 w-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                <Plus className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Create Access Request</h3>
                <p className="text-xs text-slate-500">Request time-limited access to a plant asset (R1)</p>
              </div>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateRequest} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Asset *</label>
                <select
                  value={newAssetId || (assets[0]?.id || '')}
                  onChange={(e) => setNewAssetId(e.target.value)}
                  required
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:bg-white"
                >
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.tag} — {a.name} ({a.risk_level} Risk)
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  {assets.find((a) => a.id === (newAssetId || assets[0]?.id))?.risk_level === 'HIGH' ? (
                    <span className="text-amber-700 font-medium">⚠️ High-Risk asset: Requires 2 distinct supervisors to approve (Rule R2).</span>
                  ) : (
                    <span className="text-emerald-700 font-medium">✅ Medium-Risk asset: Requires 1 supervisor approval (Rule R2).</span>
                  )}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Access Window Start Time (IST) *
                  </label>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Indian Standard Time (IST)
                  </span>
                </div>
                <input
                  type="datetime-local"
                  value={newStartTime}
                  onChange={(e) => setNewStartTime(e.target.value)}
                  required
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:bg-white font-mono font-medium"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Selected in <strong>Indian Standard Time (IST)</strong>.
                </p>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Duration: {newDuration} minutes *
                  </label>
                  <span className="text-[11px] text-slate-400 font-mono">15m – 240m (R1 rule)</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={240}
                  step={5}
                  value={newDuration}
                  onChange={(e) => setNewDuration(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                  <span>15 mins (Min)</span>
                  <span>60 mins</span>
                  <span>120 mins</span>
                  <span>240 mins (Max)</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Operational Reason (Min 5 chars) *
                </label>
                <textarea
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  placeholder="Specify task purpose, work order number, or calibration procedure..."
                  required
                  rows={3}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:bg-white"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-2 shadow-sm disabled:opacity-50"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REQUEST DETAILS & REVIEW MODAL (R2 Multi-supervisor workflow) */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[92vh] overflow-y-auto p-4 sm:p-6 shadow-2xl border border-slate-200 relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => {
                setSelectedRequest(null);
                setIsRejecting(false);
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 mb-4 pr-6">
              <div className="h-9 w-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
                <GitPullRequest className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    Request Details: {selectedRequest.asset?.tag}
                  </h3>
                  <RequestStatusBadge status={selectedRequest.status} />
                </div>
                <p className="text-xs text-slate-500 truncate">{selectedRequest.asset?.name}</p>
              </div>
            </div>

            {/* Request Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div>
                <span className="text-slate-400 block text-[11px]">Vendor / Organization</span>
                <span className="font-semibold text-slate-800">
                  {selectedRequest.vendor?.full_name} ({selectedRequest.vendor?.organization})
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Risk Level</span>
                <RiskBadge risk={selectedRequest.asset?.risk_level || 'MEDIUM'} />
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Start Time (IST)</span>
                <span className="font-mono font-semibold text-slate-800">
                  {formatTimeISTShort(selectedRequest.start_time)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Requested Duration</span>
                <span className="font-semibold text-slate-800">
                  {selectedRequest.duration_minutes} minutes
                </span>
              </div>
              <div className="sm:col-span-2 pt-2 border-t border-slate-200">
                <span className="text-slate-400 block text-[11px]">Operational Reason</span>
                <p className="font-medium text-slate-700 mt-0.5">{selectedRequest.reason}</p>
              </div>
            </div>

            {/* Live Grant Status Banner (Clarifies Grant Revocation / Expiration vs Approval) */}
            {selectedRequest.grant && (
              <div
                className={`mb-4 p-3.5 rounded-xl border text-xs ${
                  selectedRequest.grant.status === 'REVOKED'
                    ? 'bg-rose-50/80 border-rose-200 text-rose-900'
                    : selectedRequest.grant.status === 'EXPIRED'
                    ? 'bg-slate-100 border-slate-200 text-slate-800'
                    : selectedRequest.grant.status === 'ACTIVE'
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                    : 'bg-blue-50/80 border-blue-200 text-blue-900'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold flex items-center gap-1.5">
                    {selectedRequest.grant.status === 'REVOKED' ? (
                      <>
                        <XCircle className="h-4 w-4 text-rose-600" />
                        <span>Rule R4 Enforcement: Active Grant Revoked</span>
                      </>
                    ) : selectedRequest.grant.status === 'EXPIRED' ? (
                      <>
                        <Clock className="h-4 w-4 text-slate-600" />
                        <span>Rule R3 Enforcement: Access Window Expired</span>
                      </>
                    ) : selectedRequest.grant.status === 'ACTIVE' ? (
                      <>
                        <KeyRound className="h-4 w-4 text-emerald-600" />
                        <span>Live Access Active</span>
                      </>
                    ) : (
                      <>
                        <Clock className="h-4 w-4 text-blue-600" />
                        <span>Scheduled for Future Access Window</span>
                      </>
                    )}
                  </span>
                  <Link
                    to="/grants"
                    className="text-[11px] font-semibold underline hover:no-underline"
                  >
                    View in Grants →
                  </Link>
                </div>
                {selectedRequest.grant.status === 'REVOKED' && (
                  <div>
                    <p className="text-[11px] text-rose-700">
                      Access was terminated early by <strong>{selectedRequest.grant.revoked_by_user?.full_name || 'Plant Supervisor'}</strong>.
                    </p>
                    {selectedRequest.grant.revocation_reason && (
                      <p className="mt-1 text-[11px] font-mono bg-rose-100/70 p-1.5 rounded border border-rose-200 text-rose-800">
                        Revocation Reason: {selectedRequest.grant.revocation_reason}
                      </p>
                    )}
                  </div>
                )}
                {selectedRequest.grant.status === 'EXPIRED' && (
                  <p className="text-[11px] text-slate-600">
                    The scheduled access window has ended. The vendor can no longer access this asset.
                  </p>
                )}
              </div>
            )}

            {/* High-Risk Multi-Supervisor Visualizer (R2) */}
            {selectedRequest.asset?.risk_level === 'HIGH' && (
              <div className="mb-5 p-3.5 rounded-xl bg-purple-50/70 border border-purple-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-purple-900 flex items-center gap-1.5">
                    <ShieldAlert className="h-4 w-4 text-purple-700" />
                    Two-Supervisor Approval Requirement (R2)
                  </span>
                  <span className="text-[11px] font-semibold text-purple-700">
                    {selectedRequest.approvals?.length || 0} / 2 Approvals
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-2">
                  {/* Step 1 */}
                  <div
                    className={`p-2.5 rounded-lg border text-xs ${
                      (selectedRequest.approvals?.length || 0) >= 1
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <div className="font-bold flex items-center justify-between mb-1">
                      <span>Step 1: First Supervisor</span>
                      {(selectedRequest.approvals?.length || 0) >= 1 && (
                        <CheckCircle className="h-3.5 w-3.5 text-emerald-600" />
                      )}
                    </div>
                    {(selectedRequest.approvals?.length || 0) >= 1 ? (
                      <p className="text-[11px] text-emerald-700">
                        Approved by {selectedRequest.approvals![0].supervisor?.full_name || 'Supervisor'}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-400">Awaiting 1st review</p>
                    )}
                  </div>

                  {/* Step 2 */}
                  <div
                    className={`p-2.5 rounded-lg border text-xs ${
                      (selectedRequest.approvals?.length || 0) >= 2
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : selectedRequest.status === 'WAITING_FOR_SECOND_APPROVAL'
                        ? 'bg-amber-50 border-amber-200 text-amber-900 animate-pulse'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <div className="font-bold flex items-center justify-between mb-1">
                      <span>Step 2: Second Supervisor</span>
                      {(selectedRequest.approvals?.length || 0) >= 2 && (
                        <CheckCircle className="h-3.5 w-3.5 text-emerald-600" />
                      )}
                    </div>
                    {(selectedRequest.approvals?.length || 0) >= 2 ? (
                      <p className="text-[11px] text-emerald-700">
                        Approved by {selectedRequest.approvals![1].supervisor?.full_name || 'Supervisor'}
                      </p>
                    ) : selectedRequest.status === 'WAITING_FOR_SECOND_APPROVAL' ? (
                      <p className="text-[11px] text-amber-700 font-semibold">
                        Awaiting 2nd distinct supervisor
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-400">Locked until Step 1</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Approval History List */}
            {selectedRequest.approvals && selectedRequest.approvals.length > 0 && (
              <div className="mb-4">
                <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider mb-2 block">
                  Recorded Approvals
                </span>
                <div className="space-y-1.5">
                  {selectedRequest.approvals.map((app) => (
                    <div
                      key={app.id}
                      className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center justify-between"
                    >
                      <div>
                        <span className="font-semibold text-slate-800">
                          {app.supervisor?.full_name} ({app.supervisor?.shift || 'Supervisor'})
                        </span>
                        {app.comments && (
                          <span className="text-slate-500 block text-[11px]">"{app.comments}"</span>
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-slate-400">
                        {new Date(app.created_at).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Rejection Details if rejected */}
            {selectedRequest.status === 'REJECTED' && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                <span className="font-bold block mb-0.5">Rejection Reason:</span>
                <p>{selectedRequest.rejection_reason || 'Rejected by supervisor.'}</p>
              </div>
            )}

            {/* Supervisor Action Panel */}
            {isSupervisor &&
              (selectedRequest.status === 'PENDING' ||
                selectedRequest.status === 'WAITING_FOR_SECOND_APPROVAL') && (
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  {!isRejecting ? (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Supervisor Approval Comments (Optional)
                      </label>
                      <input
                        type="text"
                        value={supervisorComments}
                        onChange={(e) => setSupervisorComments(e.target.value)}
                        placeholder="e.g. Approved for planned inspection sequence"
                        className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-emerald-500 focus:bg-white mb-3"
                      />

                      <div className="flex justify-between items-center">
                        <button
                          type="button"
                          onClick={() => setIsRejecting(true)}
                          className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 font-semibold text-xs transition-colors"
                        >
                          Reject Request...
                        </button>

                        <button
                          type="button"
                          onClick={handleApprove}
                          disabled={isSubmitting}
                          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50"
                        >
                          <CheckCircle className="h-4 w-4" />
                          <span>
                            {selectedRequest.asset?.risk_level === 'HIGH' &&
                            selectedRequest.status === 'PENDING'
                              ? 'Record First Approval'
                              : 'Approve & Issue Grant'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                      <label className="block text-xs font-bold text-rose-900">
                        Mandatory Rejection Reason *
                      </label>
                      <textarea
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="State reason for rejecting this access request..."
                        rows={2}
                        className="w-full text-xs bg-white border border-rose-300 rounded-lg p-2 focus:ring-2 focus:ring-rose-500 text-slate-900"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setIsRejecting(false)}
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-semibold text-xs"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleReject}
                          disabled={isSubmitting}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs"
                        >
                          Confirm Rejection
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
};
