import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ErrorBanner, SeverityBadge } from '../components/StatusStates';
import {
  ShieldAlert,
  Cpu,
  Upload,
  Play,
  FileText,
  Activity,
  Sparkles,
  ExternalLink,
} from 'lucide-react';

export const ThreatDetectionPage: React.FC = () => {
  const { isDemoSession } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'single' | 'batch'>('single');
  const [sourceIp, setSourceIp] = useState('192.168.1.185');
  const [destIp, setDestIp] = useState('10.0.0.45');
  const [protocol, setProtocol] = useState('TCP');
  const [attackTypeHint, setAttackTypeHint] = useState('Exploits');

  const [telemetry, setTelemetry] = useState({
    dur: 3.2,
    spkts: 140,
    dpkts: 12,
    sbytes: 38000,
    dbytes: 900,
    rate: 650.0,
    sttl: 62,
    dttl: 60,
    sload: 220000.0,
    dload: 3500.0,
    sloss: 6,
    dloss: 2,
    sinpkt: 1.5,
    dinpkt: 1.2,
    sjit: 45.0,
    djit: 28.0,
    swin: 255,
    dwin: 0,
    tcprtt: 0.28,
    synack: 0.14,
    ackdat: 0.12,
    ct_state_ttl: 2,
    ct_srv_src: 18,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any | null>(null);

  // Batch upload state
  const [batchFile, setBatchFile] = useState<File | null>(null);
  const [batchPreview, setBatchPreview] = useState<string | null>(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchResult, setBatchResult] = useState<any | null>(null);

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (isDemoSession) {
      setError('Live ML inference requires an active backend API connection. Switch out of Demo Mode or start the FastAPI server.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        source_ip: sourceIp,
        destination_ip: destIp,
        source_port: 49152,
        destination_port: 443,
        protocol,
        event_type: 'network_traffic',
        telemetry: {
          ...telemetry,
          attack_cat: attackTypeHint,
        },
      };

      const res = await api.post('/events/ingest', payload);
      setResult(res.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Threat inference failed. Verify backend API connectivity.');
    } finally {
      setLoading(false);
    }
  };

  const handleBatchFileChange = (file: File | null) => {
    setBatchFile(file);
    setBatchPreview(null);
    setBatchResult(null);
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBatchPreview(reader.result.split('\n').slice(0, 6).join('\n'));
      }
    };
    reader.readAsText(file.slice(0, 8192));
  };

  const handleBatchUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchFile) return;
    setError(null);
    setBatchResult(null);

    if (isDemoSession) {
      setError('Batch telemetry ingestion requires an active backend API connection.');
      return;
    }

    setBatchLoading(true);
    try {
      const text = await batchFile.text();
      let records: Array<Record<string, any>> = [];

      if (batchFile.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text);
        records = Array.isArray(parsed) ? parsed : [parsed];
      } else {
        const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
        if (lines.length < 2) {
          throw new Error('CSV file must include a header row and at least one data row.');
        }
        const headers = lines[0].split(',').map((h) => h.trim());
        records = lines.slice(1).map((line) => {
          const vals = line.split(',').map((v) => v.trim());
          const obj: Record<string, any> = {};
          headers.forEach((h, i) => {
            const num = Number(vals[i]);
            obj[h] = vals[i] !== '' && !Number.isNaN(num) ? num : vals[i];
          });
          return obj;
        });
      }

      const slice = records.slice(0, 25);
      let ingested = 0;
      let threats = 0;

      for (const row of slice) {
        const payload = {
          source_ip: String(row.source_ip || '192.168.1.100'),
          destination_ip: String(row.destination_ip || '10.0.0.10'),
          source_port: Number(row.source_port || 49152),
          destination_port: Number(row.destination_port || 443),
          protocol: String(row.protocol || 'TCP'),
          event_type: String(row.event_type || 'network_traffic'),
          telemetry: row.telemetry && typeof row.telemetry === 'object' ? row.telemetry : row,
        };
        const res = await api.post('/events/ingest', payload);
        ingested += 1;
        if (res.data?.is_threat) threats += 1;
      }

      setBatchResult({
        processed: ingested,
        threats_detected: threats,
        total_in_file: records.length,
        note: records.length > 25 ? 'Processed first 25 records for interactive demo.' : 'All records processed.',
      });
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Batch ingestion failed. Ensure file is valid CSV or JSON.');
    } finally {
      setBatchLoading(false);
    }
  };

  const handleSimulateNormal = () => {
    setAttackTypeHint('Normal');
    setTelemetry({
      dur: 0.15,
      spkts: 8,
      dpkts: 10,
      sbytes: 1200,
      dbytes: 4500,
      rate: 18.0,
      sttl: 64,
      dttl: 64,
      sload: 8500.0,
      dload: 32000.0,
      sloss: 0,
      dloss: 0,
      sinpkt: 14.0,
      dinpkt: 12.0,
      sjit: 1.5,
      djit: 1.2,
      swin: 255,
      dwin: 255,
      tcprtt: 0.015,
      synack: 0.008,
      ackdat: 0.007,
      ct_state_ttl: 1,
      ct_srv_src: 2,
    });
  };

  const handleSimulateExploit = () => {
    setAttackTypeHint('Exploits');
    setTelemetry({
      dur: 4.8,
      spkts: 220,
      dpkts: 14,
      sbytes: 65000,
      dbytes: 600,
      rate: 980.0,
      sttl: 31,
      dttl: 29,
      sload: 480000.0,
      dload: 2100.0,
      sloss: 9,
      dloss: 3,
      sinpkt: 1.1,
      dinpkt: 0.8,
      sjit: 68.0,
      djit: 42.0,
      swin: 255,
      dwin: 0,
      tcprtt: 0.38,
      synack: 0.19,
      ackdat: 0.16,
      ct_state_ttl: 2,
      ct_srv_src: 28,
    });
  };

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-slate-900/60 border border-slate-800 rounded-xl gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center space-x-2">
            <Cpu className="w-5 h-5 text-cyan-400" />
            <span>AI/ML Threat Detection Engine</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time inference using Hybrid Defense Ensemble: Random Forest (50%) + Logistic Regression (25%) + Isolation Forest (25%).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('single')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              activeTab === 'single'
                ? 'bg-cyan-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Single Vector
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('batch')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              activeTab === 'batch'
                ? 'bg-cyan-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Batch CSV / JSON
          </button>
        </div>
      </div>

      {activeTab === 'single' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Cols: Form */}
          <div className="lg:col-span-2 bg-[#0a101f] border border-slate-800/80 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                <span>Network Telemetry Vector Parameters</span>
              </h3>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={handleSimulateNormal}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 font-medium transition"
                >
                  Normal Preset
                </button>
                <button
                  type="button"
                  onClick={handleSimulateExploit}
                  className="px-2.5 py-1 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-[11px] text-rose-300 border border-rose-800/60 font-medium transition"
                >
                  Exploit Preset
                </button>
              </div>
            </div>

            <form onSubmit={handlePredict} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">Source IP</label>
                  <input
                    type="text"
                    value={sourceIp}
                    onChange={(e) => setSourceIp(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">Destination IP</label>
                  <input
                    type="text"
                    value={destIp}
                    onChange={(e) => setDestIp(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">Protocol</label>
                  <select
                    value={protocol}
                    onChange={(e) => setProtocol(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-200"
                  >
                    <option value="TCP">TCP</option>
                    <option value="UDP">UDP</option>
                    <option value="ICMP">ICMP</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-800 pt-3">
                <p className="text-xs font-medium text-slate-300 mb-2">
                  Canonical Flow Telemetry Features (UNSW-NB15 Standard)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block text-[10px] text-slate-400 font-mono mb-0.5">dur (sec)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={telemetry.dur}
                      onChange={(e) => setTelemetry({ ...telemetry, dur: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-mono mb-0.5">sbytes (bytes)</label>
                    <input
                      type="number"
                      value={telemetry.sbytes}
                      onChange={(e) => setTelemetry({ ...telemetry, sbytes: parseInt(e.target.value, 10) || 0 })}
                      className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-mono mb-0.5">spkts (packets)</label>
                    <input
                      type="number"
                      value={telemetry.spkts}
                      onChange={(e) => setTelemetry({ ...telemetry, spkts: parseInt(e.target.value, 10) || 0 })}
                      className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-mono mb-0.5">rate (pkts/sec)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={telemetry.rate}
                      onChange={(e) => setTelemetry({ ...telemetry, rate: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-mono mb-0.5">sttl (source TTL)</label>
                    <input
                      type="number"
                      value={telemetry.sttl}
                      onChange={(e) => setTelemetry({ ...telemetry, sttl: parseInt(e.target.value, 10) || 0 })}
                      className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-mono mb-0.5">dttl (dest TTL)</label>
                    <input
                      type="number"
                      value={telemetry.dttl}
                      onChange={(e) => setTelemetry({ ...telemetry, dttl: parseInt(e.target.value, 10) || 0 })}
                      className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-mono mb-0.5">sload (bits/sec)</label>
                    <input
                      type="number"
                      value={telemetry.sload}
                      onChange={(e) => setTelemetry({ ...telemetry, sload: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-mono mb-0.5">tcprtt (RTT sec)</label>
                    <input
                      type="number"
                      step="0.001"
                      value={telemetry.tcprtt}
                      onChange={(e) => setTelemetry({ ...telemetry, tcprtt: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200 font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-medium text-xs flex items-center justify-center space-x-2 transition shadow-lg shadow-cyan-500/20 disabled:opacity-50"
                >
                  <Play className="w-4 h-4" />
                  <span>
                    {loading
                      ? 'Evaluating Vector Across Ensemble...'
                      : 'Execute Threat Classification & SHAP Analysis'}
                  </span>
                </button>
              </div>
            </form>
          </div>

          {/* Right 1 Col: Live Result Card */}
          <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-100 mb-3 flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span>Real-Time Inference Result</span>
              </h3>

              {result ? (
                <div className="space-y-4">
                  <div
                    className={`p-4 rounded-xl border ${
                      result.is_threat
                        ? 'bg-rose-950/40 border-rose-600/40 text-rose-200'
                        : 'bg-emerald-950/40 border-emerald-600/40 text-emerald-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono uppercase font-bold tracking-wider">
                        {result.is_threat ? 'SECURITY THREAT DETECTED' : 'NORMAL BENCHMARK TELEMETRY'}
                      </span>
                      <SeverityBadge severity={result.severity} />
                    </div>
                    <div className="mt-2 flex items-baseline space-x-2">
                      <span className="text-3xl font-black">{result.risk_score}</span>
                      <span className="text-xs text-slate-400 font-mono">/ 100 Risk Index</span>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between p-2 rounded bg-slate-900/80 border border-slate-800">
                      <span className="text-slate-400 font-medium">Random Forest Classifier:</span>
                      <span className="font-mono text-cyan-400">
                        {(result.rf_score * 100).toFixed(1)}% Threat Prob
                      </span>
                    </div>
                    <div className="flex justify-between p-2 rounded bg-slate-900/80 border border-slate-800">
                      <span className="text-slate-400 font-medium">Logistic Regression:</span>
                      <span className="font-mono text-cyan-400">
                        {(result.lr_score * 100).toFixed(1)}% Threat Prob
                      </span>
                    </div>
                    <div className="flex justify-between p-2 rounded bg-slate-900/80 border border-slate-800">
                      <span className="text-slate-400 font-medium">Isolation Forest (Anomaly):</span>
                      <span className="font-mono text-cyan-400">
                        {(result.if_score * 100).toFixed(1)}% Anomaly Risk
                      </span>
                    </div>
                  </div>

                  {result.id && (
                    <button
                      type="button"
                      onClick={() => navigate(`/explainable-ai?eventId=${result.id}`)}
                      className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 text-xs font-mono flex items-center justify-center space-x-1.5 transition"
                    >
                      <span>Inspect SHAP Explanation</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ) : (
                <div className="text-center py-12 text-slate-500 text-xs">
                  <ShieldAlert className="w-12 h-12 mx-auto text-slate-700 mb-2 stroke-1" />
                  <p>Run threat evaluation above to inspect hybrid model decisions & SHAP values.</p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-800 text-[11px] text-slate-500 font-mono">
              Auto-correlated into active incidents if severity exceeds threshold.
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#0a101f] border border-slate-800/80 rounded-xl p-6 max-w-3xl space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
              <FileText className="w-4 h-4 text-cyan-400" />
              <span>Batch Security Telemetry Ingestion (CSV / JSON)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Upload UNSW-NB15 or canonical Netflow telemetry batches for bulk classification and incident correlation.
            </p>
          </div>

          <form onSubmit={handleBatchUpload} className="space-y-4">
            <input
              type="file"
              accept=".csv,.json"
              onChange={(e) => handleBatchFileChange(e.target.files ? e.target.files[0] : null)}
              className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-cyan-950 file:text-cyan-400 hover:file:bg-cyan-900 border border-slate-700 rounded-lg p-2 bg-slate-900"
            />

            {batchPreview && (
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <p className="text-[11px] font-mono text-slate-400 mb-1.5">File Header Preview:</p>
                <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto whitespace-pre-wrap">
                  {batchPreview}
                </pre>
              </div>
            )}

            <button
              type="submit"
              disabled={!batchFile || batchLoading}
              className="px-4 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium flex items-center space-x-2 disabled:opacity-50 transition"
            >
              <Upload className="w-4 h-4" />
              <span>{batchLoading ? 'Ingesting Batch...' : 'Ingest & Classify Batch'}</span>
            </button>
          </form>

          {batchResult && (
            <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-700/40 text-xs text-emerald-200 space-y-2">
              <p className="font-bold font-mono text-sm">Batch Ingestion Complete</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-2 rounded bg-slate-900/80 border border-slate-800 text-center">
                  <p className="text-[10px] text-slate-400 uppercase font-mono">Processed</p>
                  <p className="text-lg font-black text-emerald-400">{batchResult.processed}</p>
                </div>
                <div className="p-2 rounded bg-slate-900/80 border border-slate-800 text-center">
                  <p className="text-[10px] text-slate-400 uppercase font-mono">Threats</p>
                  <p className="text-lg font-black text-rose-400">{batchResult.threats_detected}</p>
                </div>
                <div className="p-2 rounded bg-slate-900/80 border border-slate-800 text-center">
                  <p className="text-[10px] text-slate-400 uppercase font-mono">Total in File</p>
                  <p className="text-lg font-black text-cyan-400">{batchResult.total_in_file}</p>
                </div>
                <div className="p-2 rounded bg-slate-900/80 border border-slate-800 text-center">
                  <p className="text-[10px] text-slate-400 uppercase font-mono">Status</p>
                  <p className="text-xs font-mono text-emerald-300 mt-1">{batchResult.note}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
