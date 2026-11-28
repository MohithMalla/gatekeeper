import React, { useState, useEffect } from 'react';
import { RequestStatus, GrantStatus, RiskLevel } from '../types';
import { Clock, ShieldAlert, CheckCircle, XCircle, AlertCircle } from 'lucide-react';

export const RequestStatusBadge: React.FC<{ status: RequestStatus }> = ({ status }) => {
  switch (status) {
    case 'PENDING':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 shrink-0 whitespace-nowrap">
          <Clock className="h-3 w-3 shrink-0" />
          <span>Pending</span>
        </span>
      );
    case 'WAITING_FOR_SECOND_APPROVAL':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 shrink-0 whitespace-nowrap">
          <AlertCircle className="h-3 w-3 shrink-0" />
          <span>Waiting 2nd</span>
        </span>
      );
    case 'APPROVED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0 whitespace-nowrap">
          <CheckCircle className="h-3 w-3 shrink-0" />
          <span>Approved</span>
        </span>
      );
    case 'REJECTED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 shrink-0 whitespace-nowrap">
          <XCircle className="h-3 w-3 shrink-0" />
          <span>Rejected</span>
        </span>
      );
  }
};

export const GrantStatusBadge: React.FC<{
  status: GrantStatus;
  remainingSeconds?: number;
  expiryTime?: string;
  onExpire?: () => void;
}> = ({ status, remainingSeconds: initialRemaining, expiryTime, onExpire }) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    if (initialRemaining !== undefined && initialRemaining > 0) return initialRemaining;
    if (expiryTime) {
      return Math.max(0, Math.floor((new Date(expiryTime).getTime() - Date.now()) / 1000));
    }
    return 0;
  });

  useEffect(() => {
    if (initialRemaining !== undefined) {
      setSecondsLeft(initialRemaining);
    }
  }, [initialRemaining]);

  useEffect(() => {
    if (status !== 'ACTIVE') return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onExpire?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [status, onExpire]);

  switch (status) {
    case 'SCHEDULED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 shrink-0 whitespace-nowrap">
          <Clock className="h-3 w-3 shrink-0" />
          <span>Scheduled</span>
        </span>
      );
    case 'ACTIVE':
      const mins = Math.floor(secondsLeft / 60);
      const secs = secondsLeft % 60;
      const formattedRemaining = `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;

      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-300 shadow-2xs shrink-0 whitespace-nowrap">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <span>Active</span>
          <span className="font-mono text-emerald-800 bg-emerald-100/80 px-1.5 py-0.5 rounded text-[11px]">
            {formattedRemaining}
          </span>
        </span>
      );
    case 'EXPIRED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200 shrink-0 whitespace-nowrap">
          Expired
        </span>
      );
    case 'REVOKED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 shrink-0 whitespace-nowrap">
          <XCircle className="h-3 w-3 shrink-0" />
          <span>Revoked</span>
        </span>
      );
  }
};

export const RiskBadge: React.FC<{ risk: RiskLevel }> = ({ risk }) => {
  if (risk === 'HIGH') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-300 shrink-0 whitespace-nowrap">
        <ShieldAlert className="h-3 w-3 text-rose-600 shrink-0" />
        <span>High Risk <span className="hidden sm:inline">(2 Approvers)</span><span className="sm:hidden">(2)</span></span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-300 shrink-0 whitespace-nowrap">
      <span>Medium Risk <span className="hidden sm:inline">(1 Approver)</span><span className="sm:hidden">(1)</span></span>
    </span>
  );
};
