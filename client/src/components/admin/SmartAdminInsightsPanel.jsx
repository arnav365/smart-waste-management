import React, { useState, useEffect, useCallback } from 'react';
import '../charts/ChartSetup';
import { Bar } from 'react-chartjs-2';
import {
  Sparkles,
  RefreshCw,
  Flame,
  Clock,
  Users,
  AlertTriangle,
  Lightbulb,
  Loader2,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Minus,
  Info,
  Calendar
} from 'lucide-react';
import { getSmartAdminInsights } from '../../services/api';
import { useToast } from '../../context/ToastContext';

const SEVERITY_BADGE_MAP = {
  Critical: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  High: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  Medium: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40',
  Low: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
};

const PRIORITY_BADGE_MAP = {
  high: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  medium: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  low: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
};

const CHART_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'top',
      labels: { boxWidth: 10, usePointStyle: true, color: '#94a3b8', font: { size: 11 } }
    },
    tooltip: {
      backgroundColor: '#0f172a',
      titleColor: '#f8fafc',
      bodyColor: '#e2e8f0',
      borderColor: '#334155',
      borderWidth: 1
    }
  },
  scales: {
    x: { grid: { display: false }, ticks: { color: '#94a3b8', font: { size: 10 } } },
    y: { grid: { color: 'rgba(148, 163, 184, 0.08)' }, ticks: { color: '#94a3b8', font: { size: 10 }, precision: 0 }, beginAtZero: true }
  }
};

/**
 * Smart Admin Insights Panel (Week 7.5)
 *
 * Displays database-grounded hotspots, ward trends, collection delays,
 * worker workload distribution, unusual reporting alerts, and Gemini-synthesized
 * advisory recommendations with clear separation from measured metrics.
 */
export default function SmartAdminInsightsPanel() {
  const { addToast } = useToast();
  const [insightsData, setInsightsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [dateWindow, setDateWindow] = useState('ALL'); // 'ALL' | '7D' | '30D'

  const fetchInsights = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const filters = {};
        if (dateWindow !== 'ALL') {
          const days = dateWindow === '7D' ? 7 : 30;
          const start = new Date();
          start.setDate(start.getDate() - days);
          filters.startDate = start.toISOString().split('T')[0];
          filters.endDate = new Date().toISOString().split('T')[0];
        }
        if (isManualRefresh) {
          filters.refresh = true;
        }

        const res = await getSmartAdminInsights(filters);
        if (res.ok && res.data?.success) {
          setInsightsData(res.data);
          if (isManualRefresh) {
            addToast('Smart Admin Insights refreshed from live data.', 'success');
          }
        } else {
          throw new Error(res.data?.message || res.error || 'Failed to load Smart Admin Insights.');
        }
      } catch (err) {
        setError(err.message || 'Unable to fetch Smart Admin Insights.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [dateWindow, addToast]
  );

  useEffect(() => {
    fetchInsights(false);
  }, [fetchInsights]);

  const metrics = insightsData?.measuredMetrics;
  const ai = insightsData?.aiInsights;

  const wardChartData = {
    labels: (metrics?.wardTrends || []).slice(0, 6).map((w) => w.ward),
    datasets: [
      {
        label: 'Resolved',
        data: (metrics?.wardTrends || []).slice(0, 6).map((w) => w.resolvedReports),
        backgroundColor: '#10b981',
        borderRadius: 6
      },
      {
        label: 'Unresolved',
        data: (metrics?.wardTrends || []).slice(0, 6).map((w) => w.unresolvedReports),
        backgroundColor: '#f59e0b',
        borderRadius: 6
      }
    ]
  };

  const workerChartData = {
    labels: (metrics?.workerWorkload?.workers || []).slice(0, 8).map((w) => w.workerLabel),
    datasets: [
      {
        label: 'Completed',
        data: (metrics?.workerWorkload?.workers || []).slice(0, 8).map((w) => w.completedCount),
        backgroundColor: '#14b8a6',
        borderRadius: 6
      },
      {
        label: 'Pending / Active',
        data: (metrics?.workerWorkload?.workers || []).slice(0, 8).map((w) => w.pendingCount),
        backgroundColor: '#6366f1',
        borderRadius: 6
      }
    ]
  };

  const renderTrendIcon = (dir) => {
    if (dir === 'increasing') return <TrendingUp className="w-3.5 h-3.5 text-rose-400" />;
    if (dir === 'decreasing') return <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />;
    return <Minus className="w-3.5 h-3.5 text-slate-400" />;
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xs space-y-6">
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-400" />
            <h3 className="text-lg font-bold text-white">AI Smart Admin Insights</h3>
            {insightsData && (
              <span
                className={`text-3xs font-mono px-2.5 py-0.5 rounded-full border ${
                  insightsData.aiEnhanced
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                }`}
              >
                {insightsData.aiEnhanced ? `Gemini (${insightsData.model || 'Flash'})` : 'Deterministic Fallback'}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Database-grounded hotspot analysis, delay diagnostics, workload balance, and advisory recommendations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'ALL', label: 'All Time' },
            { id: '30D', label: 'Last 30 Days' },
            { id: '7D', label: 'Last 7 Days' }
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setDateWindow(opt.id)}
              className={`px-3 py-1.5 rounded-xl text-2xs font-semibold border transition-colors cursor-pointer ${
                dateWindow === opt.id
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              }`}
            >
              {opt.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => fetchInsights(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-2xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Analyzing...' : 'Refresh Analysis'}</span>
          </button>
        </div>
      </div>

      {/* Last Analysis Timestamp & Insufficient Data Banner */}
      {insightsData && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-3xs text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            Last analyzed: {new Date(insightsData.analyzedAt).toLocaleString()}
          </span>
          <span>
            Source of truth: PostgreSQL measured metrics ({metrics?.kpis?.totalReports ?? 0} reports analyzed)
          </span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12 gap-2.5 text-xs text-slate-400">
          <Loader2 className="w-5 h-5 text-emerald-400 animate-spin" />
          <span>Computing operational metrics and generating AI insights...</span>
        </div>
      ) : error ? (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchInsights(true)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-2xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : insightsData && metrics && ai ? (
        <div className="space-y-6">
          {/* Insufficient Data Notice */}
          {metrics.insufficientData && (
            <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/35 text-xs text-amber-200 flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Insufficient sample volume ({metrics.kpis.totalReports} report{metrics.kpis.totalReports === 1 ? '' : 's'}). Hotspot and anomaly conclusions remain conservative until more records accumulate.
              </span>
            </div>
          )}

          {/* Executive Summary (Clearly labeled AI Interpretation vs Measured KPIs) */}
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-white flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-400" />
                <span>Operational Executive Summary</span>
              </span>
              <span className="text-3xs font-mono px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-400/30">
                {insightsData.aiEnhanced ? 'AI-Synthesized Interpretation' : 'Deterministic Summary'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">{ai.executiveSummary}</p>

            {/* Measured KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-800/80 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                <span className="text-3xs text-slate-400 block">Measured Reports</span>
                <span className="text-base font-extrabold text-white">{metrics.kpis.totalReports}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                <span className="text-3xs text-slate-400 block">Resolution Rate</span>
                <span className="text-base font-extrabold text-emerald-400">{metrics.kpis.resolutionRate}%</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                <span className="text-3xs text-slate-400 block">Avg Resolution Time</span>
                <span className="text-base font-extrabold text-teal-300">
                  {metrics.kpis.avgResolutionHours !== null ? `${metrics.kpis.avgResolutionHours}h` : 'N/A'}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                <span className="text-3xs text-slate-400 block">Overdue (&ge;{metrics.collectionDelays.overdueThresholdHours}h)</span>
                <span className={`text-base font-extrabold ${metrics.collectionDelays.overdueCount > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {metrics.collectionDelays.overdueCount}
                </span>
              </div>
            </div>
          </div>

          {/* Hotspot Cards & Collection Delays */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Waste Accumulation Hotspots */}
            <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Flame className="w-4 h-4 text-rose-400" />
                  <span>Waste Accumulation Hotspots</span>
                </h4>
                <span className="text-3xs text-slate-400">{metrics.hotspots.length} flagged ward(s)</span>
              </div>
              <p className="text-3xs text-slate-400">{ai.hotspotInterpretation}</p>

              {metrics.hotspots.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-slate-400 text-center">
                  No wards currently exceed hotspot severity thresholds.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {metrics.hotspots.slice(0, 4).map((h) => (
                    <div
                      key={h.ward}
                      className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">{h.ward}</span>
                        <span
                          className={`text-3xs font-bold px-2 py-0.5 rounded-full border ${
                            SEVERITY_BADGE_MAP[h.severity] || SEVERITY_BADGE_MAP.Low
                          }`}
                        >
                          {h.severity}
                        </span>
                      </div>
                      <div className="text-3xs text-slate-300 flex flex-wrap gap-x-3 gap-y-1">
                        <span>Total: <strong>{h.reportCount}</strong></span>
                        <span className="text-amber-300">Unresolved: <strong>{h.unresolvedCount}</strong></span>
                        <span>Top Stream: <strong>{h.topCategory}</strong></span>
                      </div>
                      {h.recurringLocations?.length > 0 && (
                        <div className="text-3xs text-slate-400">
                          Recurring: {h.recurringLocations.map((l) => `${l.address} (${l.count})`).join(', ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Collection Delay Indicators */}
            <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span>Collection Delay Diagnostics</span>
                </h4>
                <span className="text-3xs font-mono text-amber-300">
                  {metrics.collectionDelays.overdueCount} Overdue
                </span>
              </div>
              <p className="text-3xs text-slate-400">{ai.delayInterpretation}</p>

              <div className="grid grid-cols-2 gap-2 text-3xs">
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-slate-400 block">Pending Dispatch Overdue</span>
                  <span className="text-sm font-bold text-amber-300">
                    {metrics.collectionDelays.pendingOverdueCount}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-slate-400 block">Assigned Field Overdue</span>
                  <span className="text-sm font-bold text-rose-300">
                    {metrics.collectionDelays.assignedOverdueCount}
                  </span>
                </div>
              </div>

              {metrics.collectionDelays.overdueReports.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-emerald-300 text-center">
                  All active reports are within the {metrics.collectionDelays.overdueThresholdHours}h threshold.
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {metrics.collectionDelays.overdueReports.slice(0, 4).map((rep) => (
                    <div
                      key={rep.id}
                      className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2 text-3xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-amber-300 font-bold mr-1.5">{rep.referenceCode}</span>
                        <span className="text-white font-medium truncate">{rep.title}</span>
                        <span className="block text-slate-400">{rep.ward} · {rep.status}</span>
                      </div>
                      <span className="shrink-0 font-mono font-bold text-rose-300">
                        {rep.ageHours}h
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Ward Comparison & Worker Workload Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white">Ward Volume &amp; Trend Comparison</h4>
                <span className="text-3xs text-slate-400">{metrics.wardTrends.length} ward(s)</span>
              </div>
              <p className="text-3xs text-slate-400">{ai.trendInterpretation}</p>
              <div className="h-56">
                {metrics.wardTrends.length > 0 ? (
                  <Bar data={wardChartData} options={CHART_OPTIONS} />
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    No ward volume records available.
                  </div>
                )}
              </div>
              {metrics.wardTrends.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {metrics.wardTrends.slice(0, 4).map((wt) => (
                    <span
                      key={wt.ward}
                      className="inline-flex items-center gap-1 text-3xs px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300"
                    >
                      {renderTrendIcon(wt.trendDirection)}
                      <span>{wt.ward}:</span>
                      <strong className="text-white">{wt.totalReports}</strong>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-indigo-400" />
                  <span>Worker Workload Distribution</span>
                </h4>
                <span className="text-3xs text-slate-400">
                  {metrics.workerWorkload.hasImbalance ? 'Imbalance Detected' : 'Balanced'}
                </span>
              </div>
              <p className="text-3xs text-slate-400">{ai.workloadInterpretation}</p>
              <div className="h-56">
                {metrics.workerWorkload.workers.length > 0 ? (
                  <Bar data={workerChartData} options={CHART_OPTIONS} />
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    No registered worker workload data available.
                  </div>
                )}
              </div>
              {metrics.workerWorkload.bottlenecks.length > 0 && (
                <div className="text-3xs text-amber-200 bg-amber-950/25 border border-amber-500/30 rounded-lg p-2">
                  {metrics.workerWorkload.bottlenecks.join(' ')}
                </div>
              )}
            </div>
          </div>

          {/* Unusual Activity Alerts & AI Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Unusual Reporting Patterns */}
            <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>Unusual Activity Alerts</span>
                </h4>
                <span className="text-3xs text-slate-400">{metrics.unusualPatterns.length} alert(s)</span>
              </div>
              <p className="text-3xs text-slate-400">{ai.anomalyInterpretation}</p>

              {metrics.unusualPatterns.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-slate-400 text-center">
                  No statistically unusual reporting spikes or category anomalies detected.
                </div>
              ) : (
                <div className="space-y-2">
                  {metrics.unusualPatterns.map((pat, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-slate-900/90 border border-amber-500/30 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-amber-200">{pat.title}</span>
                        <span className="text-3xs font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                          {pat.severity}
                        </span>
                      </div>
                      <p className="text-3xs text-slate-300">{pat.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* AI-Generated Recommendations (Advisory Only) */}
            <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <span>Recommended Actions (Advisory)</span>
                </h4>
                <span className="text-3xs text-slate-400">Backed by live metrics</span>
              </div>

              {ai.recommendations.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-slate-400 text-center">
                  Insufficient data to generate prioritized recommendations.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {ai.recommendations.map((rec, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">{rec.title}</span>
                        <span
                          className={`text-3xs uppercase font-bold px-2 py-0.5 rounded-full border ${
                            PRIORITY_BADGE_MAP[rec.priority] || PRIORITY_BADGE_MAP.medium
                          }`}
                        >
                          {rec.priority}
                        </span>
                      </div>
                      <p className="text-3xs text-slate-300 leading-relaxed">{rec.rationale}</p>
                      {rec.metricEvidence && (
                        <p className="text-3xs font-mono text-emerald-300/90">
                          Evidence: {rec.metricEvidence}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
