import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import {
  Settings,
  Shield,
  Server,
  User,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { user, isDemoSession } = useAuth();
  const [health, setHealth] = useState<{
    status: string;
    database?: string;
    version?: string;
  } | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const checkBackendHealth = async () => {
    setCheckingHealth(true);
    try {
      const base = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/api\/v1\/?$/, '');
      const res = await axios.get(`${base}/health`);
      setHealth(res.data);
    } catch {
      setHealth({ status: 'unreachable' });
    } finally {
      setCheckingHealth(false);
    }
  };

  useEffect(() => {
    checkBackendHealth();
  }, []);

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="p-4 bg-slate-900/60 border border-slate-800 rounded-xl">
        <h2 className="text-base font-bold text-slate-100 flex items-center space-x-2">
          <Settings className="w-5 h-5 text-cyan-400" />
          <span>System Configuration & Access Policies</span>
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Platform parameters, active RBAC role assignments, API connectivity diagnostics, and forensic architecture.
        </p>
      </div>

      <div className="space-y-4">
        {/* User Account Card */}
        <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
            <User className="w-4 h-4 text-cyan-400" />
            <span>Active Operator Identity</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-lg">
              <span className="text-slate-400 font-mono">Username</span>
              <p className="font-bold text-white text-sm mt-0.5">{user?.username || 'N/A'}</p>
            </div>
            <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-lg">
              <span className="text-slate-400 font-mono">Assigned Role</span>
              <p className="font-bold text-cyan-400 uppercase text-sm mt-0.5">{user?.role || 'N/A'}</p>
            </div>
            <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-lg">
              <span className="text-slate-400 font-mono">Session Mode</span>
              <p className={`font-bold text-sm mt-0.5 ${isDemoSession ? 'text-amber-400' : 'text-emerald-400'}`}>
                {isDemoSession ? 'Demo Preview (Offline)' : 'Authenticated JWT'}
              </p>
            </div>
          </div>
        </div>

        {/* Backend API Connectivity Diagnostics */}
        <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
              <Server className="w-4 h-4 text-cyan-400" />
              <span>API Connectivity & Platform Specifications</span>
            </h3>
            <button
              onClick={checkBackendHealth}
              disabled={checkingHealth}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-mono text-cyan-400 flex items-center space-x-1.5"
            >
              <RefreshCw className={`w-3 h-3 ${checkingHealth ? 'animate-spin' : ''}`} />
              <span>Ping /health</span>
            </button>
          </div>

          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between items-center p-2.5 rounded bg-slate-900 border border-slate-800">
              <span className="text-slate-400">Configured API Base:</span>
              <span className="text-cyan-300">{import.meta.env.VITE_API_BASE_URL || '/api/v1'}</span>
            </div>
            <div className="flex justify-between items-center p-2.5 rounded bg-slate-900 border border-slate-800">
              <span className="text-slate-400">Backend Health Status:</span>
              {health?.status === 'healthy' ? (
                <span className="text-emerald-400 inline-flex items-center space-x-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Healthy (DB: {health.database || 'connected'})</span>
                </span>
              ) : (
                <span className="text-amber-400 inline-flex items-center space-x-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Unreachable (Demo Data Fallback Active)</span>
                </span>
              )}
            </div>
            <div className="flex justify-between p-2.5 rounded bg-slate-900 border border-slate-800">
              <span className="text-slate-400">AI / ML Frameworks:</span>
              <span className="text-slate-200">Scikit-Learn (RF, LR, Isolation Forest) + SHAP</span>
            </div>
            <div className="flex justify-between p-2.5 rounded bg-slate-900 border border-slate-800">
              <span className="text-slate-400">Digital Forensics:</span>
              <span className="text-slate-200">SHA-256 Digest Verification + Hash-Chained Audit Trails</span>
            </div>
          </div>
        </div>

        {/* RBAC Policy Matrix */}
        <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
            <Shield className="w-4 h-4 text-cyan-400" />
            <span>Role-Based Access Control (RBAC) Matrix</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1">
              <p className="font-mono font-bold text-cyan-400">ADMIN</p>
              <p className="text-slate-400">
                Full SOC access, ML model retraining, incident lifecycle management, evidence ingestion, and audit chain verification.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1">
              <p className="font-mono font-bold text-slate-200">ANALYST</p>
              <p className="text-slate-400">
                Event exploration, SHAP inspection, incident triage, case notes, and evidence verification.
              </p>
            </div>
          </div>
        </div>

        {/* System Architecture Overview */}
        <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
            <Server className="w-4 h-4 text-cyan-400" />
            <span>System Architecture</span>
          </h3>
          <div className="space-y-2 text-xs font-mono">
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-2">
              <p className="text-slate-300 font-bold mb-2">Technology Stack</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex justify-between p-2 rounded bg-[#070b14] border border-slate-800">
                  <span className="text-slate-500">Frontend</span>
                  <span className="text-cyan-300">React 19 + TypeScript + Vite</span>
                </div>
                <div className="flex justify-between p-2 rounded bg-[#070b14] border border-slate-800">
                  <span className="text-slate-500">Backend</span>
                  <span className="text-cyan-300">Python FastAPI + Uvicorn</span>
                </div>
                <div className="flex justify-between p-2 rounded bg-[#070b14] border border-slate-800">
                  <span className="text-slate-500">Database</span>
                  <span className="text-cyan-300">SQLite (Local) / PostgreSQL (Prod)</span>
                </div>
                <div className="flex justify-between p-2 rounded bg-[#070b14] border border-slate-800">
                  <span className="text-slate-500">ML Pipeline</span>
                  <span className="text-cyan-300">Scikit-Learn + SHAP</span>
                </div>
                <div className="flex justify-between p-2 rounded bg-[#070b14] border border-slate-800">
                  <span className="text-slate-500">Auth</span>
                  <span className="text-cyan-300">JWT + bcrypt + RBAC</span>
                </div>
                <div className="flex justify-between p-2 rounded bg-[#070b14] border border-slate-800">
                  <span className="text-slate-500">Forensics</span>
                  <span className="text-cyan-300">SHA-256 Chain-of-Custody</span>
                </div>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1.5">
              <p className="text-slate-300 font-bold">Pipeline Flow</p>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Network Telemetry Ingestion → Feature Extraction → Hybrid Ensemble Classification (RF + LR + IF) → SHAP Explainability → Incident Correlation → Digital Forensics Evidence Chain → Hash-Chained Audit Logging
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
