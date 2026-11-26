import React from 'react';
import { AlertCircle, Database, RefreshCw, Inbox } from 'lucide-react';

interface DataSourceBannerProps {
  isDemo: boolean;
  message?: string;
  onRetry?: () => void;
}

export const DataSourceBanner: React.FC<DataSourceBannerProps> = ({
  isDemo,
  message,
  onRetry,
}) => {
  if (!isDemo) return null;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-amber-950/35 border border-amber-500/40 text-amber-200 text-xs">
      <div className="flex items-center space-x-2.5">
        <Database className="w-4 h-4 text-amber-400 flex-shrink-0" />
        <div>
          <span className="font-mono font-bold uppercase tracking-wider text-amber-300 mr-2">
            DEMO DATA
          </span>
          <span className="text-amber-100/90">
            {message ||
              'Backend API unavailable or running in offline preview. Displaying realistic sample telemetry.'}
          </span>
        </div>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="self-start sm:self-auto px-2.5 py-1 rounded-lg bg-amber-900/60 hover:bg-amber-800/80 border border-amber-600/40 text-amber-200 font-mono text-[11px] flex items-center space-x-1.5 transition"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Retry Live API</span>
        </button>
      )}
    </div>
  );
};

export const ErrorBanner: React.FC<{ message: string; onDismiss?: () => void }> = ({
  message,
  onDismiss,
}) => (
  <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs">
    <div className="flex items-center space-x-2.5">
      <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
      <span>{message}</span>
    </div>
    {onDismiss && (
      <button
        onClick={onDismiss}
        className="text-rose-300 hover:text-white font-mono text-[11px] underline"
      >
        Dismiss
      </button>
    )}
  </div>
);

export const LoadingSpinner: React.FC<{ label?: string }> = ({ label = 'Loading console data...' }) => (
  <div className="flex flex-col items-center justify-center py-16 text-slate-400 text-xs space-y-3">
    <div className="animate-spin rounded-full h-8 w-8 border-2 border-slate-700 border-t-cyan-400" />
    <span className="font-mono">{label}</span>
  </div>
);

export const EmptyState: React.FC<{ title: string; subtitle?: string }> = ({ title, subtitle }) => (
  <div className="flex flex-col items-center justify-center py-14 px-4 text-center text-slate-400 text-xs">
    <Inbox className="w-10 h-10 text-slate-700 mb-2 stroke-1" />
    <p className="font-semibold text-slate-300">{title}</p>
    {subtitle && <p className="text-slate-500 mt-1 max-w-md">{subtitle}</p>}
  </div>
);

export const SeverityBadge: React.FC<{ severity: string }> = ({ severity }) => {
  const cls =
    severity === 'Critical'
      ? 'bg-red-900/90 text-red-100 border-red-700/60'
      : severity === 'High'
      ? 'bg-orange-900/90 text-orange-100 border-orange-700/60'
      : severity === 'Medium'
      ? 'bg-amber-900/90 text-amber-100 border-amber-700/60'
      : 'bg-blue-900/90 text-blue-100 border-blue-700/60';

  return (
    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${cls}`}>
      {severity}
    </span>
  );
};
