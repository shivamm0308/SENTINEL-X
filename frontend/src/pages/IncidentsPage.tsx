import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import type { Incident } from '../types';
import {
  AlertTriangle,
  Flame,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ChevronRight,
  Filter,
  RefreshCw
} from 'lucide-react';

export const IncidentsPage: React.FC = () => {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [correlating, setCorrelating] = useState(false);
  const navigate = useNavigate();

  const fetchIncidents = async () => {
    try {
      const params: any = {};
      if (statusFilter) params.status = statusFilter;
      if (severityFilter) params.severity = severityFilter;

      const res = await api.get('/incidents', { params });
      setIncidents(res.data);
    } catch (err) {
      console.error("Failed to fetch incidents", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIncidents();
  }, [statusFilter, severityFilter]);

  const handleTriggerCorrelation = async () => {
    setCorrelating(true);
    try {
      await api.post('/incidents/correlate-now');
      await fetchIncidents();
    } catch (err) {
      console.error("Correlation trigger failed", err);
    } finally {
      setCorrelating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-slate-900/60 border border-slate-800 rounded-xl gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center space-x-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <span>Security Incident Correlation Engine</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Temporal & topological clustering of uncorrelated suspicious telemetry into high-confidence investigations.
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

      {/* Filters */}
      <div className="flex items-center space-x-3 bg-[#0a101f] border border-slate-800 p-3 rounded-xl text-xs">
        <Filter className="w-4 h-4 text-slate-400" />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-slate-300 font-medium"
        >
          <option value="">All Statuses</option>
          <option value="Open">Open</option>
          <option value="In Progress">In Progress</option>
          <option value="Contained">Contained</option>
          <option value="Resolved">Resolved</option>
        </select>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-slate-300 font-medium"
        >
          <option value="">All Severities</option>
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
          <option value="Critical">Critical</option>
        </select>
      </div>

      {/* Incidents Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-2 py-12 text-center text-slate-500 text-xs">
            Loading correlated incident queue...
          </div>
        ) : incidents.length === 0 ? (
          <div className="col-span-2 py-12 text-center text-slate-500 text-xs">
            No incidents matching active filters.
          </div>
        ) : (
          incidents.map((inc) => (
            <div
              key={inc.id}
              onClick={() => navigate(`/investigation?incidentId=${inc.id}`)}
              className="bg-[#0a101f] border border-slate-800/80 hover:border-cyan-500/50 rounded-xl p-5 cursor-pointer transition shadow-lg group relative overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-xs font-bold text-cyan-400 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800/50">
                    {inc.incident_code}
                  </span>
                  <div className="flex items-center space-x-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      inc.severity === 'Critical' ? 'bg-red-900 text-red-100' :
                      inc.severity === 'High' ? 'bg-orange-900 text-orange-100' :
                      inc.severity === 'Medium' ? 'bg-amber-900 text-amber-100' :
                      'bg-blue-900 text-blue-100'
                    }`}>
                      {inc.severity}
                    </span>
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
                  <span>{inc.event_count} Events Correlated</span>
                  <span>Risk: {inc.risk_score}</span>
                </div>
                <div className="flex items-center text-cyan-400 group-hover:translate-x-1 transition">
                  <span className="text-[11px] mr-1">Investigate</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

