import React, { useState, useEffect } from 'react';
import {
  FileText,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  X,
  Eye,
  RotateCw,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { AuditLog } from '../types';
import { formatToIST } from '../utils/timeUtils';

export const AuditPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const pageSize = 15;

  const [search, setSearch] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const res = await api.audit.list({
        search: search || undefined,
        outcome: outcomeFilter || undefined,
        action: actionFilter || undefined,
        limit: pageSize,
        offset: page * pageSize,
      });
      setLogs(res.logs);
      setTotal(res.pagination.total);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, outcomeFilter, actionFilter, page]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Friendly Explainer Banner */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="h-6 w-6 rounded-md bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-xs shrink-0">📜</span>
          <span>
            <strong>The Flight Recorder (Rule R5):</strong> Every single event — successful approvals, rejected requests, failed logins, emergency revocations, and automatic expirations — is permanently recorded here and in Supabase PostgreSQL. Logs are append-only and cannot be altered.
          </span>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 flex-1">
          {/* Search */}
          <div className="relative w-full sm:w-auto sm:min-w-[240px] flex-1">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by action, email, reason, asset..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              className="w-full pl-9 pr-3 py-2 sm:py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Outcome Filter */}
            <select
              value={outcomeFilter}
              onChange={(e) => {
                setOutcomeFilter(e.target.value);
                setPage(0);
              }}
              className="flex-1 sm:flex-initial text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">All Outcomes</option>
              <option value="SUCCESS">Success</option>
              <option value="DENIED">Denied / Refused</option>
              <option value="FAILURE">Failure</option>
            </select>

            {/* Action Filter */}
            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(0);
              }}
              className="flex-1 sm:flex-initial text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">All Actions</option>
              <option value="REQUEST_CREATED">REQUEST_CREATED</option>
              <option value="REQUEST_APPROVED">REQUEST_APPROVED</option>
              <option value="REQUEST_FIRST_APPROVAL">REQUEST_FIRST_APPROVAL</option>
              <option value="REQUEST_SECOND_APPROVAL">REQUEST_SECOND_APPROVAL</option>
              <option value="REQUEST_REJECTED">REQUEST_REJECTED</option>
              <option value="GRANT_ACTIVATED">GRANT_ACTIVATED</option>
              <option value="GRANT_EXPIRED">GRANT_EXPIRED</option>
              <option value="GRANT_REVOKED">GRANT_REVOKED</option>
              <option value="REQUEST_APPROVAL_ATTEMPT">REQUEST_APPROVAL_ATTEMPT (Denied)</option>
              <option value="AUTH_LOGIN_SUCCESS">AUTH_LOGIN_SUCCESS</option>
              <option value="AUTH_LOGIN_FAILED">AUTH_LOGIN_FAILED</option>
            </select>
          </div>
        </div>

        <button
          onClick={() => loadData()}
          className="w-full sm:w-auto p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs flex items-center justify-center gap-1.5 font-semibold transition-colors shrink-0 cursor-pointer"
        >
          <RotateCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Trail</span>
        </button>
      </div>

      {/* Audit Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="md:hidden px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
          <span>📜 Audit Events Trail</span>
          <span className="text-[10px] text-slate-400">↔️ Swipe to see all</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3">Timestamp (IST)</th>
                <th className="px-5 py-3">Actor</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Asset</th>
                <th className="px-5 py-3">Outcome</th>
                <th className="px-5 py-3">Reason / Details</th>
                <th className="px-5 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                    No audit records found matching current query.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => setSelectedLog(log)}
                    className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3.5 whitespace-nowrap font-mono text-[11px] text-slate-700 font-medium">
                      {formatToIST(log.timestamp)}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="font-semibold text-slate-900 truncate max-w-[150px]">
                        {log.actor_email || 'System'}
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono uppercase">
                        {log.actor_role}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap font-mono text-[11px] font-bold text-slate-800">
                      {log.action}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap font-mono text-[11px]">
                      {log.asset_tag ? (
                        <span className="font-bold text-slate-900">{log.asset_tag}</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {log.outcome === 'SUCCESS' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="h-3 w-3" />
                          SUCCESS
                        </span>
                      ) : log.outcome === 'DENIED' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          <AlertTriangle className="h-3 w-3" />
                          DENIED
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="h-3 w-3" />
                          FAILURE
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 max-w-xs truncate text-slate-600">
                      {log.reason || 'Operation recorded'}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedLog(log);
                        }}
                        className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        title="Inspect full event JSON"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-slate-500">
          <div className="text-center sm:text-left">
            Showing {logs.length > 0 ? page * pageSize + 1 : 0} to{' '}
            {Math.min((page + 1) * pageSize, total)} of {total} events
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage(Math.max(0, page - 1))}
              disabled={page === 0}
              className="p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-mono px-2">Page {page + 1}</span>
            <button
              onClick={() => setPage(page + 1)}
              disabled={(page + 1) * pageSize >= total}
              className="p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* EVENT INSPECTOR MODAL */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl border border-slate-200 relative animate-in fade-in zoom-in-95 duration-150 max-h-[92vh] flex flex-col">
            <button
              onClick={() => setSelectedLog(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 mb-4 pr-6">
              <div className="h-10 w-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">Audit Event Details</h3>
                <p className="text-xs font-mono text-slate-500 truncate">Event ID: {selectedLog.id}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200 mb-4 shrink-0">
              <div>
                <span className="text-slate-400 block text-[11px]">Timestamp (IST)</span>
                <span className="font-mono font-semibold text-slate-800">
                  {formatToIST(selectedLog.timestamp)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Action</span>
                <span className="font-mono font-bold text-slate-900">{selectedLog.action}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Actor</span>
                <span className="font-semibold text-slate-800 truncate block">
                  {selectedLog.actor_email || 'System'} ({selectedLog.actor_role})
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Outcome</span>
                <span className="font-bold text-slate-800">{selectedLog.outcome}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Target Type & ID</span>
                <span className="font-mono text-slate-700 truncate block">
                  {selectedLog.target_type} • {selectedLog.target_id || 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Asset Tag</span>
                <span className="font-mono font-bold text-slate-800">
                  {selectedLog.asset_tag || 'N/A'}
                </span>
              </div>
              <div className="sm:col-span-2 pt-2 border-t border-slate-200">
                <span className="text-slate-400 block text-[11px]">Reason / Message</span>
                <p className="text-slate-800 font-medium">{selectedLog.reason || 'None specified'}</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Full Details Payload (JSON)
              </span>
              <pre className="p-3 bg-slate-950 text-emerald-400 rounded-xl text-[11px] font-mono overflow-x-auto">
                {JSON.stringify(
                  {
                    id: selectedLog.id,
                    timestamp: selectedLog.timestamp,
                    actor_id: selectedLog.actor_id,
                    actor_role: selectedLog.actor_role,
                    actor_email: selectedLog.actor_email,
                    action: selectedLog.action,
                    outcome: selectedLog.outcome,
                    target_type: selectedLog.target_type,
                    target_id: selectedLog.target_id,
                    asset_id: selectedLog.asset_id,
                    asset_tag: selectedLog.asset_tag,
                    reason: selectedLog.reason,
                    ip_address: selectedLog.ip_address,
                    user_agent: selectedLog.user_agent,
                    details: selectedLog.details,
                  },
                  null,
                  2
                )}
              </pre>
            </div>

            <div className="pt-4 flex justify-end">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
