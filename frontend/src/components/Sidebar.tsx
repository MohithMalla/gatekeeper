import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  ShieldCheck,
  LayoutDashboard,
  GitPullRequest,
  KeyRound,
  Server,
  FileText,
  LogOut,
  UserCheck,
  Clock,
  ExternalLink,
  BookOpen,
  HelpCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SystemGuideModal } from './SystemGuideModal';

export const Sidebar: React.FC = () => {
  const { user, logout, isSupervisor, isAdmin, isVendor } = useAuth();
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  const navItems = [
    {
      label: 'Dashboard',
      subtitle: 'Overview & Queue',
      path: '/dashboard',
      icon: LayoutDashboard,
      roles: ['VENDOR', 'SUPERVISOR', 'ADMIN'],
    },
    {
      label: 'Access Requests',
      subtitle: 'Submit & Review',
      path: '/requests',
      icon: GitPullRequest,
      roles: ['VENDOR', 'SUPERVISOR', 'ADMIN'],
    },
    {
      label: 'Active Grants',
      subtitle: 'Live Keys & Timers',
      path: '/grants',
      icon: KeyRound,
      roles: ['VENDOR', 'SUPERVISOR', 'ADMIN'],
    },
    {
      label: 'Plant Assets',
      subtitle: 'PLCs & Risk Levels',
      path: '/assets',
      icon: Server,
      roles: ['VENDOR', 'SUPERVISOR', 'ADMIN'],
    },
    {
      label: 'Audit Trail',
      subtitle: 'Flight Recorder',
      path: '/audit',
      icon: FileText,
      roles: ['SUPERVISOR', 'ADMIN'],
    },
  ];

  const filteredNav = navItems.filter(
    (item) => user && item.roles.includes(user.role)
  );

  return (
    <aside className="w-64 bg-slate-950 text-slate-300 flex flex-col border-r border-slate-800/80 shrink-0">
      {/* Brand Header */}
      <div className="h-16 flex items-center px-6 gap-3 border-b border-slate-800/80">
        <div className="h-9 w-9 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-extrabold text-white tracking-tight text-base">GATEKEEPER</span>
          </div>
          <p className="text-[10px] text-slate-400 font-medium tracking-wider uppercase">
            KVWB Access Control
          </p>
        </div>
      </div>

      {/* Role / Org Pill */}
      <div className="px-5 pt-5 pb-3">
        <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-slate-400 font-medium">Session Role</span>
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-semibold tracking-wide ${
                user?.role === 'SUPERVISOR'
                  ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                  : user?.role === 'ADMIN'
                  ? 'bg-purple-500/15 text-purple-400 border border-purple-500/30'
                  : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              }`}
            >
              {user?.role}
            </span>
          </div>
          <div className="text-xs text-white font-medium truncate">{user?.organization}</div>
          {user?.shift && (
            <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-1">
              <Clock className="h-3 w-3 text-slate-400" />
              <span>{user.shift}</span>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
          Operations
        </div>
        {filteredNav.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
              }`
            }
          >
            <item.icon className="h-4 w-4 shrink-0" />
            <div className="min-w-0">
              <div className="leading-tight">{item.label}</div>
              <div className="text-[10px] text-slate-400 font-normal leading-tight">{item.subtitle}</div>
            </div>
          </NavLink>
        ))}

        {/* Quick System Guide Pill */}
        <div className="pt-4 px-1">
          <button
            onClick={() => setIsGuideOpen(true)}
            className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-950/80 to-slate-900 border border-emerald-500/30 text-emerald-300 hover:text-white hover:border-emerald-400/50 flex items-center justify-between text-xs font-semibold shadow-xs transition-all group"
          >
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-emerald-400 group-hover:scale-110 transition-transform" />
              <span>How System Works</span>
            </div>
            <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded font-mono">Guide</span>
          </button>
        </div>
      </nav>

      {/* Footer / User Profile & Logout */}
      <div className="p-4 border-t border-slate-800/80 bg-slate-950/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 text-xs font-bold uppercase">
              {user?.full_name?.charAt(0) || 'U'}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user?.full_name}</p>
              <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={() => logout()}
            title="Sign out of GateKeeper"
            className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-md transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      <SystemGuideModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />
    </aside>
  );
};
