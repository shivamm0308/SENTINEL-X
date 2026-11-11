import React from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Settings,
  Shield,
  Key,
  Server,
  User,
  CheckCircle2
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="p-4 bg-slate-900/60 border border-slate-800 rounded-xl">
        <h2 className="text-base font-bold text-slate-100 flex items-center space-x-2">
          <Settings className="w-5 h-5 text-cyan-400" />
          <span>System Configuration & Access Policies</span>
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Platform parameters, active RBAC role assignments, cryptographic credentials, and storage paths.
        </p>
      </div>

      <div className="space-y-4">
        {/* User Account Card */}
        <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
            <User className="w-4 h-4 text-cyan-400" />
            <span>Active Operator Identity</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-lg">
              <span className="text-slate-400 font-mono">Username:</span>
              <p className="font-bold text-white text-sm mt-0.5">{user?.username}</p>
            </div>
            <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-lg">
              <span className="text-slate-400 font-mono">Assigned Role:</span>
              <p className="font-bold text-cyan-400 uppercase text-sm mt-0.5">{user?.role}</p>
            </div>
          </div>
        </div>

        {/* System Architecture Specifications */}
        <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
            <Server className="w-4 h-4 text-cyan-400" />
            <span>Platform Telemetry & Architecture Specifications</span>
          </h3>

          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between p-2.5 rounded bg-slate-900 border border-slate-800">
              <span className="text-slate-400">Core Engine:</span>
              <span className="text-slate-200">FastAPI 0.162 / Uvicorn (Asynchronous Python 3.14)</span>
            </div>
            <div className="flex justify-between p-2.5 rounded bg-slate-900 border border-slate-800">
              <span className="text-slate-400">Primary Database:</span>
              <span className="text-slate-200">SQLite (Production-compatible SQLAlchemy Core Models)</span>
            </div>
            <div className="flex justify-between p-2.5 rounded bg-slate-900 border border-slate-800">
              <span className="text-slate-400">AI / ML Frameworks:</span>
              <span className="text-slate-200">Scikit-Learn (RF, LR, Isolation Forest) + SHAP 0.54</span>
            </div>
            <div className="flex justify-between p-2.5 rounded bg-slate-900 border border-slate-800">
              <span className="text-slate-400">Digital Forensics:</span>
              <span className="text-slate-200">SHA-256 Digest Verification + Hash-Chained Audit Trails</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

