import React, { useEffect, useState } from 'react';
import api from '../services/api';
import type { SecurityEvent, SHAPExplanation } from '../types';
import {
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  ChevronRight,
  X,
  ExternalLink
} from 'lucide-react';

export const EventExplorerPage: React.FC = () => {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('');
  const [threatOnly, setThreatOnly] = useState<boolean>(false);
  
  // Selected event modal/drawer
  const [selectedEvent, setSelectedEvent] = useState<SecurityEvent | null>(null);
  const [explanation, setExplanation] = useState<SHAPExplanation | null>(null);
  const [loadingShap, setLoadingShap] = useState(false);

  const fetchEvents = async () => {
    try {
      const params: any = { limit: 100 };
      if (severityFilter) params.severity = severityFilter;
      if (threatOnly) params.is_threat = true;
      if (searchTerm) params.search = searchTerm;

      const res = await api.get('/events', { params });
      setEvents(res.data);
    } catch (err) {
      console.error("Failed to load security events", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [severityFilter, threatOnly]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchEvents();
  };

  const handleSelectEvent = async (ev: SecurityEvent) => {
    setSelectedEvent(ev);
    setExplanation(null);
    setLoadingShap(true);

    try {
      const res = await api.get(`/events/${ev.id}/explanation`);
      setExplanation(res.data);
    } catch (err) {
      console.error("Failed to fetch SHAP explanation", err);
    } finally {
      setLoadingShap(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 bg-[#0a101f] border border-slate-800 rounded-xl">
        <form onSubmit={handleSearch} className="flex-1 relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search events by IP address, signature or protocol..."
            className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono"
          />
        </form>

        <div className="flex items-center space-x-3">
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

          <label className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer bg-slate-900 border border-slate-800 px-3 py-2 rounded-lg">
            <input
              type="checkbox"
              checked={threatOnly}
              onChange={(e) => setThreatOnly(e.target.checked)}
              className="rounded bg-slate-800 border-slate-700 text-cyan-500 focus:ring-0"
            />
            <span>Threats Only</span>
          </label>
        </div>
      </div>

      {/* Main Table View */}
      <div className="bg-[#0a101f] border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#080d1a] border-b border-slate-800 text-slate-400 font-mono text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Source Host</th>
                <th className="py-3 px-4">Destination Host</th>
                <th className="py-3 px-4">Classification</th>
                <th className="py-3 px-4">Risk Score</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">SHAP</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    Loading security event stream...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    No matching events found. Adjust search filter criteria.
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr
                    key={ev.id}
                    onClick={() => handleSelectEvent(ev)}
                    className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                      {new Date(ev.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300">
                      {ev.source_ip}:{ev.source_port || 0}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300">
                      {ev.destination_ip}:{ev.destination_port || 0}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center space-x-1.5 px-2 py-0.5 rounded text-[11px] font-medium ${
                        ev.is_threat
                          ? 'bg-rose-950 text-rose-300 border border-rose-800/50'
                          : 'bg-emerald-950 text-emerald-300 border border-emerald-800/50'
                      }`}>
                        <span>{ev.threat_type}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-200">
                      {ev.risk_score}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        ev.severity === 'Critical' ? 'bg-red-900 text-red-100' :
                        ev.severity === 'High' ? 'bg-orange-900 text-orange-100' :
                        ev.severity === 'Medium' ? 'bg-amber-900 text-amber-100' :
                        'bg-blue-900 text-blue-100'
                      }`}>
                        {ev.severity}
                      </span>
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

      {/* Selected Event Detail Modal / Slideout */}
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
                  {selectedEvent.source_ip} &rarr; {selectedEvent.destination_ip} ({selectedEvent.protocol})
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
              {/* Scores Header */}
              <div className="grid grid-cols-4 gap-3">
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                  <p className="text-[10px] text-slate-400 font-mono uppercase">Composite Risk</p>
                  <p className="text-xl font-black text-rose-400 mt-0.5">{selectedEvent.risk_score}</p>
                </div>
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                  <p className="text-[10px] text-slate-400 font-mono uppercase">Random Forest</p>
                  <p className="text-base font-bold text-cyan-400 mt-0.5">{(selectedEvent.rf_score * 100).toFixed(1)}%</p>
                </div>
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                  <p className="text-[10px] text-slate-400 font-mono uppercase">Logistic Reg.</p>
                  <p className="text-base font-bold text-cyan-400 mt-0.5">{(selectedEvent.lr_score * 100).toFixed(1)}%</p>
                </div>
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                  <p className="text-[10px] text-slate-400 font-mono uppercase">Isolation Forest</p>
                  <p className="text-base font-bold text-cyan-400 mt-0.5">{(selectedEvent.if_score * 100).toFixed(1)}%</p>
                </div>
              </div>

              {/* Explainable AI SHAP breakdown */}
              <div className="border border-cyan-900/40 bg-cyan-950/20 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200 flex items-center space-x-2">
                    <Cpu className="w-4 h-4 text-cyan-400" />
                    <span>Explainable AI (SHAP Feature Attribution)</span>
                  </span>
                  <span className="text-[10px] font-mono text-cyan-400">TreeExplainer Kernel</span>
                </div>

                {loadingShap ? (
                  <p className="text-slate-400 italic">Calculating SHAP contributions...</p>
                ) : explanation?.available ? (
                  <div className="space-y-3">
                    <p className="text-slate-300 italic bg-slate-900/80 p-2.5 rounded border border-slate-800 text-[11px] leading-relaxed">
                      "{explanation.analyst_narrative}"
                    </p>

                    <div>
                      <p className="font-semibold text-rose-300 text-[11px] mb-1.5">Top Positive Threat Drivers:</p>
                      <div className="space-y-1">
                        {explanation.top_positive?.map((p, idx) => (
                          <div key={idx} className="flex justify-between items-center bg-slate-900/90 px-2.5 py-1.5 rounded font-mono text-[11px]">
                            <span className="text-slate-300">{p.feature}</span>
                            <span className="text-rose-400 font-bold">+{p.shap_value.toFixed(4)}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="font-semibold text-emerald-300 text-[11px] mb-1.5">Mitigating Baseline Factors:</p>
                      <div className="space-y-1">
                        {explanation.top_negative?.map((n, idx) => (
                          <div key={idx} className="flex justify-between items-center bg-slate-900/90 px-2.5 py-1.5 rounded font-mono text-[11px]">
                            <span className="text-slate-300">{n.feature}</span>
                            <span className="text-emerald-400 font-bold">{n.shap_value.toFixed(4)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-500 italic">{explanation?.reason || 'SHAP analysis unavailable for this event record.'}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

