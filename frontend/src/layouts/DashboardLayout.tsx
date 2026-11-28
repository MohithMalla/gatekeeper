import React, { useState } from 'react';
import { Outlet, useLocation, NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  GitPullRequest,
  KeyRound,
  Server,
  FileText,
  Menu,
} from 'lucide-react';
import { Sidebar } from '../components/Sidebar';
import { Header } from '../components/Header';
import { useAuth } from '../context/AuthContext';

export const DashboardLayout: React.FC = () => {
  const location = useLocation();
  const { user, isSupervisor, isAdmin } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const getPageMeta = (pathname: string) => {
    switch (pathname) {
      case '/dashboard':
        return { title: 'Operations Dashboard', subtitle: 'Real-time asset access status and approval queues' };
      case '/requests':
        return { title: 'Access Requests', subtitle: 'Manage vendor time-limited access requests and approvals' };
      case '/grants':
        return { title: 'Active Grants & Authorizations', subtitle: 'Time-bound access windows with immediate revocation controls' };
      case '/assets':
        return { title: 'Plant Assets & Criticality', subtitle: 'Kestrel Valley Water Board PLCs, HMIs and risk classifications' };
      case '/audit':
        return { title: 'Security Audit Trail', subtitle: 'Append-only immutable event log for compliance and investigation' };
      default:
        return { title: 'GateKeeper', subtitle: 'KVWB Controlled Access Management' };
    }
  };

  const meta = getPageMeta(location.pathname);

  const bottomNavItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Requests', path: '/requests', icon: GitPullRequest },
    { label: 'Grants', path: '/grants', icon: KeyRound },
    { label: 'Assets', path: '/assets', icon: Server },
    ...(isSupervisor || isAdmin
      ? [{ label: 'Audit', path: '/audit', icon: FileText }]
      : []),
  ];

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden text-slate-800">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          title={meta.title}
          subtitle={meta.subtitle}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
        
        <main className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-8 pb-20 md:pb-8">
          <Outlet />
        </main>

        {/* Mobile Bottom Navigation Bar (Visible on mobile screens < md) */}
        <nav
          className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-slate-200 z-30 px-2 py-1.5 flex items-center justify-around shadow-lg"
          aria-label="Mobile Navigation Bar"
        >
          {bottomNavItems.slice(0, 4).map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-2.5 rounded-lg text-[10px] font-semibold transition-colors ${
                  isActive
                    ? 'text-emerald-600 bg-emerald-50/80 font-bold'
                    : 'text-slate-500 hover:text-slate-900'
                }`
              }
            >
              <item.icon className="h-4 w-4 mb-0.5" />
              <span>{item.label}</span>
            </NavLink>
          ))}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center py-1 px-2.5 rounded-lg text-[10px] font-semibold text-slate-500 hover:text-slate-900 transition-colors"
          >
            <Menu className="h-4 w-4 mb-0.5" />
            <span>Menu</span>
          </button>
        </nav>
      </div>
    </div>
  );
};
