import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { Incident } from '../types';
import { DEMO_INCIDENTS } from '../data/demoData';
import {
  DataSourceBanner,
  ErrorBanner,
  LoadingSpinner,
  EmptyState,
  SeverityBadge,
} from '../components/StatusStates';
import {
  AlertTriangle,
  ChevronRight,
  Filter,
  RefreshCw,
  Search,
  Eye,
  X,
} from 'lucide-react';

export const IncidentsPage: React.FC = () => {
  const { isDemoSession } = useAuth();
  const navigate = useNavigate();

  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sweepMsg, setSweepMsg] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [sortBy, setSortBy] = useState<'risk' | 'events' | 'recent'>('recent');
  const [correlating, setCorrelating] = useState(false);
  const [previewIncident, setPreviewIncident] = useState<Incident | null>(null);

  const fetchIncidents = useCallback(async () => {
    setError(null);
    if (isDemoSession) {
      setIncidents(DEMO_INCIDENTS);
      setIsDemo(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await api.get('/incidents');
      setIncidents(Array.isArray(res.data) ? res.data : []);
      setIsDemo(false);
    } catch (err) {
      console.error('Failed to fetch incidents, using demo data', err);
      setIncidents(DEMO_INCIDENTS);
      setIsDemo(true);
    } finally {
      setLoading(false);
    }
  }, [isDemoSession]);

  useEffect(() => {
    fetchIncidents();
  }, [fetchIncidents]);

  const handleTriggerCorrelation = async () => {
    setError(null);
    setSweepMsg(null);
    if (isDemo) {
      setError('Correlation sweep requires a live backend API connection.');
      return;
    }

    setCorrelating(true);
    try {
      const res = await api.post('/incidents/correlate-now');
      const created = res.data?.incidents_created ?? 0;
      setSweepMsg(
        created > 0
          ? `Correlation sweep complete: ${created} new incident(s) created (${(res.data?.incident_codes || []).join(', ')}).`
          : 'Correlation sweep complete: no new uncorrelated threat clusters found.'
      );
      await fetchIncidents();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Correlation sweep failed. Verify backend API status.');
    } finally {
      setCorrelating(false);
    }
  };

  const filteredIncidents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return incidents
      .filter((inc) => {
        if (statusFilter && inc.status !== statusFilter) return false;
        if (severityFilter && inc.severity !== severityFilter) return false;
        if (q) {
          const hay = `${inc.incident_code} ${inc.title} ${inc.source_ip || ''} ${inc.destination_ip || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'risk') return b.risk_score - a.risk_score;
        if (sortBy === 'events') return b.event_count - a.event_count;
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      });
  }, [incidents, searchTerm, statusFilter, severityFilter, sortBy]);

  const counts = useMemo(
    () => ({
      open: incidents.filter((i) => i.status === 'Open').length,
      inProgress: incidents.filter((i) => i.status === 'In Progress').length,
      contained: incidents.filter((i) => i.status === 'Contained').length,
      resolved: incidents.filter((i) => i.status === 'Resolved' || i.status === 'Closed').length,
    }),
    [incidents]
  );

  return (
    <div className="space-y-6">
      <DataSourceBanner
        isDemo={isDemo}
        message="Displaying DEMO DATA incidents. Connect the backend API to run live correlation sweeps."
        onRetry={isDemoSession ? undefined : fetchIncidents}
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {sweepMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-950/40 border border-emerald-600/40 text-emerald-200 text-xs font-mono">
          {sweepMsg}
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-slate-900/60 border border-slate-800 rounded-xl gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center space-x-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <span>Security Incident Correlation Engine</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Temporal & topological clustering of suspicious telemetry into high-confidence investigations.
          </p>
        </div>

        <button
          onClick={handleTriggerCorrelation}
          disabled={correlating}
          className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs flex items-center space-x-2 transition shadow-md shadow-cyan-950 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${correlating ? 'animate-spin' : ''}`} />
          <span>{correlating ? 'Correlating Stream...' : 'Run Correlation Sweep'}</span>
        </button>
      </div>

      {/* Status Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 bg-[#0a101f] border border-slate-800 rounded-xl flex justify-between items-center">
          <span className="text-slate-400">Open</span>
          <span className="font-mono font-bold text-rose-400 text-base">{counts.open}</span>
        </div>
        <div className="p-3 bg-[#0a101f] border border-slate-800 rounded-xl flex justify-between items-center">
          <span className="text-slate-400">In Progress</span>
          <span className="font-mono font-bold text-amber-400 text-base">{counts.inProgress}</span>
        </div>
        <div className="p-3 bg-[#0a101f] border border-slate-800 rounded-xl flex justify-between items-center">
          <span className="text-slate-400">Contained</span>
          <span className="font-mono font-bold text-cyan-400 text-base">{counts.contained}</span>
        </div>
        <div className="p-3 bg-[#0a101f] border border-slate-800 rounded-xl flex justify-between items-center">
          <span className="text-slate-400">Resolved</span>
          <span className="font-mono font-bold text-emerald-400 text-base">{counts.resolved}</span>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 bg-[#0a101f] border border-slate-800 p-3 rounded-xl text-xs">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 absolute left-3 top-2 text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter by incident code, title, or IP address..."
            className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-slate-200 placeholder-slate-500 font-mono focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Filter className="w-4 h-4 text-slate-400 hidden sm:block" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-300 font-medium"
          >
            <option value="">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Contained">Contained</option>
            <option value="Resolved">Resolved</option>
            <option value="Closed">Closed</option>
          </select>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-300 font-medium"
          >
            <option value="">All Severities</option>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Critical">Critical</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'risk' | 'events' | 'recent')}
            className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-300 font-medium"
          >
            <option value="recent">Sort: Most Recent</option>
            <option value="risk">Sort: Highest Risk</option>
            <option value="events">Sort: Event Count</option>
          </select>
        </div>
      </div>

      {/* Incidents Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-2">
            <LoadingSpinner label="Loading correlated incident queue..." />
          </div>
        ) : filteredIncidents.length === 0 ? (
          <div className="col-span-2 bg-[#0a101f] border border-slate-800 rounded-xl">
            <EmptyState
              title="No matching incidents"
              subtitle="Adjust status, severity, or search filters to view incidents."
            />
          </div>
        ) : (
          filteredIncidents.map((inc) => (
            <div
              key={inc.id}
              className="bg-[#0a101f] border border-slate-800/80 hover:border-cyan-500/50 rounded-xl p-5 transition shadow-lg group relative overflow-hidden flex flex-col justify-between sentinel-card-glow"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-xs font-bold text-cyan-400 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800/50">
                    {inc.incident_code}
                  </span>
                  <div className="flex items-center space-x-2">
                    <SeverityBadge severity={inc.severity} />
                    <span className="text-[10px] text-slate-400 font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                      {inc.status}
                    </span>
                  </div>
                </div>

                <h3 className="text-sm font-bold text-slate-100 group-hover:text-cyan-300 transition">
                  {inc.title}
                </h3>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                  {inc.description}
                </p>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400 font-mono">
                <div className="flex items-center space-x-3">
                  <span>{inc.event_count} Events</span>
                  <span>Risk: {inc.risk_score}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setPreviewIncident(inc)}
                    className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 flex items-center space-x-1 text-[11px]"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Details</span>
                  </button>
                  <button
                    onClick={() => navigate(`/investigation?incidentId=${inc.id}`)}
                    className="px-2.5 py-1 rounded bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border border-cyan-800/60 flex items-center space-x-1 text-[11px]"
                  >
                    <span>Investigate</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Quick Incident Detail Modal */}
      {previewIncident && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0a101f] border border-slate-800 rounded-xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-[#080d1a]">
              <div>
                <span className="font-mono text-xs font-bold text-cyan-400">
                  {previewIncident.incident_code}
                </span>
                <h3 className="text-sm font-bold text-white mt-0.5">{previewIncident.title}</h3>
              </div>
              <button
                onClick={() => setPreviewIncident(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="flex flex-wrap gap-2 items-center">
                <SeverityBadge severity={previewIncident.severity} />
                <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 font-mono text-slate-300">
                  Status: {previewIncident.status}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 font-mono text-slate-300">
                  Risk: {previewIncident.risk_score}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 font-mono text-slate-300">
                  {previewIncident.event_count} Correlated Events
                </span>
              </div>
              <p className="text-slate-300 leading-relaxed">{previewIncident.description}</p>
              {(previewIncident.source_ip || previewIncident.destination_ip) && (
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 font-mono text-[11px] text-slate-300">
                  Flow Indicator: {previewIncident.source_ip || 'N/A'} →{' '}
                  {previewIncident.destination_ip || 'N/A'}
                </div>
              )}
              {previewIncident.recommended_steps && previewIncident.recommended_steps.length > 0 && (
                <div>
                  <p className="font-semibold text-amber-300 mb-2">Advisory Containment Steps:</p>
                  <ul className="space-y-1.5 font-mono text-[11px] text-amber-100/90">
                    {previewIncident.recommended_steps.map((s, idx) => (
                      <li key={idx} className="p-2 rounded bg-slate-900 border border-slate-800">
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => {
                    const id = previewIncident.id;
                    setPreviewIncident(null);
                    navigate(`/investigation?incidentId=${id}`);
                  }}
                  className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs flex items-center space-x-1.5"
                >
                  <span>Open in Investigation Workspace</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
