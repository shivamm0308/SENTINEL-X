import React, { useEffect, useState } from 'react';
import api from '../services/api';
import type { EvidenceObject } from '../types';
import {
  FolderLock,
  Upload,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  FileCode,
  ShieldCheck,
  FileCheck
} from 'lucide-react';

export const EvidenceVaultPage: React.FC = () => {
  const [evidenceList, setEvidenceList] = useState<EvidenceObject[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [custodyNotes, setCustodyNotes] = useState('');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<{ id: string; msg: string; match: boolean } | null>(null);

  const fetchEvidence = async () => {
    try {
      const res = await api.get('/evidence');
      setEvidenceList(res.data);
    } catch (err) {
      console.error("Failed to fetch evidence vault objects", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvidence();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileToUpload) return;
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', fileToUpload);
      if (custodyNotes) formData.append('custody_notes', custodyNotes);

      await api.post('/evidence/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setFileToUpload(null);
      setCustodyNotes('');
      await fetchEvidence();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleVerify = async (evId: string) => {
    setVerifyingId(evId);
    setVerifyNotice(null);

    try {
      const res = await api.post(`/evidence/${evId}/verify`);
      setVerifyNotice({
        id: evId,
        msg: res.data.message,
        match: res.data.status === 'MATCH',
      });
      await fetchEvidence();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Verification error");
    } finally {
      setVerifyingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-4 bg-slate-900/60 border border-slate-800 rounded-xl">
        <h2 className="text-base font-bold text-slate-100 flex items-center space-x-2">
          <FolderLock className="w-5 h-5 text-cyan-400" />
          <span>Digital Forensics Evidence Vault & Integrity Chain</span>
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          SHA-256 cryptographic hashing, chain-of-custody tracking, and real-time anti-tampering verification.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upload Form */}
        <div className="bg-[#0a101f] border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-3 flex items-center space-x-2">
            <Upload className="w-4 h-4 text-cyan-400" />
            <span>Ingest Forensic Evidence Artifact</span>
          </h3>

          <form onSubmit={handleUpload} className="space-y-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Select File (.pcap, .log, .raw, .evtx, .csv, .json)</label>
              <input
                type="file"
                required
                onChange={(e) => setFileToUpload(e.target.files ? e.target.files[0] : null)}
                className="w-full text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-cyan-950 file:text-cyan-400 hover:file:bg-cyan-900 border border-slate-700 rounded-lg p-1.5 bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Chain of Custody Intake Notes</label>
              <textarea
                rows={3}
                value={custodyNotes}
                onChange={(e) => setCustodyNotes(e.target.value)}
                placeholder="Source workstation, capture interface, seizure metadata..."
                className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <button
              type="submit"
              disabled={uploading || !fileToUpload}
              className="w-full py-2 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs flex items-center justify-center space-x-2 transition disabled:opacity-50"
            >
              <FileCheck className="w-4 h-4" />
              <span>{uploading ? 'Calculating SHA-256 & Securing...' : 'Ingest & Compute SHA-256'}</span>
            </button>
          </form>

          <div className="mt-5 p-3 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px] text-slate-400 space-y-1">
            <p className="font-semibold text-slate-300">Evidence Handling Guarantee:</p>
            <p>1. Files are stored out-of-band in dedicated forensic storage volumes.</p>
            <p>2. Initial digest is registered in the cryptographic audit ledger.</p>
          </div>
        </div>

        {/* Evidence Vault Records Table */}
        <div className="lg:col-span-2 bg-[#0a101f] border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-3 flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <span>Vault Registered Artifacts ({evidenceList.length})</span>
          </h3>

          {loading ? (
            <div className="py-12 text-center text-slate-500 text-xs">Loading evidence repository...</div>
          ) : evidenceList.length === 0 ? (
            <div className="py-12 text-center text-slate-500 text-xs">No forensic artifacts in vault. Ingest an evidence file above.</div>
          ) : (
            <div className="space-y-3">
              {evidenceList.map((item) => (
                <div key={item.id} className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-200 text-xs flex items-center space-x-2">
                      <FileCode className="w-4 h-4 text-cyan-400" />
                      <span>{item.filename}</span>
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      item.integrity_status === 'VERIFIED'
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        : 'bg-rose-950 text-rose-400 border border-rose-800'
                    }`}>
                      {item.integrity_status}
                    </span>
                  </div>

                  <div className="text-[11px] font-mono text-slate-400 break-all space-y-0.5">
                    <p><span className="text-slate-500">SHA-256:</span> {item.original_sha256}</p>
                    <p><span className="text-slate-500">Size:</span> {(item.file_size_bytes / 1024).toFixed(1)} KB | <span className="text-slate-500">Seized by:</span> {item.created_by}</p>
                  </div>

                  {verifyNotice && verifyNotice.id === item.id && (
                    <div className={`p-2 rounded text-xs font-mono ${
                      verifyNotice.match ? 'bg-emerald-950 text-emerald-200 border border-emerald-800' : 'bg-rose-950 text-rose-200 border border-rose-800'
                    }`}>
                      {verifyNotice.msg}
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <button
                      onClick={() => handleVerify(item.id)}
                      disabled={verifyingId === item.id}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-400 hover:text-cyan-300 text-xs font-mono flex items-center space-x-1.5 transition"
                    >
                      <RefreshCw className={`w-3 h-3 ${verifyingId === item.id ? 'animate-spin' : ''}`} />
                      <span>Verify Cryptographic Digest</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

