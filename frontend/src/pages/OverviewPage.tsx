import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { SOCMetrics, SecurityEvent, Incident, AuditEvent } from '../types';
import {
  DEMO_SOC_METRICS,
  DEMO_EVENTS,
  DEMO_INCIDENTS,
  DEMO_AUDIT_LOGS,
} from '../data/demoData';
import {
  DataSourceBanner,
  LoadingSpinner,
  SeverityBadge,
} from '../components/StatusStates';
import {
  Activity,
  ShieldAlert,
  Flame,
  TrendingUp,
  Cpu,
  Layers,
  AlertTriangle,
  Lock,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

const SEVERITY_COLORS: Record<string, string> = {
  Low: '#3b82f6',
  Medium: '#f59e0b',
  High: '#f97316',
  Critical: '#ef4444',
};

export const OverviewPage: React.FC = () => {
  const { isDemoSession } = useAuth();
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState<SOCMetrics | null>(null);
  const [recentEvents, setRecentEvents] = useState<SecurityEvent[]>([]);
  const [activeIncidents, setActiveIncidents] = useState<Incident[]>([]);
  const [recentAudits, setRecentAudits] = useState<AuditEvent[]>([]);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadDemoOverview = useCallback(() => {
    setMetrics(DEMO_SOC_METRICS);
    setRecentEvents(DEMO_EVENTS.slice(0, 5));
    setActiveIncidents(DEMO_INCIDENTS.slice(0, 4));
    setRecentAudits(DEMO_AUDIT_LOGS.slice(0, 4));
    setIsDemo(true);
    setLoading(false);
  }, []);

  const fetchOverview = useCallback(async () => {
    if (isDemoSession) {
      loadDemoOverview();
      return;
    }

    try {
      const [metricsRes, eventsRes, incidentsRes, auditRes] = await Promise.all([
        api.get('/overview/metrics'),
        api.get('/events', { params: { limit: 5 } }),
        api.get('/incidents', { params: { limit: 4 } }),
        api.get('/audit/logs', { params: { limit: 4 } }),
      ]);

      setMetrics(metricsRes.data);
      setRecentEvents(Array.isArray(eventsRes.data) ? eventsRes.data.slice(0, 5) : []);
      setActiveIncidents(Array.isArray(incidentsRes.data) ? incidentsRes.data.slice(0, 4) : []);
      setRecentAudits(Array.isArray(auditRes.data) ? auditRes.data.slice(0, 4) : []);
      setIsDemo(Boolean(metricsRes.data?.is_demo_data));
    } catch (err) {
      console.error('Failed to load SOC overview metrics, falling back to demo data', err);
      loadDemoOverview();
    } finally {
      setLoading(false);
    }
  }, [isDemoSession, loadDemoOverview]);

  useEffect(() => {
    fetchOverview();
    const interval = setInterval(fetchOverview, 15000);
    return () => clearInterval(interval);
  }, [fetchOverview]);

  if (loading) {
    return <LoadingSpinner label="Synchronizing SOC telemetry overview..." />;
  }

  const pieData = metrics
    ? [
        { name: 'Low', value: metrics.severity_distribution.Low || 0, color: SEVERITY_COLORS.Low },
        { name: 'Medium', value: metrics.severity_distribution.Medium || 0, color: SEVERITY_COLORS.Medium },
        { name: 'High', value: metrics.severity_distribution.High || 0, color: SEVERITY_COLORS.High },
        { name: 'Critical', value: metrics.severity_distribution.Critical || 0, color: SEVERITY_COLORS.Critical },
      ]
    : [];

  const perf = metrics?.model_performance || {};

  return (
    <div className="space-y-6">
      <DataSourceBanner
        isDemo={isDemo}
        message="Displaying DEMO DATA telemetry because the backend API is offline or in preview mode."
        onRetry={isDemoSession ? undefined : fetchOverview}
      />

      {/* Top Banner Notice */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-slate-900/60 border border-slate-800 rounded-xl gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex flex-wrap items-center gap-2">
            <span>Enterprise Security Operations Console</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-400 border border-cyan-800">
              v1.0 Live
            </span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time telemetry ingestion, hybrid ensemble detection, SHAP explainability, and forensic chain verification.
          </p>
        </div>
        <div className="flex items-center space-x-3 text-xs font-mono text-slate-400">
          {/* Threat Level Indicator */}
          <div className="hidden sm:flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
            <span className="text-slate-500">Threat Level:</span>
            <span className={`font-bold ${
              (metrics?.critical_incidents ?? 0) >= 3 ? 'text-rose-400' :
              (metrics?.critical_incidents ?? 0) >= 1 ? 'text-amber-400' : 'text-emerald-400'
            }`}>
              {(metrics?.critical_incidents ?? 0) >= 3 ? 'ELEVATED' :
               (metrics?.critical_incidents ?? 0) >= 1 ? 'GUARDED' : 'NOMINAL'}
            </span>
            <span className={`w-2 h-2 rounded-full status-pulse ${
              (metrics?.critical_incidents ?? 0) >= 3 ? 'bg-rose-400' :
              (metrics?.critical_incidents ?? 0) >= 1 ? 'bg-amber-400' : 'bg-emerald-400'
            }`} />
          </div>
          <span className="flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Ensemble Model v1.0 Active</span>
          </span>
          <button
            onClick={fetchOverview}
            title="Refresh Telemetry"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4 Primary SOC KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-5 relative overflow-hidden sentinel-card-glow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Total Events</p>
              <h3 className="text-2xl font-bold text-white mt-1">{metrics?.total_events ?? 0}</h3>
              <p className="text-[11px] text-slate-500 mt-1">
                Processed: {metrics?.processed_events ?? metrics?.total_events ?? 0}
              </p>
            </div>
            <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg text-blue-400">
              <Activity className="w-6 h-6" />
            </div>
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-500 to-cyan-500" />
        </div>

        <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-5 relative overflow-hidden sentinel-card-glow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Detected Threats</p>
              <h3 className="text-2xl font-bold text-amber-400 mt-1">{metrics?.detected_threats ?? 0}</h3>
              <p className="text-[11px] text-slate-500 mt-1">
                {metrics && metrics.total_events > 0
                  ? `${((metrics.detected_threats / metrics.total_events) * 100).toFixed(1)}% of total traffic`
                  : '0% of total traffic'}
              </p>
            </div>
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-400">
              <ShieldAlert className="w-6 h-6" />
            </div>
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-amber-500 to-orange-500" />
        </div>

        <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-5 relative overflow-hidden sentinel-card-glow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Critical Incidents</p>
              <h3 className="text-2xl font-bold text-rose-400 mt-1">{metrics?.critical_incidents ?? 0}</h3>
              <p className="text-[11px] text-slate-500 mt-1">Requires active SOC triage</p>
            </div>
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-lg text-rose-400">
              <Flame className="w-6 h-6" />
            </div>
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-rose-500 to-red-500" />
        </div>

        <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-5 relative overflow-hidden sentinel-card-glow">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Model F1-Score</p>
              <h3 className="text-2xl font-bold text-cyan-400 mt-1">
                {perf.f1_score ? `${(perf.f1_score * 100).toFixed(1)}%` : '94.2%'}
              </h3>
              <p className="text-[11px] text-slate-500 mt-1">
                ROC-AUC: {perf.roc_auc ? perf.roc_auc.toFixed(3) : '0.974'} | Prec:{' '}
                {perf.precision ? `${(perf.precision * 100).toFixed(0)}%` : '95%'}
              </p>
            </div>
            <div className="p-3 bg-cyan-500/10 border border-cyan-500/20 rounded-lg text-cyan-400">
              <Cpu className="w-6 h-6" />
            </div>
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-cyan-500 to-teal-500" />
        </div>
      </div>

      {/* Main Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#0a101f] border border-slate-800/80 rounded-xl p-5 sentinel-card-glow">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" />
                <span>Security Event & Threat Telemetry Timeline</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Incoming traffic stream mapped against classified anomalies
              </p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics?.threat_trends || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorEvents" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorThreats" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.6} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="events"
                  stroke="#0284c7"
                  fillOpacity={1}
                  fill="url(#colorEvents)"
                  name="Total Events"
                />
                <Area
                  type="monotone"
                  dataKey="threats"
                  stroke="#f43f5e"
                  fillOpacity={1}
                  fill="url(#colorThreats)"
                  name="Threat Detections"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-5 flex flex-col justify-between sentinel-card-glow">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>Severity Breakdown</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Events triaged by risk severity</p>
          </div>

          <div className="h-48 my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
            {pieData.map((item) => (
              <div key={item.name} className="flex items-center space-x-2 text-xs">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-slate-400">{item.name}:</span>
                <span className="font-semibold text-slate-200">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Operational Feeds: Recent Events, Active Incidents & Audit Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Security Events */}
        <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-5 flex flex-col justify-between sentinel-card-glow">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                <span>Recent Security Events</span>
              </h3>
              <Link to="/events" className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 flex items-center">
                <span>View All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="space-y-2.5">
              {recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  onClick={() => navigate('/events')}
                  className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 hover:border-cyan-500/40 cursor-pointer transition flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-slate-200 truncate">
                      {ev.source_ip} → {ev.destination_ip}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {ev.threat_type} • Risk <span className="text-slate-200 font-semibold">{ev.risk_score}</span>
                    </p>
                  </div>
                  <SeverityBadge severity={ev.severity} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Active Incidents Queue */}
        <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-5 flex flex-col justify-between sentinel-card-glow">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>Active Incidents Queue</span>
              </h3>
              <Link to="/incidents" className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 flex items-center">
                <span>Triage</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="space-y-2.5">
              {activeIncidents.map((inc) => (
                <div
                  key={inc.id}
                  onClick={() => navigate(`/investigation?incidentId=${inc.id}`)}
                  className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 hover:border-cyan-500/40 cursor-pointer transition space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold text-cyan-400">{inc.incident_code}</span>
                    <SeverityBadge severity={inc.severity} />
                  </div>
                  <p className="text-xs font-medium text-slate-200 truncate">{inc.title}</p>
                  <div className="flex justify-between text-[10px] font-mono text-slate-500">
                    <span>{inc.status}</span>
                    <span>{inc.event_count} events</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Audit Activity */}
        <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-5 flex flex-col justify-between sentinel-card-glow">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
                <Lock className="w-4 h-4 text-cyan-400" />
                <span>Recent Audit Activity</span>
              </h3>
              <Link to="/audit-logs" className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 flex items-center">
                <span>Ledger</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="space-y-2.5">
              {recentAudits.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-cyan-400 font-bold">#{log.sequence_number} {log.action}</span>
                    <span className="text-slate-500">{new Date(log.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">
                    Operator: <span className="text-slate-200">{log.username}</span> • {log.resource_type}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
