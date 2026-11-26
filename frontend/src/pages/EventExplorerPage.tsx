import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { SecurityEvent, SHAPExplanation } from '../types';
import { DEMO_EVENTS, DEMO_SHAP_EXPLANATIONS } from '../data/demoData';
import {
  DataSourceBanner,
  ErrorBanner,
  LoadingSpinner,
  EmptyState,
  SeverityBadge,
} from '../components/StatusStates';
import {
  Search,
  Cpu,
  ChevronRight,
  X,
  ArrowUpDown,
  RotateCcw,
  ExternalLink,
} from 'lucide-react';

type SortField = 'timestamp' | 'risk_score' | 'severity' | 'source_ip';
type SortDirection = 'asc' | 'desc';

const SEVERITY_ORDER: Record<string, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

export const EventExplorerPage: React.FC = () => {
  const { isDemoSession } = useAuth();
  const navigate = useNavigate();

  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('');
  const [protocolFilter, setProtocolFilter] = useState<string>('');
  const [threatOnly, setThreatOnly] = useState<boolean>(false);

  const [sortField, setSortField] = useState<SortField>('timestamp');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  // Selected event modal
  const [selectedEvent, setSelectedEvent] = useState<SecurityEvent | null>(null);
  const [explanation, setExplanation] = useState<SHAPExplanation | null>(null);
  const [loadingShap, setLoadingShap] = useState(false);

  const fetchEvents = useCallback(async () => {
    setError(null);
    if (isDemoSession) {
      setEvents(DEMO_EVENTS);
      setIsDemo(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await api.get('/events', { params: { limit: 150 } });
      setEvents(Array.isArray(res.data) ? res.data : []);
      setIsDemo(false);
    } catch (err) {
      console.error('Failed to load security events, using demo data', err);
      setEvents(DEMO_EVENTS);
      setIsDemo(true);
    } finally {
      setLoading(false);
    }
  }, [isDemoSession]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'source_ip' ? 'asc' : 'desc');
    }
  };

  const clearFilters = () => {
    setSearchTerm('');
    setSeverityFilter('');
    setProtocolFilter('');
    setThreatOnly(false);
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = events.filter((ev) => {
      if (severityFilter && ev.severity !== severityFilter) return false;
      if (protocolFilter && ev.protocol.toUpperCase() !== protocolFilter) return false;
      if (threatOnly && !ev.is_threat) return false;
      if (q) {
        const hay = `${ev.source_ip} ${ev.destination_ip} ${ev.protocol} ${ev.threat_type} ${ev.event_type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'timestamp') {
        cmp = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
      } else if (sortField === 'risk_score') {
        cmp = a.risk_score - b.risk_score;
      } else if (sortField === 'severity') {
        cmp = (SEVERITY_ORDER[a.severity] || 0) - (SEVERITY_ORDER[b.severity] || 0);
      } else if (sortField === 'source_ip') {
        cmp = a.source_ip.localeCompare(b.source_ip);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [events, searchTerm, severityFilter, protocolFilter, threatOnly, sortField, sortDir]);

  const handleSelectEvent = async (ev: SecurityEvent) => {
    setSelectedEvent(ev);
    setExplanation(null);
    setLoadingShap(true);

    if (isDemo) {
      setExplanation(DEMO_SHAP_EXPLANATIONS[ev.id] || DEMO_SHAP_EXPLANATIONS.default);
      setLoadingShap(false);
      return;
    }

    try {
      const res = await api.get(`/events/${ev.id}/explanation`);
      setExplanation(res.data);
    } catch (err) {
      console.error('Failed to fetch SHAP explanation', err);
      setExplanation(DEMO_SHAP_EXPLANATIONS[ev.id] || DEMO_SHAP_EXPLANATIONS.default);
    } finally {
      setLoadingShap(false);
    }
  };

  return (
    <div className="space-y-6">
      <DataSourceBanner
        isDemo={isDemo}
        message="Displaying DEMO DATA security events. Connect the backend API to inspect live ingested telemetry."
        onRetry={isDemoSession ? undefined : fetchEvents}
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Search, Filters & Sort Controls */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 p-4 bg-[#0a101f] border border-slate-800 rounded-xl">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by IP, threat class, protocol, or event type..."
            className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 font-medium"
          >
            <option value="">All Severities</option>
            <option value="Low">Low Severity</option>
            <option value="Medium">Medium Severity</option>
            <option value="High">High Severity</option>
            <option value="Critical">Critical Severity</option>
          </select>

          <select
            value={protocolFilter}
            onChange={(e) => setProtocolFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 font-medium"
          >
            <option value="">All Protocols</option>
            <option value="TCP">TCP</option>
            <option value="UDP">UDP</option>
            <option value="ICMP">ICMP</option>
          </select>

          <label className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer bg-slate-900 border border-slate-800 px-3 py-2 rounded-lg">
            <input
              type="checkbox"
              checked={threatOnly}
              onChange={(e) => setThreatOnly(e.target.checked)}
              className="rounded bg-slate-800 border-slate-700 text-cyan-500 focus:ring-0"
            />
            <span>Threats Only</span>
          </label>

          {(searchTerm || severityFilter || protocolFilter || threatOnly) && (
            <button
              onClick={clearFilters}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 flex items-center space-x-1.5 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Count & Sort Summary */}
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <span>
          Showing <span className="font-mono font-bold text-cyan-400">{filteredAndSorted.length}</span> of{' '}
          <span className="font-mono text-slate-300">{events.length}</span> events
        </span>
        <span className="font-mono text-[11px] text-slate-500">
          Sorted by <span className="text-slate-300">{sortField}</span> ({sortDir.toUpperCase()})
        </span>
      </div>

      {/* Main Table View */}
      <div className="bg-[#0a101f] border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#080d1a] border-b border-slate-800 text-slate-400 font-mono text-[11px] uppercase tracking-wider">
              <tr>
                <th
                  onClick={() => handleSort('timestamp')}
                  className="py-3 px-4 cursor-pointer hover:text-cyan-400 select-none"
                >
                  <span className="inline-flex items-center space-x-1">
                    <span>Timestamp</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th
                  onClick={() => handleSort('source_ip')}
                  className="py-3 px-4 cursor-pointer hover:text-cyan-400 select-none"
                >
                  <span className="inline-flex items-center space-x-1">
                    <span>Source Host</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th className="py-3 px-4">Destination Host</th>
                <th className="py-3 px-4">Classification</th>
                <th
                  onClick={() => handleSort('risk_score')}
                  className="py-3 px-4 cursor-pointer hover:text-cyan-400 select-none"
                >
                  <span className="inline-flex items-center space-x-1">
                    <span>Risk Score</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th
                  onClick={() => handleSort('severity')}
                  className="py-3 px-4 cursor-pointer hover:text-cyan-400 select-none"
                >
                  <span className="inline-flex items-center space-x-1">
                    <span>Severity</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th className="py-3 px-4">SHAP</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {loading ? (
                <tr>
                  <td colSpan={8}>
                    <LoadingSpinner label="Loading security event stream..." />
                  </td>
                </tr>
              ) : filteredAndSorted.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      title="No matching security events"
                      subtitle="Adjust your IP search, protocol, or severity filters."
                    />
                  </td>
                </tr>
              ) : (
                filteredAndSorted.map((ev) => (
                  <tr
                    key={ev.id}
                    onClick={() => handleSelectEvent(ev)}
                    className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-slate-400 text-[11px] whitespace-nowrap">
                      {new Date(ev.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                      {ev.source_ip}:{ev.source_port || 0}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                      {ev.destination_ip}:{ev.destination_port || 0}{' '}
                      <span className="text-[10px] text-slate-500">({ev.protocol})</span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center space-x-1.5 px-2 py-0.5 rounded text-[11px] font-medium ${
                          ev.is_threat
                            ? 'bg-rose-950 text-rose-300 border border-rose-800/50'
                            : 'bg-emerald-950 text-emerald-300 border border-emerald-800/50'
                        }`}
                      >
                        <span>{ev.threat_type}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-200">{ev.risk_score}</td>
                    <td className="py-3 px-4">
                      <SeverityBadge severity={ev.severity} />
                    </td>
                    <td className="py-3 px-4">
                      {ev.shap_available ? (
                        <span className="text-[10px] text-cyan-400 font-mono px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-800/60">
                          SHAP Ready
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-600 font-mono">None</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button className="text-cyan-400 hover:text-cyan-300 p-1">
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Event Detail Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0a101f] border border-slate-800 rounded-xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-[#080d1a]">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                  <span>Security Event Forensic Record</span>
                  <span className="text-xs font-mono text-cyan-400">#{selectedEvent.id.slice(0, 8)}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 font-mono">
                  {selectedEvent.source_ip} → {selectedEvent.destination_ip} ({selectedEvent.protocol})
                </p>
              </div>
              <button
                onClick={() => setSelectedEvent(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                  <p className="text-[10px] text-slate-400 font-mono uppercase">Composite Risk</p>
                  <p className="text-xl font-black text-rose-400 mt-0.5">{selectedEvent.risk_score}</p>
                </div>
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                  <p className="text-[10px] text-slate-400 font-mono uppercase">Random Forest</p>
                  <p className="text-base font-bold text-cyan-400 mt-0.5">
                    {(selectedEvent.rf_score * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                  <p className="text-[10px] text-slate-400 font-mono uppercase">Logistic Reg.</p>
                  <p className="text-base font-bold text-cyan-400 mt-0.5">
                    {(selectedEvent.lr_score * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                  <p className="text-[10px] text-slate-400 font-mono uppercase">Isolation Forest</p>
                  <p className="text-base font-bold text-cyan-400 mt-0.5">
                    {(selectedEvent.if_score * 100).toFixed(1)}%
                  </p>
                </div>
              </div>

              <div className="border border-cyan-900/40 bg-cyan-950/20 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200 flex items-center space-x-2">
                    <Cpu className="w-4 h-4 text-cyan-400" />
                    <span>Explainable AI (SHAP Feature Attribution)</span>
                  </span>
                  <button
                    onClick={() => {
                      setSelectedEvent(null);
                      navigate(`/explainable-ai?eventId=${selectedEvent.id}`);
                    }}
                    className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 flex items-center space-x-1"
                  >
                    <span>Full SHAP Chart</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>

                {loadingShap ? (
                  <p className="text-slate-400 italic">Calculating SHAP contributions...</p>
                ) : explanation?.available ? (
                  <div className="space-y-3">
                    <p className="text-slate-300 italic bg-slate-900/80 p-2.5 rounded border border-slate-800 text-[11px] leading-relaxed">
                      "{explanation.analyst_narrative}"
                    </p>

                    <div>
                      <p className="font-semibold text-rose-300 text-[11px] mb-1.5">
                        Top Positive Threat Drivers:
                      </p>
                      <div className="space-y-1">
                        {explanation.top_positive?.map((p, idx) => (
                          <div
                            key={idx}
                            className="flex justify-between items-center bg-slate-900/90 px-2.5 py-1.5 rounded font-mono text-[11px]"
                          >
                            <span className="text-slate-300">{p.feature}</span>
                            <span className="text-rose-400 font-bold">+{p.shap_value.toFixed(4)}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="font-semibold text-emerald-300 text-[11px] mb-1.5">
                        Mitigating Baseline Factors:
                      </p>
                      <div className="space-y-1">
                        {explanation.top_negative?.map((n, idx) => (
                          <div
                            key={idx}
                            className="flex justify-between items-center bg-slate-900/90 px-2.5 py-1.5 rounded font-mono text-[11px]"
                          >
                            <span className="text-slate-300">{n.feature}</span>
                            <span className="text-emerald-400 font-bold">{n.shap_value.toFixed(4)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-500 italic">
                    {explanation?.reason || 'SHAP analysis unavailable for this event record.'}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
