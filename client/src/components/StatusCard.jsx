import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, RefreshCw } from 'lucide-react';

export default function StatusCard({ title, subtitle, status, latency, details, error, onRetry, isLoading }) {
  const getStatusBadge = () => {
    if (isLoading) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Checking...
        </span>
      );
    }

    if (status === 'healthy') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
          <CheckCircle2 className="w-3.5 h-3.5" /> Healthy
        </span>
      );
    }

    if (status === 'unconfigured') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/30">
          <AlertTriangle className="w-3.5 h-3.5" /> Pending Setup
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30">
        <XCircle className="w-3.5 h-3.5" /> Disconnected
      </span>
    );
  };

  return (
    <div className="bg-slate-800/80 backdrop-blur border border-slate-700/60 rounded-xl p-6 shadow-lg hover:border-slate-600 transition-colors">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-100">{title}</h3>
          <p className="text-sm text-slate-400 mt-0.5">{subtitle}</p>
        </div>
        {getStatusBadge()}
      </div>

      <div className="mt-4 pt-4 border-t border-slate-700/50 space-y-2 text-sm">
        {latency !== undefined && (
          <div className="flex justify-between text-slate-400">
            <span>Latency</span>
            <span className="font-mono text-slate-200">{latency} ms</span>
          </div>
        )}

        {error && (
          <div className="p-3 mt-2 rounded-lg bg-rose-950/40 border border-rose-900/50 text-rose-300 text-xs">
            <span className="font-semibold block mb-0.5">Error Notice:</span>
            {typeof error === 'string' ? error : JSON.stringify(error)}
          </div>
        )}

        {details && (
          <div className="mt-3">
            <span className="text-xs uppercase tracking-wider text-slate-500 font-semibold block mb-1">
              Response Payload
            </span>
            <pre className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 text-slate-300 text-xs font-mono overflow-x-auto max-h-36">
              {JSON.stringify(details, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {onRetry && (
        <div className="mt-4 pt-3 flex justify-end">
          <button
            onClick={onRetry}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-700 hover:bg-slate-600 text-slate-200 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh Check
          </button>
        </div>
      )}
    </div>
  );
}

