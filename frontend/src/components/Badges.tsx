import React, { useState, useEffect } from 'react';
import { RequestStatus, GrantStatus, RiskLevel } from '../types';
import { Clock, ShieldAlert, CheckCircle, XCircle, AlertCircle } from 'lucide-react';

export const RequestStatusBadge: React.FC<{ status: RequestStatus }> = ({ status }) => {
  switch (status) {
    case 'PENDING':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <Clock className="h-3 w-3" />
          Pending Approval
        </span>
      );
    case 'WAITING_FOR_SECOND_APPROVAL':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">
          <AlertCircle className="h-3 w-3" />
          Waiting 2nd Approval
        </span>
      );
    case 'APPROVED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle className="h-3 w-3" />
          Approved
        </span>
      );
    case 'REJECTED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle className="h-3 w-3" />
          Rejected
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
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
          <Clock className="h-3 w-3" />
          Scheduled
        </span>
      );
    case 'ACTIVE':
      const mins = Math.floor(secondsLeft / 60);
      const secs = secondsLeft % 60;
      const formattedRemaining = `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;

      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-300 shadow-2xs">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Active</span>
          <span className="font-mono text-emerald-800 bg-emerald-100/80 px-1.5 py-0.5 rounded text-[11px]">
            {formattedRemaining} left
          </span>
        </span>
      );
    case 'EXPIRED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
          Expired
        </span>
      );
    case 'REVOKED':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle className="h-3 w-3" />
          Revoked
        </span>
      );
  }
};

export const RiskBadge: React.FC<{ risk: RiskLevel }> = ({ risk }) => {
  if (risk === 'HIGH') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-300">
        <ShieldAlert className="h-3 w-3 text-rose-600" />
        High Risk (2 Approvers)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-300">
      Medium Risk (1 Approver)
    </span>
  );
};
