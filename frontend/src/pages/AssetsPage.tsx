import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Server, ShieldAlert, ShieldCheck, KeyRound, Clock, Plus, ArrowRight } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Asset } from '../types';
import { RiskBadge } from '../components/Badges';

export const AssetsPage: React.FC = () => {
  const { isVendor } = useAuth();
  const navigate = useNavigate();

  const [assets, setAssets] = useState<Asset[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = async () => {
    try {
      const res = await api.assets.list();
      setAssets(res.assets);
    } catch (err) {
      console.error('Failed to load assets:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const handleRefresh = () => loadData();
    window.addEventListener('gatekeeper:refresh', handleRefresh);
    return () => window.removeEventListener('gatekeeper:refresh', handleRefresh);
  }, []);

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto">
      {/* Overview Banner */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">KVWB Control Infrastructure</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Programmable Logic Controllers (PLCs) and Human-Machine Interfaces (HMIs) governing the Kestrel Valley drinking water plant.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 shrink-0">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>All 4 Assets Online</span>
        </div>
      </div>

      {/* Safety Policy Rule Explainer Card */}
      <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2 shadow-2xs">
        <div className="font-bold text-slate-900 flex items-center gap-2 text-xs">
          <span>🛡️ Why Risk Levels Matter (Requirement R2):</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="p-2.5 rounded-lg bg-blue-50/70 border border-blue-200/80">
            <span className="font-bold text-blue-900 block text-xs">MEDIUM RISK (1 Approver):</span>
            <p className="text-[11px] text-blue-800 mt-0.5">
              PLC-03 (Filter Backwash) & PLC-05 (Intake Pumps) handle mechanical water flow. Requires 1 supervisor to review and authorize.
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-rose-50/70 border border-rose-200/80">
            <span className="font-bold text-rose-900 block text-xs">HIGH RISK (2 Approvers):</span>
            <p className="text-[11px] text-rose-800 mt-0.5">
              PLC-07 (Chlorine Dosing) & HMI-02 (Operator Screen) control chemical safety. By law, <strong>2 independent supervisors</strong> must approve to ensure zero unauthorized dosing changes!
            </p>
          </div>
        </div>
      </div>

      {/* Asset Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {assets.map((asset) => (
          <div
            key={asset.id}
            className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-6 flex flex-col justify-between hover:border-slate-300 transition-all group"
          >
            <div>
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <div
                    className={`h-10 w-10 sm:h-11 sm:w-11 rounded-xl flex items-center justify-center border font-mono font-bold text-xs sm:text-sm shrink-0 ${
                      asset.risk_level === 'HIGH'
                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                        : 'bg-blue-50 border-blue-200 text-blue-700'
                    }`}
                  >
                    {asset.tag}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-emerald-600 transition-colors truncate">
                      {asset.name}
                    </h3>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Criticality: {asset.criticality}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="shrink-0">
                  <RiskBadge risk={asset.risk_level} />
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed mb-4">{asset.description}</p>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-3 sm:gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-slate-700 font-semibold">
                    {asset.stats?.activeGrantsCount ?? 0}
                  </span>
                  <span className="text-slate-400 text-[11px]">Active</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-amber-600" />
                  <span className="text-slate-700 font-semibold">
                    {asset.stats?.pendingRequestsCount ?? 0}
                  </span>
                  <span className="text-slate-400 text-[11px]">Pending</span>
                </div>
              </div>

              {isVendor && (
                <button
                  onClick={() => navigate(`/requests?action=new`)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs flex items-center gap-1 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Request Access</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
