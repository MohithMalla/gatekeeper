import React, { useState, useEffect } from 'react';
import {
  Clock,
  FastForward,
  RotateCcw,
  AlertTriangle,
  Shield,
  CheckCircle2,
  BookOpen,
  HelpCircle,
  Menu,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { SystemGuideModal } from './SystemGuideModal';

export const Header: React.FC<{
  title: string;
  subtitle?: string;
  onOpenMobileMenu?: () => void;
}> = ({ title, subtitle, onOpenMobileMenu }) => {
  const { user, isSupervisor, isAdmin } = useAuth();
  const [systemTime, setSystemTime] = useState<string>(new Date().toISOString());
  const [isSimulating, setIsSimulating] = useState(false);
  const [simMessage, setSimMessage] = useState<string | null>(null);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [tzMode, setTzMode] = useState<'UTC' | 'IST'>(() => {
    return (localStorage.getItem('gatekeeper_tz') as 'UTC' | 'IST') || 'IST';
  });

  const toggleTz = () => {
    const next = tzMode === 'UTC' ? 'IST' : 'UTC';
    setTzMode(next);
    localStorage.setItem('gatekeeper_tz', next);
    window.dispatchEvent(new CustomEvent('gatekeeper:tz_changed', { detail: next }));
  };

  const fetchTime = async () => {
    try {
      const res = await api.system.getTime();
      setSystemTime(res.currentTime);
    } catch (e) {
      // fallback
      setSystemTime(new Date().toISOString());
    }
  };

  useEffect(() => {
    fetchTime();
    const timer = setInterval(fetchTime, 10000);
    return () => clearInterval(timer);
  }, []);

  const handleAdvance = async (minutes: number) => {
    setIsSimulating(true);
    try {
      const res = await api.system.advanceTime(minutes);
      setSystemTime(res.newTime);
      setSimMessage(`Advanced +${minutes}m (${res.grantsProcessed} grants auto-processed)`);
      setTimeout(() => setSimMessage(null), 4000);
      window.dispatchEvent(new Event('gatekeeper:refresh'));
    } catch (err: any) {
      alert(`Simulation failed: ${err.message}`);
    } finally {
      setIsSimulating(false);
    }
  };

  const handleReset = async () => {
    setIsSimulating(true);
    try {
      const res = await api.system.resetTime();
      setSystemTime(res.currentTime);
      setSimMessage('System clock reset to real-world UTC');
      setTimeout(() => setSimMessage(null), 4000);
      window.dispatchEvent(new Event('gatekeeper:refresh'));
    } catch (err: any) {
      alert(`Clock reset failed: ${err.message}`);
    } finally {
      setIsSimulating(false);
    }
  };

  const fullFormattedTime = new Date(systemTime).toLocaleString('en-US', {
    timeZone: tzMode === 'IST' ? 'Asia/Kolkata' : 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const shortFormattedTime = new Date(systemTime).toLocaleString('en-US', {
    timeZone: tzMode === 'IST' ? 'Asia/Kolkata' : 'UTC',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  return (
    <header className="h-16 bg-white border-b border-slate-200/80 px-3 sm:px-5 lg:px-8 flex items-center justify-between shrink-0 gap-2">
      {/* Left: Mobile Menu Toggle & Page Titles */}
      <div className="flex items-center min-w-0 mr-2">
        {onOpenMobileMenu && (
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 -ml-1 mr-1.5 sm:mr-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="text-sm sm:text-base lg:text-lg font-bold text-slate-900 tracking-tight truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[11px] sm:text-xs text-slate-500 font-normal hidden md:block truncate">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Right: Controls & Clocks */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {/* System Time & Simulation Panel */}
        <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 shadow-2xs text-xs">
          <Clock className="h-3.5 w-3.5 text-slate-500 shrink-0" />
          
          {/* Detailed time on sm+, short time on mobile */}
          <span className="font-mono text-slate-700 font-medium hidden sm:inline">
            {fullFormattedTime} {tzMode}
          </span>
          <span className="font-mono text-slate-700 font-medium sm:hidden text-[11px]">
            {shortFormattedTime} {tzMode}
          </span>

          <button
            onClick={toggleTz}
            title={`Switch display between UTC and IST (${tzMode === 'UTC' ? 'show Indian Standard Time' : 'show UTC'})`}
            className="px-1.5 py-0.5 rounded bg-slate-200/70 hover:bg-slate-300/80 text-slate-700 text-[10px] font-bold transition-colors"
          >
            {tzMode === 'UTC' ? 'IST' : 'UTC'}
          </button>

          {(isSupervisor || isAdmin) && (
            <div className="flex items-center gap-1 pl-1.5 border-l border-slate-200 ml-0.5 sm:ml-1">
              <button
                onClick={() => handleAdvance(15)}
                disabled={isSimulating}
                title="Fast-forward +15 mins to test grant activation/expiry without waiting"
                className="px-1.5 py-0.5 rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-semibold flex items-center gap-0.5 transition-colors disabled:opacity-50"
              >
                <FastForward className="h-2.5 w-2.5 text-emerald-600" />
                <span>+15m</span>
              </button>
              <button
                onClick={() => handleAdvance(60)}
                disabled={isSimulating}
                title="Fast-forward +60 mins (advance 1 hour to test auto-expiry R3)"
                className="hidden sm:inline-flex px-1.5 py-0.5 rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-semibold transition-colors disabled:opacity-50"
              >
                +60m
              </button>
              <button
                onClick={handleReset}
                disabled={isSimulating}
                title="Reset simulation clock back to real current time"
                className="p-1 rounded bg-white hover:bg-slate-100 text-slate-500 border border-slate-200 text-[10px] transition-colors disabled:opacity-50"
              >
                <RotateCcw className="h-2.5 w-2.5" />
              </button>
            </div>
          )}
        </div>

        {/* Quick System Guide Button */}
        <button
          onClick={() => setIsGuideOpen(true)}
          className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200/80 text-emerald-800 text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors shrink-0 cursor-pointer"
          title="Open beginner-friendly guide to understand GateKeeper"
        >
          <HelpCircle className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          <span className="hidden sm:inline">System Guide</span>
          <span className="sm:hidden text-[11px]">Guide</span>
        </button>

        {/* Security Incident Reference Pill */}
        <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-medium">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          <span>Active Guard: Zero Shared VPNs</span>
        </div>

        {simMessage && (
          <div className="fixed top-18 right-4 left-4 sm:left-auto sm:right-6 z-50 bg-slate-900 text-white text-xs px-3.5 py-2 rounded-lg shadow-xl border border-slate-700 flex items-center justify-center sm:justify-start gap-2 animate-bounce">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span className="truncate">{simMessage}</span>
          </div>
        )}
      </div>

      <SystemGuideModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />
    </header>
  );
};
