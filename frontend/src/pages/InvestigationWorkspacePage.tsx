import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import type { Incident, SecurityEvent, AnalystNote } from '../types';
import {
  Crosshair,
  AlertTriangle,
  Clock,
  ShieldAlert,
  Send,
  CheckCircle2,
  ListOrdered,
  FileText,
  UserCheck
} from 'lucide-react';

export const InvestigationWorkspacePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>('');
  const [incident, setIncident] = useState<Incident | null>(null);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [notes, setNotes] = useState<AnalystNote[]>([]);
  const [newNote, setNewNote] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [loading, setLoading] = useState(true);

  // Load incidents list
  useEffect(() => {
    const fetchIncidentsList = async () => {
      try {
        const res = await api.get('/incidents');
        setIncidents(res.data);
        const queryId = searchParams.get('incidentId');
        if (queryId) {
          setSelectedIncidentId(queryId);
        } else if (res.data.length > 0) {
          setSelectedIncidentId(res.data[0].id);
        }
      } catch (err) {
        console.error("Failed to fetch incidents list", err);
      } finally {
        setLoading(false);
      }
    };
    fetchIncidentsList();
  }, [searchParams]);

  // Load selected incident details, correlated events & notes
  useEffect(() => {
    if (!selectedIncidentId) return;

    const fetchDetails = async () => {
      try {
        const [incRes, evRes, noteRes] = await Promise.all([
          api.get(`/incidents/${selectedIncidentId}`),
          api.get(`/incidents/${selectedIncidentId}/events`),
          api.get(`/incidents/${selectedIncidentId}/notes`),
        ]);
        setIncident(incRes.data);
        setEvents(evRes.data);
        setNotes(noteRes.data);
      } catch (err) {
        console.error("Failed to fetch incident details", err);
      }
    };
    fetchDetails();
  }, [selectedIncidentId]);

  const handleStatusChange = async (newStatus: string) => {
    if (!incident) return;
    setStatusUpdating(true);
    try {
      const res = await api.patch(`/incidents/${incident.id}/status`, { status: newStatus });
      setIncident(res.data);
    } catch (err) {
      console.error("Failed to update status", err);
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim() || !incident) return;

    try {
      const res = await api.post(`/incidents/${incident.id}/notes`, { note: newNote });
      setNotes([res.data, ...notes]);
      setNewNote('');
    } catch (err) {
      console.error("Failed to add note", err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Selector & Status Control */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-[#0a101f] border border-slate-800 rounded-xl gap-4">
        <div className="flex items-center space-x-3 w-full sm:w-auto">
          <Crosshair className="w-5 h-5 text-cyan-400 flex-shrink-0" />
          <div className="flex-1">
            <label className="block text-[10px] uppercase font-mono text-slate-400">Target Incident</label>
            <select
              value={selectedIncidentId}
              onChange={(e) => setSelectedIncidentId(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono text-cyan-300 font-bold focus:outline-none"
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

      {incident && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Cols: Incident Details & Timeline */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-xs font-bold text-cyan-400 bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-800">
                  {incident.incident_code}
                </span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  incident.severity === 'Critical' ? 'bg-red-900 text-red-100' :
                  incident.severity === 'High' ? 'bg-orange-900 text-orange-100' :
                  incident.severity === 'Medium' ? 'bg-amber-900 text-amber-100' :
                  'bg-blue-900 text-blue-100'
                }`}>
                  {incident.severity}
                </span>
              </div>
              <h2 className="text-base font-bold text-white mb-2">{incident.title}</h2>
              <p className="text-xs text-slate-300 leading-relaxed">{incident.description}</p>
            </div>

            {/* Advisory Containment Playbook (Strictly Advisory) */}
            <div className="bg-amber-950/20 border border-amber-900/50 rounded-xl p-5">
              <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center space-x-2 mb-3">
                <ListOrdered className="w-4 h-4 text-amber-400" />
                <span>Recommended Advisory Investigation Steps (Non-Automated)</span>
              </h3>
              <ul className="space-y-2 text-xs text-amber-100/90 font-mono">
                {incident.recommended_steps?.map((step, idx) => (
                  <li key={idx} className="p-2 rounded bg-slate-900/80 border border-slate-800">
                    {step}
                  </li>
                ))}
              </ul>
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
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#080d1a] border-b border-slate-800 text-slate-400 font-mono text-[10px] uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Time</th>
                      <th className="py-2.5 px-3">Source &rarr; Dest</th>
                      <th className="py-2.5 px-3">Classification</th>
                      <th className="py-2.5 px-3">Risk</th>
                      <th className="py-2.5 px-3">Severity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-sans">
                    {events.map((ev) => (
                      <tr key={ev.id} className="hover:bg-slate-800/30">
                        <td className="py-2.5 px-3 font-mono text-slate-400 text-[11px]">
                          {new Date(ev.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-300">
                          {ev.source_ip} &rarr; {ev.destination_ip}
                        </td>
                        <td className="py-2.5 px-3 text-rose-300 font-medium">
                          {ev.threat_type}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-200">
                          {ev.risk_score}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            ev.severity === 'Critical' ? 'bg-red-900 text-red-100' :
                            ev.severity === 'High' ? 'bg-orange-900 text-orange-100' :
                            ev.severity === 'Medium' ? 'bg-amber-900 text-amber-100' :
                            'bg-blue-900 text-blue-100'
                          }`}>
                            {ev.severity}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right Col: Analyst Case Notes & Audit */}
          <div className="space-y-6">
            <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-5 flex flex-col h-full justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-100 mb-3 flex items-center space-x-2">
                  <FileText className="w-4 h-4 text-cyan-400" />
                  <span>Analyst Case Notes</span>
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
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

