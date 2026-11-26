import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { ModelMetrics } from '../types';
import { DEMO_MODEL_METRICS } from '../data/demoData';
import {
  DataSourceBanner,
  ErrorBanner,
  LoadingSpinner,
} from '../components/StatusStates';
import {
  FlaskConical,
  CheckCircle2,
  Sliders,
  RefreshCw,
  BarChart2,
} from 'lucide-react';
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

export const ResearchLabPage: React.FC = () => {
  const { isDemoSession } = useAuth();
  const [metrics, setMetrics] = useState<ModelMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [training, setTraining] = useState(false);

  const [datasetName, setDatasetName] = useState('UNSW-NB15 Benchmark');
  const [nSamples, setNSamples] = useState(1200);
  const [rfWeight, setRfWeight] = useState(0.5);
  const [lrWeight, setLrWeight] = useState(0.25);
  const [ifWeight, setIfWeight] = useState(0.25);

  const fetchMetrics = useCallback(async () => {
    setError(null);
    if (isDemoSession) {
      setMetrics(DEMO_MODEL_METRICS);
      setIsDemo(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await api.get('/research/current-metrics');
      setMetrics(res.data);
      setIsDemo(false);
    } catch (err) {
      console.error('Failed to load model metrics, using demo data', err);
      setMetrics(DEMO_MODEL_METRICS);
      setIsDemo(true);
    } finally {
      setLoading(false);
    }
  }, [isDemoSession]);

  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  const weightSum = rfWeight + lrWeight + ifWeight;

  const handleRetrain = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isDemo) {
      setError('Model retraining requires a live backend API connection.');
      return;
    }

    setTraining(true);
    try {
      const normRf = Number((rfWeight / weightSum).toFixed(4));
      const normLr = Number((lrWeight / weightSum).toFixed(4));
      const normIf = Number((ifWeight / weightSum).toFixed(4));

      const res = await api.post('/research/train', {
        dataset_name: datasetName,
        n_samples: nSamples,
        rf_weight: normRf,
        lr_weight: normLr,
        if_weight: normIf,
      });
      setMetrics(res.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Model training failed.');
    } finally {
      setTraining(false);
    }
  };

  const modelComparisonData = metrics
    ? [
        {
          name: 'Random Forest',
          score: Number(((metrics.individual_models?.random_forest ?? 0.948) * 100).toFixed(1)),
          color: '#06b6d4',
        },
        {
          name: 'Logistic Reg.',
          score: Number(((metrics.individual_models?.logistic_regression ?? 0.892) * 100).toFixed(1)),
          color: '#3b82f6',
        },
        {
          name: 'Isolation Forest',
          score: Number(((metrics.individual_models?.isolation_forest ?? 0.854) * 100).toFixed(1)),
          color: '#8b5cf6',
        },
        {
          name: 'Hybrid Ensemble',
          score: Number((metrics.f1_score * 100).toFixed(1)),
          color: '#10b981',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <DataSourceBanner
        isDemo={isDemo}
        message="Displaying DEMO DATA model evaluation metrics. Connect the backend API to retrain models."
        onRetry={isDemoSession ? undefined : fetchMetrics}
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Header */}
      <div className="p-4 bg-slate-900/60 border border-slate-800 rounded-xl">
        <h2 className="text-base font-bold text-slate-100 flex items-center space-x-2">
          <FlaskConical className="w-5 h-5 text-cyan-400" />
          <span>Research Lab & Model Evaluation Studio</span>
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Stratified train/test validation, class imbalance management, real confusion matrix metrics, and ensemble weight tuning.
        </p>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading model evaluation studio..." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Col: Config & Retrain */}
          <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <span>Ensemble Weights & Hyperparameters</span>
            </h3>

            <form onSubmit={handleRetrain} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Dataset Benchmark</label>
                <select
                  value={datasetName}
                  onChange={(e) => setDatasetName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-slate-200"
                >
                  <option value="UNSW-NB15 Benchmark">UNSW-NB15 (Netflow Telemetry)</option>
                  <option value="CIC-IDS2017 Adapter">CIC-IDS2017 (Extensible Adapter)</option>
                  <option value="ToN-IoT Adapter">ToN-IoT (Extensible Adapter)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Sample Count (n={nSamples})</label>
                <input
                  type="range"
                  min="500"
                  max="3000"
                  step="100"
                  value={nSamples}
                  onChange={(e) => setNSamples(parseInt(e.target.value, 10))}
                  className="w-full accent-cyan-500"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex justify-between items-center">
                  <p className="font-semibold text-slate-300">Hybrid Ensemble Voting Weights:</p>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                      Math.abs(weightSum - 1) < 0.01
                        ? 'bg-emerald-950 text-emerald-400'
                        : 'bg-amber-950 text-amber-300'
                    }`}
                  >
                    Sum: {Math.round(weightSum * 100)}%
                  </span>
                </div>

                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Random Forest:</span>
                    <span className="font-mono text-cyan-400">{Math.round(rfWeight * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="0.8"
                    step="0.05"
                    value={rfWeight}
                    onChange={(e) => setRfWeight(parseFloat(e.target.value))}
                    className="w-full accent-cyan-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Logistic Regression:</span>
                    <span className="font-mono text-cyan-400">{Math.round(lrWeight * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="0.8"
                    step="0.05"
                    value={lrWeight}
                    onChange={(e) => setLrWeight(parseFloat(e.target.value))}
                    className="w-full accent-cyan-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>Isolation Forest (Anomaly):</span>
                    <span className="font-mono text-cyan-400">{Math.round(ifWeight * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="0.8"
                    step="0.05"
                    value={ifWeight}
                    onChange={(e) => setIfWeight(parseFloat(e.target.value))}
                    className="w-full accent-cyan-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={training}
                className="w-full py-2.5 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs flex items-center justify-center space-x-2 transition disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${training ? 'animate-spin' : ''}`} />
                <span>{training ? 'Running Stratified Train & Test...' : 'Train Models & Evaluate Performance'}</span>
              </button>
            </form>
          </div>

          {/* Right 2 Cols: Metrics, Chart & Confusion Matrix */}
          <div className="lg:col-span-2 space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-4 sentinel-card-glow">
                <p className="text-[10px] font-mono uppercase text-slate-400">Precision</p>
                <p className="text-2xl font-black text-cyan-400 mt-1">
                  {metrics ? `${(metrics.precision * 100).toFixed(1)}%` : '--'}
                </p>
              </div>
              <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-4 sentinel-card-glow">
                <p className="text-[10px] font-mono uppercase text-slate-400">Recall</p>
                <p className="text-2xl font-black text-cyan-400 mt-1">
                  {metrics ? `${(metrics.recall * 100).toFixed(1)}%` : '--'}
                </p>
              </div>
              <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-4 sentinel-card-glow">
                <p className="text-[10px] font-mono uppercase text-slate-400">F1-Score</p>
                <p className="text-2xl font-black text-emerald-400 mt-1">
                  {metrics ? `${(metrics.f1_score * 100).toFixed(1)}%` : '--'}
                </p>
              </div>
              <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-4 sentinel-card-glow">
                <p className="text-[10px] font-mono uppercase text-slate-400">ROC-AUC</p>
                <p className="text-2xl font-black text-purple-400 mt-1">
                  {metrics ? metrics.roc_auc.toFixed(3) : '--'}
                </p>
              </div>
            </div>

            {/* Individual Model Benchmark Chart */}
            <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-5 sentinel-card-glow">
              <h3 className="text-sm font-semibold text-slate-100 mb-3 flex items-center space-x-2">
                <BarChart2 className="w-4 h-4 text-cyan-400" />
                <span>Model Comparison (Held-Out F1 / Accuracy %)</span>
              </h3>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={modelComparisonData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
                    <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="score" radius={[4, 4, 0, 0]}>
                      {modelComparisonData.map((entry, idx) => (
                        <Cell key={`cell-${idx}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Confusion Matrix */}
            <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-5 sentinel-card-glow">
              <h3 className="text-sm font-semibold text-slate-100 mb-4 flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-cyan-400" />
                <span>Held-Out Test Confusion Matrix</span>
              </h3>

              {metrics?.confusion_matrix && (
                <div className="max-w-md mx-auto grid grid-cols-2 gap-3 text-center text-xs">
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                    <p className="text-slate-400 text-[10px] font-mono">True Negative (TN)</p>
                    <p className="text-2xl font-black text-emerald-400 mt-1">{metrics.confusion_matrix.tn}</p>
                    <p className="text-[10px] text-slate-500">Correctly normal</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                    <p className="text-slate-400 text-[10px] font-mono">False Positive (FP)</p>
                    <p className="text-2xl font-black text-rose-400 mt-1">{metrics.confusion_matrix.fp}</p>
                    <p className="text-[10px] text-slate-500">False alarms</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                    <p className="text-slate-400 text-[10px] font-mono">False Negative (FN)</p>
                    <p className="text-2xl font-black text-amber-400 mt-1">{metrics.confusion_matrix.fn}</p>
                    <p className="text-[10px] text-slate-500">Missed threats</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                    <p className="text-slate-400 text-[10px] font-mono">True Positive (TP)</p>
                    <p className="text-2xl font-black text-cyan-400 mt-1">{metrics.confusion_matrix.tp}</p>
                    <p className="text-[10px] text-slate-500">Neutralized threats</p>
                  </div>
                </div>
              )}

              <div className="mt-4 pt-4 border-t border-slate-800 text-[11px] font-mono text-slate-400 flex flex-wrap justify-between gap-2">
                <span>False Positive Rate (FPR): {metrics ? (metrics.fpr * 100).toFixed(2) : 0}%</span>
                <span>PR-AUC: {metrics ? metrics.pr_auc.toFixed(3) : '--'}</span>
                <span>Test Set Size: {metrics?.test_size ?? 0} records</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
