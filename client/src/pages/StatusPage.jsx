import React, { useState, useEffect, useCallback } from 'react';
import { checkBackendHealth, checkDatabaseHealth, API_BASE_URL } from '../services/api';
import StatusCard from '../components/StatusCard';
import { Trash2, ShieldCheck, Activity, Server, Terminal, BookOpen, Layers } from 'lucide-react';

export default function StatusPage() {
  const [backendStatus, setBackendStatus] = useState({
    loading: true,
    status: 'checking',
    latency: undefined,
    data: null,
    error: null
  });

  const [dbStatus, setDbStatus] = useState({
    loading: true,
    status: 'checking',
    latency: undefined,
    data: null,
    error: null
  });

  const runHealthChecks = useCallback(async () => {
    // Check Backend API Health
    setBackendStatus((prev) => ({ ...prev, loading: true }));
    const backendRes = await checkBackendHealth();
    setBackendStatus({
      loading: false,
      status: backendRes.ok ? 'healthy' : 'error',
      latency: backendRes.latency,
      data: backendRes.data,
      error: backendRes.error
    });

    // Check Database Health via Backend
    setDbStatus((prev) => ({ ...prev, loading: true }));
    const dbRes = await checkDatabaseHealth();
    const isUnconfigured = dbRes.status === 503 && dbRes.data?.status === 'unconfigured';

    setDbStatus({
      loading: false,
      status: dbRes.ok ? 'healthy' : isUnconfigured ? 'unconfigured' : 'error',
      latency: dbRes.latency,
      data: dbRes.data,
      error: dbRes.error
    });
  }, []);

  useEffect(() => {
    runHealthChecks();
  }, [runHealthChecks]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400">
            <Trash2 className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              SmartWaste
              <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider bg-slate-800 text-slate-300 border border-slate-700">
                Week 1 Foundation
              </span>
            </h1>
            <p className="text-sm text-slate-400">
              Intelligent Waste Management System &bull; Core Infrastructure &amp; Health Hub
            </p>
          </div>
        </div>

        <button
          onClick={runHealthChecks}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-950 transition-all cursor-pointer"
        >
          <Activity className="w-4 h-4" />
          Run System Diagnostics
        </button>
      </header>

      {/* Main Status Cards Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-200 flex items-center gap-2">
            <Server className="w-5 h-5 text-emerald-400" />
            Core Service Health
          </h2>
          <span className="text-xs text-slate-400 font-mono">
            API Target: {API_BASE_URL}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Backend API Card */}
          <StatusCard
            title="Express API Service"
            subtitle="GET /api/health — Process uptime & operational status"
            status={backendStatus.status}
            latency={backendStatus.latency}
            details={backendStatus.data}
            error={backendStatus.error}
            isLoading={backendStatus.loading}
            onRetry={runHealthChecks}
          />

          {/* Database Health Card */}
          <StatusCard
            title="Supabase PostgreSQL"
            subtitle="GET /api/health/db — Row Level Security & connection check"
            status={dbStatus.status}
            latency={dbStatus.latency}
            details={dbStatus.data}
            error={dbStatus.error}
            isLoading={dbStatus.loading}
            onRetry={runHealthChecks}
          />
        </div>
      </section>

      {/* Foundation Architecture & Roadmap */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
        <div className="bg-slate-800/40 border border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-200 font-semibold text-sm">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Security Baseline
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            RLS enabled on all database tables. Secret credentials remain strictly server-side in git-ignored environment variables.
          </p>
        </div>

        <div className="bg-slate-800/40 border border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-200 font-semibold text-sm">
            <Terminal className="w-4 h-4 text-emerald-400" />
            ESM &amp; REST Architecture
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Full Node.js ES modules, centralized error handling, strict CORS filtering, and automated Vitest health test suites.
          </p>
        </div>

        <div className="bg-slate-800/40 border border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-200 font-semibold text-sm">
            <Layers className="w-4 h-4 text-emerald-400" />
            Frontend Ready
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Tailwind CSS v4 engine loaded with React Router, Leaflet, and Chart.js installed for upcoming route mapping and bin analytics.
          </p>
        </div>
      </section>

      {/* Quick Setup Instructions for Database */}
      <section className="bg-slate-800/50 border border-slate-700/60 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 font-semibold text-white">
          <BookOpen className="w-5 h-5 text-emerald-400" />
          <span>Supabase Quick-Start Checklist</span>
        </div>
        <ol className="list-decimal list-inside text-sm text-slate-300 space-y-2.5">
          <li>
            Create a project in the Supabase Dashboard and copy your <code className="bg-slate-900 px-1.5 py-0.5 rounded text-emerald-300 text-xs font-mono">SUPABASE_URL</code> and <code className="bg-slate-900 px-1.5 py-0.5 rounded text-emerald-300 text-xs font-mono">SUPABASE_ANON_KEY</code>.
          </li>
          <li>
            Create <code className="bg-slate-900 px-1.5 py-0.5 rounded text-amber-300 text-xs font-mono">server/.env</code> based on <code className="bg-slate-900 px-1.5 py-0.5 rounded text-slate-400 text-xs font-mono">server/.env.example</code>.
          </li>
          <li>
            Run the SQL script from <code className="bg-slate-900 px-1.5 py-0.5 rounded text-cyan-300 text-xs font-mono">server/migrations/001_initial_health_check.sql</code> inside the Supabase SQL Editor.
          </li>
          <li>
            Restart the backend or click <strong>Run System Diagnostics</strong> above to confirm live connectivity.
          </li>
        </ol>
      </section>
    </div>
  );
}

