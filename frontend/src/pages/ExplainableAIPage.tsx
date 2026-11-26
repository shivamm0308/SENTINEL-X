import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { SecurityEvent, SHAPExplanation } from '../types';
import { DEMO_EVENTS, DEMO_SHAP_EXPLANATIONS } from '../data/demoData';
import {
  DataSourceBanner,
  LoadingSpinner,
  EmptyState,
} from '../components/StatusStates';
import { Cpu, Info, BarChart2 } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';

export const ExplainableAIPage: React.FC = () => {
  const { isDemoSession } = useAuth();
  const [searchParams] = useSearchParams();

  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [explanation, setExplanation] = useState<SHAPExplanation | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingShap, setLoadingShap] = useState(false);
  const [isDemo, setIsDemo] = useState(false);

  const loadDemoEvents = useCallback(() => {
    const threatEvents = DEMO_EVENTS.filter((e) => e.is_threat);
    setEvents(threatEvents);
    const qId = searchParams.get('eventId');
    const found = threatEvents.find((e) => e.id === qId) || threatEvents[0];
    if (found) setSelectedEventId(found.id);
    setIsDemo(true);
    setLoading(false);
  }, [searchParams]);

  useEffect(() => {
    const fetchThreatEvents = async () => {
      if (isDemoSession) {
        loadDemoEvents();
        return;
      }

      try {
        const res = await api.get('/events', { params: { is_threat: true, limit: 25 } });
        const list: SecurityEvent[] = Array.isArray(res.data) ? res.data : [];
        setEvents(list);
        const qId = searchParams.get('eventId');
        if (qId) {
          setSelectedEventId(qId);
        } else if (list.length > 0) {
          setSelectedEventId(list[0].id);
        }
        setIsDemo(false);
      } catch (err) {
        console.error('Failed to fetch events, using demo data', err);
        loadDemoEvents();
      } finally {
        setLoading(false);
      }
    };
    fetchThreatEvents();
  }, [isDemoSession, searchParams, loadDemoEvents]);

  useEffect(() => {
    if (!selectedEventId) return;

    const fetchExplanation = async () => {
      setLoadingShap(true);
      if (isDemo) {
        setExplanation(DEMO_SHAP_EXPLANATIONS[selectedEventId] || DEMO_SHAP_EXPLANATIONS.default);
        setLoadingShap(false);
        return;
      }

      try {
        const res = await api.get(`/events/${selectedEventId}/explanation`);
        setExplanation(res.data);
      } catch (err) {
        console.error('Failed to load SHAP explanation', err);
        setExplanation(DEMO_SHAP_EXPLANATIONS[selectedEventId] || DEMO_SHAP_EXPLANATIONS.default);
      } finally {
        setLoadingShap(false);
      }
    };
    fetchExplanation();
  }, [selectedEventId, isDemo]);

  const chartData = explanation?.feature_contributions
    ? Object.entries(explanation.feature_contributions)
        .map(([feature, val]) => ({
          feature,
          contribution: val,
        }))
        .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))
        .slice(0, 10)
    : [];

  if (loading) {
    return <LoadingSpinner label="Loading Explainable AI (SHAP) module..." />;
  }

  return (
    <div className="space-y-6">
      <DataSourceBanner
        isDemo={isDemo}
        message="Displaying DEMO DATA SHAP feature attributions. Connect the backend API to inspect live TreeExplainer values."
      />

      {/* Header */}
      <div className="p-4 bg-slate-900/60 border border-slate-800 rounded-xl">
        <h2 className="text-base font-bold text-slate-100 flex items-center space-x-2">
          <Cpu className="w-5 h-5 text-cyan-400" />
          <span>Explainable AI (SHAP Feature Attribution Engine)</span>
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Shapley Additive Explanations for tree-based threat models, highlighting exact telemetry features pushing or dampening risk scores.
        </p>
      </div>

      {/* Target Selector */}
      <div className="bg-[#0a101f] border border-slate-800 p-4 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="w-full sm:w-auto">
          <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
            Select Analyzed Event
          </label>
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="w-full sm:w-96 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-cyan-300 font-bold focus:outline-none"
          >
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.threat_type} ({ev.source_ip} → {ev.destination_ip}) - Risk {ev.risk_score}
              </option>
            ))}
          </select>
        </div>

        {explanation?.base_value !== undefined && (
          <div className="flex items-center space-x-4 text-xs font-mono">
            <div className="bg-slate-900 border border-slate-800 px-3 py-2 rounded-lg">
              <span className="text-slate-400">Model Expected Value (E[X]):</span>{' '}
              <span className="text-cyan-400 font-bold">{explanation.base_value.toFixed(4)}</span>
            </div>
          </div>
        )}
      </div>

      {events.length === 0 ? (
        <div className="bg-[#0a101f] border border-slate-800 rounded-xl">
          <EmptyState
            title="No threat events available"
            subtitle="Ingest or classify threat events to inspect SHAP feature attributions."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Waterfall/Bar Chart */}
          <div className="lg:col-span-2 bg-[#0a101f] border border-slate-800 rounded-xl p-5 sentinel-card-glow">
            <h3 className="text-sm font-semibold text-slate-100 mb-3 flex items-center space-x-2">
              <BarChart2 className="w-4 h-4 text-cyan-400" />
              <span>Top 10 Feature Contributions (SHAP Values)</span>
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Positive values (red) increase threat likelihood; negative values (emerald) support normal baseline.
            </p>

            {loadingShap ? (
              <LoadingSpinner label="Computing Shapley values..." />
            ) : !explanation?.available ? (
              <EmptyState
                title="SHAP explanation unavailable"
                subtitle={explanation?.reason || 'SHAP analysis was not generated for this event record.'}
              />
            ) : (
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                    <XAxis type="number" stroke="#64748b" fontSize={11} />
                    <YAxis type="category" dataKey="feature" stroke="#64748b" fontSize={11} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="contribution" fill="#0284c7" radius={[0, 4, 4, 0]}>
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.contribution >= 0 ? '#f43f5e' : '#10b981'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Narrative & Human Explanations */}
          <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-5 space-y-4 sentinel-card-glow">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
              <Info className="w-4 h-4 text-cyan-400" />
              <span>Analyst-Friendly Explanation</span>
            </h3>

            {explanation?.available ? (
              <>
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl">
                  <p className="text-xs text-slate-300 leading-relaxed font-sans">
                    {explanation.analyst_narrative}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-rose-400 mb-2">Primary Threat Drivers:</p>
                  <div className="space-y-1.5">
                    {explanation.top_positive?.map((p, idx) => (
                      <div
                        key={idx}
                        className="p-2 rounded bg-slate-900/90 border border-slate-800 flex justify-between text-xs"
                      >
                        <span className="font-mono text-slate-300">{p.feature}</span>
                        <span className="font-mono font-bold text-rose-400">+{p.shap_value.toFixed(4)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-emerald-400 mb-2">Mitigating Baseline Factors:</p>
                  <div className="space-y-1.5">
                    {explanation.top_negative?.map((n, idx) => (
                      <div
                        key={idx}
                        className="p-2 rounded bg-slate-900/90 border border-slate-800 flex justify-between text-xs"
                      >
                        <span className="font-mono text-slate-300">{n.feature}</span>
                        <span className="font-mono font-bold text-emerald-400">{n.shap_value.toFixed(4)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-500 italic">Select an analyzed threat event to view narrative drivers.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
