import React, { useEffect, useState } from 'react';
import api from '../services/api';
import type { AuditEvent } from '../types';
import {
  FileText,
  ShieldCheck,
  RefreshCw,
  AlertOctagon,
  CheckCircle2,
  Lock,
  Hash
} from 'lucide-react';

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState<any | null>(null);

  const fetchLogs = async () => {
    try {
      const res = await api.get('/audit/logs');
      setLogs(res.data);
    } catch (err) {
      console.error("Failed to fetch audit logs", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const handleVerifyChain = async () => {
    setVerifying(true);
    try {
      const res = await api.get('/audit/verify-chain');
      setVerificationResult(res.data);
    } catch (err) {
      console.error("Audit verification error", err);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="space-y-6">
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
        <div className={`p-4 rounded-xl border flex items-center justify-between ${
          verificationResult.is_valid
            ? 'bg-emerald-950/40 border-emerald-600/40 text-emerald-200'
            : 'bg-rose-950/40 border-rose-600/40 text-rose-200'
        }`}>
          <div className="flex items-center space-x-3 text-xs">
            {verificationResult.is_valid ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            ) : (
              <AlertOctagon className="w-5 h-5 text-rose-400" />
            )}
            <div>
              <p className="font-bold">{verificationResult.is_valid ? 'LEDGER INTEGRITY VERIFIED' : 'TAMPERING DETECTED'}</p>
              <p className="font-mono text-[11px] text-slate-300">{verificationResult.message}</p>
            </div>
          </div>
          <span className="text-xs font-mono bg-slate-900 px-3 py-1 rounded border border-slate-800">
            {verificationResult.total_records} Chain Links
          </span>
        </div>
      )}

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
                  <td colSpan={6} className="py-12 text-center text-slate-500">Loading audit trail...</td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-mono font-bold text-cyan-400">
                      #{log.sequence_number}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-slate-300 font-medium">
                      {log.username}
                    </td>
                    <td className="py-3 px-4 font-mono text-cyan-300">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                      {log.resource_type}
                    </td>
                    <td className="py-3 px-4 font-mono text-[10px] text-slate-500 truncate max-w-xs" title={log.record_hash}>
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

