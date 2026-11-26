import React, { useEffect, useState, useMemo, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { AuditEvent } from '../types';
import { DEMO_AUDIT_LOGS } from '../data/demoData';
import {
  DataSourceBanner,
  ErrorBanner,
  LoadingSpinner,
  EmptyState,
} from '../components/StatusStates';
import {
  ShieldCheck,
  AlertOctagon,
  CheckCircle2,
  Lock,
  Search,
} from 'lucide-react';

export const AuditLogsPage: React.FC = () => {
  const { isDemoSession } = useAuth();
  const [logs, setLogs] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [verifying, setVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState<any | null>(null);

  const fetchLogs = useCallback(async () => {
    setError(null);
    if (isDemoSession) {
      setLogs(DEMO_AUDIT_LOGS);
      setIsDemo(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await api.get('/audit/logs');
      setLogs(Array.isArray(res.data) ? res.data : []);
      setIsDemo(false);
    } catch (err) {
      console.error('Failed to fetch audit logs, using demo data', err);
      setLogs(DEMO_AUDIT_LOGS);
      setIsDemo(true);
    } finally {
      setLoading(false);
    }
  }, [isDemoSession]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleVerifyChain = async () => {
    setError(null);
    setVerificationResult(null);
    if (isDemo) {
      setError('Cryptographic ledger chain verification requires a live backend API connection.');
      return;
    }

    setVerifying(true);
    try {
      const res = await api.get('/audit/verify-chain');
      setVerificationResult(res.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Audit chain verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((log) =>
      `${log.username} ${log.action} ${log.resource_type} ${log.record_hash}`
        .toLowerCase()
        .includes(q)
    );
  }, [logs, searchTerm]);

  return (
    <div className="space-y-6">
      <DataSourceBanner
        isDemo={isDemo}
        message="Displaying DEMO DATA audit ledger entries. Connect the backend API to verify live hash chains."
        onRetry={isDemoSession ? undefined : fetchLogs}
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-slate-900/60 border border-slate-800 rounded-xl gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center space-x-2">
            <Lock className="w-5 h-5 text-cyan-400" />
            <span>Cryptographic Hash-Chained Audit Ledger</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Tamper-evident sequence logging: each entry cryptographically hashes the previous record's SHA-256 digest.
          </p>
        </div>

        <button
          onClick={handleVerifyChain}
          disabled={verifying}
          className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs flex items-center space-x-2 transition shadow-md shadow-cyan-950 disabled:opacity-50"
        >
          <ShieldCheck className={`w-4 h-4 ${verifying ? 'animate-spin' : ''}`} />
          <span>{verifying ? 'Verifying Hashes...' : 'Verify Ledger Integrity Chain'}</span>
        </button>
      </div>

      {/* Verification Notice */}
      {verificationResult && (
        <div
          className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            verificationResult.is_valid
              ? 'bg-emerald-950/40 border-emerald-600/40 text-emerald-200'
              : 'bg-rose-950/40 border-rose-600/40 text-rose-200'
          }`}
        >
          <div className="flex items-center space-x-3 text-xs">
            {verificationResult.is_valid ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
            ) : (
              <AlertOctagon className="w-5 h-5 text-rose-400 flex-shrink-0" />
            )}
            <div>
              <p className="font-bold">
                {verificationResult.is_valid ? 'LEDGER INTEGRITY VERIFIED' : 'TAMPERING DETECTED'}
              </p>
              <p className="font-mono text-[11px] text-slate-300">{verificationResult.message}</p>
            </div>
          </div>
          <span className="text-xs font-mono bg-slate-900 px-3 py-1 rounded border border-slate-800 self-start sm:self-auto">
            {verificationResult.total_records} Chain Links
          </span>
        </div>
      )}

      {/* Summary Stats Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-3.5 sentinel-card-glow">
          <p className="text-[10px] font-mono uppercase text-slate-400">Total Ledger Entries</p>
          <p className="text-xl font-black text-cyan-400 mt-0.5">{logs.length}</p>
        </div>
        <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-3.5 sentinel-card-glow">
          <p className="text-[10px] font-mono uppercase text-slate-400">Latest Sequence</p>
          <p className="text-xl font-black text-slate-100 mt-0.5">
            {logs.length > 0 ? `#${Math.max(...logs.map((l) => l.sequence_number))}` : '--'}
          </p>
        </div>
        <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-3.5 sentinel-card-glow">
          <p className="text-[10px] font-mono uppercase text-slate-400">Most Recent Action</p>
          <p className="text-sm font-mono font-bold text-emerald-400 mt-1.5 truncate">
            {logs.length > 0 ? logs[0].action : '--'}
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Filter audit trail by operator, action, resource, or SHA-256 hash..."
          className="w-full bg-[#0a101f] border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 font-mono focus:outline-none focus:border-cyan-500"
        />
      </div>

      {/* Audit Log Table */}
      <div className="bg-[#0a101f] border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#080d1a] border-b border-slate-800 text-slate-400 font-mono text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Seq</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Operator</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Resource</th>
                <th className="py-3 px-4">Hash Link (SHA-256)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {loading ? (
                <tr>
                  <td colSpan={6}>
                    <LoadingSpinner label="Loading audit trail..." />
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      title="No audit records found"
                      subtitle="Adjust your search filter or trigger platform actions to generate ledger entries."
                    />
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-mono font-bold text-cyan-400">
                      #{log.sequence_number}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400 text-[11px] whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-slate-300 font-medium">{log.username}</td>
                    <td className="py-3 px-4 font-mono text-cyan-300">{log.action}</td>
                    <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                      {log.resource_type}
                    </td>
                    <td
                      className="py-3 px-4 font-mono text-[10px] text-slate-500 truncate max-w-xs"
                      title={log.record_hash}
                    >
                      {log.record_hash}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
