import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { Incident, SecurityEvent, AnalystNote } from '../types';
import { DEMO_INCIDENTS, DEMO_EVENTS, DEMO_INCIDENT_NOTES } from '../data/demoData';
import {
  DataSourceBanner,
  ErrorBanner,
  LoadingSpinner,
  EmptyState,
  SeverityBadge,
} from '../components/StatusStates';
import {
  Crosshair,
  Clock,
  Send,
  ListOrdered,
  FileText,
  ExternalLink,
} from 'lucide-react';

export const InvestigationWorkspacePage: React.FC = () => {
  const { isDemoSession } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>('');
  const [incident, setIncident] = useState<Incident | null>(null);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [notes, setNotes] = useState<AnalystNote[]>([]);
  const [newNote, setNewNote] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDemoIncidents = useCallback(() => {
    setIncidents(DEMO_INCIDENTS);
    const queryId = searchParams.get('incidentId');
    const target = DEMO_INCIDENTS.find((i) => i.id === queryId) || DEMO_INCIDENTS[0];
    setSelectedIncidentId(target.id);
    setIsDemo(true);
    setLoading(false);
  }, [searchParams]);

  useEffect(() => {
    const fetchIncidentsList = async () => {
      if (isDemoSession) {
        loadDemoIncidents();
        return;
      }

      try {
        const res = await api.get('/incidents');
        const list: Incident[] = Array.isArray(res.data) ? res.data : [];
        setIncidents(list);
        const queryId = searchParams.get('incidentId');
        if (queryId) {
          setSelectedIncidentId(queryId);
        } else if (list.length > 0) {
          setSelectedIncidentId(list[0].id);
        }
        setIsDemo(false);
      } catch (err) {
        console.error('Failed to fetch incidents list, using demo data', err);
        loadDemoIncidents();
      } finally {
        setLoading(false);
      }
    };
    fetchIncidentsList();
  }, [searchParams, isDemoSession, loadDemoIncidents]);

  useEffect(() => {
    if (!selectedIncidentId) return;

    const fetchDetails = async () => {
      if (isDemo) {
        const found = DEMO_INCIDENTS.find((i) => i.id === selectedIncidentId) || DEMO_INCIDENTS[0];
        setIncident(found);
        setEvents(DEMO_EVENTS.filter((e) => e.is_threat).slice(0, 4));
        setNotes(DEMO_INCIDENT_NOTES[found.id] || []);
        return;
      }

      try {
        const [incRes, evRes, noteRes] = await Promise.all([
          api.get(`/incidents/${selectedIncidentId}`),
          api.get(`/incidents/${selectedIncidentId}/events`),
          api.get(`/incidents/${selectedIncidentId}/notes`),
        ]);
        setIncident(incRes.data);
        setEvents(Array.isArray(evRes.data) ? evRes.data : []);
        setNotes(Array.isArray(noteRes.data) ? noteRes.data : []);
      } catch (err) {
        console.error('Failed to fetch incident details', err);
        setError('Could not load incident details from backend.');
      }
    };
    fetchDetails();
  }, [selectedIncidentId, isDemo]);

  const handleStatusChange = async (newStatus: string) => {
    if (!incident) return;
    setError(null);
    if (isDemo) {
      setError('Incident status updates require a live backend API connection.');
      return;
    }

    setStatusUpdating(true);
    try {
      const res = await api.patch(`/incidents/${incident.id}/status`, { status: newStatus });
      setIncident(res.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update incident status.');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim() || !incident) return;
    setError(null);

    if (isDemo) {
      setError('Recording forensic case notes requires a live backend API connection.');
      return;
    }

    try {
      const res = await api.post(`/incidents/${incident.id}/notes`, { note: newNote });
      setNotes([res.data, ...notes]);
      setNewNote('');
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to record analyst note.');
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading investigation workspace..." />;
  }

  return (
    <div className="space-y-6">
      <DataSourceBanner
        isDemo={isDemo}
        message="Displaying DEMO DATA case file. Connect the backend API to update incident status or record analyst notes."
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Top Selector & Status Control */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-[#0a101f] border border-slate-800 rounded-xl gap-4">
        <div className="flex items-center space-x-3 w-full sm:w-auto min-w-0">
          <Crosshair className="w-5 h-5 text-cyan-400 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <label className="block text-[10px] uppercase font-mono text-slate-400">Target Incident</label>
            <select
              value={selectedIncidentId}
              onChange={(e) => setSelectedIncidentId(e.target.value)}
              className="w-full sm:w-96 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono text-cyan-300 font-bold focus:outline-none"
            >
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.id}>
                  {inc.incident_code} - {inc.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {incident && (
          <div className="flex items-center space-x-3 text-xs">
            <span className="text-slate-400">Incident Lifecycle:</span>
            <select
              value={incident.status}
              disabled={statusUpdating}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 font-bold text-slate-200"
            >
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Contained">Contained</option>
              <option value="Resolved">Resolved</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
        )}
      </div>

      {!incident ? (
        <div className="bg-[#0a101f] border border-slate-800 rounded-xl">
          <EmptyState title="No incident selected" subtitle="Select or correlate an incident to begin investigation." />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Cols */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-cyan-400 bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-800">
                  {incident.incident_code}
                </span>
                <div className="flex items-center space-x-2">
                  <span className="font-mono text-[11px] text-slate-400">
                    Risk: <strong className="text-rose-400">{incident.risk_score}</strong>
                  </span>
                  <SeverityBadge severity={incident.severity} />
                </div>
              </div>
              <h2 className="text-base font-bold text-white">{incident.title}</h2>
              <p className="text-xs text-slate-300 leading-relaxed">{incident.description}</p>
              <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-4 text-[11px] font-mono text-slate-400">
                <span>Source: {incident.source_ip || 'Multiple'}</span>
                <span>Target: {incident.destination_ip || 'Multiple'}</span>
                <span>Updated: {new Date(incident.updated_at).toLocaleString()}</span>
              </div>
            </div>

            {/* Advisory Containment Playbook */}
            <div className="bg-amber-950/20 border border-amber-900/50 rounded-xl p-5">
              <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center space-x-2 mb-3">
                <ListOrdered className="w-4 h-4 text-amber-400" />
                <span>Recommended Advisory Investigation Steps (Non-Automated)</span>
              </h3>
              {incident.recommended_steps && incident.recommended_steps.length > 0 ? (
                <ul className="space-y-2 text-xs text-amber-100/90 font-mono">
                  {incident.recommended_steps.map((step, idx) => (
                    <li key={idx} className="p-2 rounded bg-slate-900/80 border border-slate-800">
                      {step}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400 italic">No playbook steps attached to this incident.</p>
              )}
              <p className="text-[11px] text-amber-400/80 mt-3 italic">
                * Operational compliance rule: Defensive recommendations remain advisory and require human SOC analyst execution.
              </p>
            </div>

            {/* Correlated Event Timeline Table */}
            <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-100 mb-3 flex items-center space-x-2">
                <Clock className="w-4 h-4 text-cyan-400" />
                <span>Correlated Security Events Sequence ({events.length})</span>
              </h3>
              {events.length === 0 ? (
                <EmptyState title="No correlated events" subtitle="Run a correlation sweep to attach telemetry." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#080d1a] border-b border-slate-800 text-slate-400 font-mono text-[10px] uppercase">
                      <tr>
                        <th className="py-2.5 px-3">Time</th>
                        <th className="py-2.5 px-3">Source → Dest</th>
                        <th className="py-2.5 px-3">Classification</th>
                        <th className="py-2.5 px-3">Risk</th>
                        <th className="py-2.5 px-3">Severity</th>
                        <th className="py-2.5 px-3 text-right">SHAP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-sans">
                      {events.map((ev) => (
                        <tr key={ev.id} className="hover:bg-slate-800/30">
                          <td className="py-2.5 px-3 font-mono text-slate-400 text-[11px]">
                            {new Date(ev.timestamp).toLocaleTimeString()}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-300">
                            {ev.source_ip} → {ev.destination_ip}
                          </td>
                          <td className="py-2.5 px-3 text-rose-300 font-medium">{ev.threat_type}</td>
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-200">{ev.risk_score}</td>
                          <td className="py-2.5 px-3">
                            <SeverityBadge severity={ev.severity} />
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => navigate(`/explainable-ai?eventId=${ev.id}`)}
                              className="text-cyan-400 hover:text-cyan-300 inline-flex items-center space-x-1 font-mono text-[10px]"
                            >
                              <span>Inspect</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Right Col: Analyst Case Notes */}
          <div>
            <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-100 mb-3 flex items-center space-x-2">
                  <FileText className="w-4 h-4 text-cyan-400" />
                  <span>Analyst Case Notes ({notes.length})</span>
                </h3>

                <form onSubmit={handleAddNote} className="mb-4 space-y-2">
                  <textarea
                    rows={3}
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="Enter forensic finding or containment action..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="submit"
                    className="w-full py-1.5 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs flex items-center justify-center space-x-2 transition"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Record Note to Case File</span>
                  </button>
                </form>

                {notes.length === 0 ? (
                  <EmptyState title="No case notes yet" subtitle="Document triage findings above." />
                ) : (
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {notes.map((n) => (
                      <div key={n.id} className="p-3 bg-slate-900/90 border border-slate-800 rounded-lg space-y-1">
                        <div className="flex justify-between items-center text-[11px] text-slate-400">
                          <span className="font-semibold text-cyan-400">{n.author_name}</span>
                          <span className="font-mono text-[10px]">{new Date(n.created_at).toLocaleTimeString()}</span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">{n.note}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
