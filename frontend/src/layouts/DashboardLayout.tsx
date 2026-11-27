import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar';
import { Header } from '../components/Header';

export const DashboardLayout: React.FC = () => {
  const location = useLocation();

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

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden text-slate-800">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header title={meta.title} subtitle={meta.subtitle} />
        <main className="flex-1 overflow-y-auto p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
