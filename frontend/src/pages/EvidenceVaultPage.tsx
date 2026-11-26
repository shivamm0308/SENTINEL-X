import React, { useEffect, useState, useMemo, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { EvidenceObject } from '../types';
import { DEMO_EVIDENCE } from '../data/demoData';
import {
  DataSourceBanner,
  ErrorBanner,
  LoadingSpinner,
  EmptyState,
} from '../components/StatusStates';
import {
  FolderLock,
  Upload,
  RefreshCw,
  FileCode,
  ShieldCheck,
  FileCheck,
  Search,
  Eye,
  X,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export const EvidenceVaultPage: React.FC = () => {
  const { isDemoSession } = useAuth();
  const [evidenceList, setEvidenceList] = useState<EvidenceObject[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [custodyNotes, setCustodyNotes] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<{ id: string; msg: string; match: boolean } | null>(null);
  const [selectedEvidence, setSelectedEvidence] = useState<EvidenceObject | null>(null);

  const fetchEvidence = useCallback(async () => {
    setError(null);
    if (isDemoSession) {
      setEvidenceList(DEMO_EVIDENCE);
      setIsDemo(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await api.get('/evidence');
      setEvidenceList(Array.isArray(res.data) ? res.data : []);
      setIsDemo(false);
    } catch (err) {
      console.error('Failed to fetch evidence vault objects, using demo data', err);
      setEvidenceList(DEMO_EVIDENCE);
      setIsDemo(true);
    } finally {
      setLoading(false);
    }
  }, [isDemoSession]);

  useEffect(() => {
    fetchEvidence();
  }, [fetchEvidence]);

  const handleFileSelection = (file: File | null) => {
    setFileToUpload(file);
    setLocalPreview(null);
    if (!file) return;

    const isTextLike =
      file.type.startsWith('text/') ||
      /\.(log|txt|json|csv|xml|yaml|yml)$/i.test(file.name);

    if (isTextLike && file.size <= 256 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setLocalPreview(reader.result.slice(0, 1500));
        }
      };
      reader.readAsText(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelection(e.dataTransfer.files[0]);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileToUpload) return;
    setError(null);

    if (isDemo) {
      setError('Evidence ingestion requires a live backend API connection to compute and persist SHA-256 custody records.');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', fileToUpload);
      if (custodyNotes) formData.append('custody_notes', custodyNotes);

      await api.post('/evidence/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setFileToUpload(null);
      setLocalPreview(null);
      setCustodyNotes('');
      await fetchEvidence();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Evidence upload failed. Check file type or backend status.');
    } finally {
      setUploading(false);
    }
  };

  const handleVerify = async (evId: string) => {
    setError(null);
    setVerifyNotice(null);

    if (isDemo) {
      setError('Cryptographic re-verification requires a live backend API connection to hash the stored forensic file.');
      return;
    }

    setVerifyingId(evId);
    try {
      const res = await api.post(`/evidence/${evId}/verify`);
      setVerifyNotice({
        id: evId,
        msg: res.data.message,
        match: res.data.status === 'MATCH',
      });
      await fetchEvidence();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Verification request failed.');
    } finally {
      setVerifyingId(null);
    }
  };

  const filteredEvidence = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return evidenceList.filter((item) => {
      if (statusFilter && item.integrity_status !== statusFilter) return false;
      if (q) {
        const hay = `${item.filename} ${item.original_sha256} ${item.custody_notes || ''} ${item.created_by}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [evidenceList, searchTerm, statusFilter]);

  return (
    <div className="space-y-6">
      <DataSourceBanner
        isDemo={isDemo}
        message="Displaying DEMO DATA evidence artifacts. Connect the backend API to upload and cryptographically verify files."
        onRetry={isDemoSession ? undefined : fetchEvidence}
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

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
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-4 text-center transition ${
                dragActive
                  ? 'border-cyan-400 bg-cyan-950/20'
                  : 'border-slate-700 bg-slate-900/50 hover:border-slate-600'
              }`}
            >
              <Upload className="w-6 h-6 text-cyan-400 mx-auto mb-2" />
              <p className="text-xs text-slate-300 font-medium">
                Drag & drop forensic file or select below
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5 font-mono">
                .pcap, .log, .raw, .evtx, .csv, .json
              </p>
              <input
                type="file"
                onChange={(e) => handleFileSelection(e.target.files ? e.target.files[0] : null)}
                className="mt-3 w-full text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-cyan-950 file:text-cyan-400 hover:file:bg-cyan-900"
              />
            </div>

            {fileToUpload && (
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono space-y-1.5">
                <div className="flex justify-between text-slate-200">
                  <span className="truncate font-bold">{fileToUpload.name}</span>
                  <span className="text-cyan-400">{(fileToUpload.size / 1024).toFixed(1)} KB</span>
                </div>
                {localPreview && (
                  <pre className="mt-2 p-2 rounded bg-[#070b14] border border-slate-800 text-[10px] text-slate-400 max-h-28 overflow-auto whitespace-pre-wrap">
                    {localPreview}
                  </pre>
                )}
              </div>
            )}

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

        {/* Evidence Vault Records */}
        <div className="lg:col-span-2 bg-[#0a101f] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              <span>Vault Registered Artifacts ({filteredEvidence.length})</span>
            </h3>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-500" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search filename or SHA-256..."
                  className="bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 font-mono w-44 sm:w-52"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-300"
              >
                <option value="">All Status</option>
                <option value="VERIFIED">VERIFIED</option>
                <option value="COMPROMISED">COMPROMISED</option>
                <option value="FILE_MISSING">FILE_MISSING</option>
              </select>
            </div>
          </div>

          {loading ? (
            <LoadingSpinner label="Loading evidence repository..." />
          ) : filteredEvidence.length === 0 ? (
            <EmptyState
              title="No forensic artifacts matched"
              subtitle="Ingest an evidence file or clear your search/integrity filter."
            />
          ) : (
            <div className="space-y-3">
              {filteredEvidence.map((item) => (
                <div key={item.id} className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2.5 sentinel-card-glow">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-200 text-xs flex items-center space-x-2 min-w-0">
                      <FileCode className="w-4 h-4 text-cyan-400 flex-shrink-0" />
                      <span className="truncate">{item.filename}</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase flex-shrink-0 ${
                        item.integrity_status === 'VERIFIED'
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                          : 'bg-rose-950 text-rose-400 border border-rose-800'
                      }`}
                    >
                      {item.integrity_status}
                    </span>
                  </div>

                  <div className="text-[11px] font-mono text-slate-400 break-all space-y-0.5">
                    <p>
                      <span className="text-slate-500">SHA-256:</span> {item.original_sha256}
                    </p>
                    <p>
                      <span className="text-slate-500">Size:</span> {(item.file_size_bytes / 1024).toFixed(1)} KB |{' '}
                      <span className="text-slate-500">Seized by:</span> {item.created_by}
                    </p>
                  </div>

                  {verifyNotice && verifyNotice.id === item.id && (
                    <div
                      className={`p-2 rounded text-xs font-mono ${
                        verifyNotice.match
                          ? 'bg-emerald-950 text-emerald-200 border border-emerald-800'
                          : 'bg-rose-950 text-rose-200 border border-rose-800'
                      }`}
                    >
                      {verifyNotice.msg}
                    </div>
                  )}

                  <div className="flex flex-wrap justify-end gap-2 pt-1">
                    <button
                      onClick={() => setSelectedEvidence(item)}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono flex items-center space-x-1.5 transition"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Inspect Details</span>
                    </button>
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

      {/* Evidence Detail & Integrity Comparison Modal */}
      {selectedEvidence && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0a101f] border border-slate-800 rounded-xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-[#080d1a]">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white truncate">{selectedEvidence.filename}</h3>
                <p className="text-[11px] font-mono text-slate-400">
                  {selectedEvidence.mime_type} • {(selectedEvidence.file_size_bytes / 1024).toFixed(2)} KB
                </p>
              </div>
              <button
                onClick={() => setSelectedEvidence(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="flex items-center space-x-2">
                {selectedEvidence.integrity_status === 'VERIFIED' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                )}
                <span className="font-mono font-bold text-slate-200">
                  Integrity Status: {selectedEvidence.integrity_status}
                </span>
              </div>

              <div className="space-y-2 font-mono text-[11px]">
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 break-all">
                  <p className="text-slate-500 mb-0.5">Original Intake SHA-256</p>
                  <p className="text-cyan-300">{selectedEvidence.original_sha256}</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 break-all">
                  <p className="text-slate-500 mb-0.5">Last Verified SHA-256</p>
                  <p className="text-emerald-300">{selectedEvidence.last_verified_sha256}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
                  <p className="text-slate-500 font-mono">Seized By</p>
                  <p className="text-slate-200 font-semibold mt-0.5">{selectedEvidence.created_by}</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
                  <p className="text-slate-500 font-mono">Last Verified At</p>
                  <p className="text-slate-200 font-semibold mt-0.5">
                    {new Date(selectedEvidence.last_verified_at).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
                <p className="text-slate-500 font-mono text-[11px] mb-1">Chain of Custody Notes</p>
                <p className="text-slate-300 leading-relaxed">
                  {selectedEvidence.custody_notes || 'No intake custody notes recorded.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
