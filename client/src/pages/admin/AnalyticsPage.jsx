import React, { useState, useEffect, useCallback } from 'react';
import {
  Download,
  Filter,
  RotateCcw,
  RefreshCw,
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Truck,
  Layers,
  MapPin,
  Users,
  TrendingUp,
  Percent,
  Sparkles,
  Info
} from 'lucide-react';
import StatCard from '../../components/common/StatCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import CategoryDistributionChart from '../../components/charts/CategoryDistributionChart';
import StatusDistributionChart from '../../components/charts/StatusDistributionChart';
import ReportTrendsChart from '../../components/charts/ReportTrendsChart';
import WardAnalyticsChart from '../../components/charts/WardAnalyticsChart';
import { getAdminAnalytics } from '../../services/api';
import { useToast } from '../../context/ToastContext';

const WASTE_CATEGORIES = [
  'General Waste',
  'Plastic',
  'Paper',
  'Glass',
  'Metal',
  'Organic Waste',
  'Electronic Waste',
  'Hazardous Waste',
  'Construction Waste',
  'Other'
];

const REPORT_STATUSES = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' }
];

export default function AnalyticsPage() {
  const { addToast } = useToast();

  // Filters State
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedWard, setSelectedWard] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [trendPeriod, setTrendPeriod] = useState('daily');

  // Data & Request State
  const [analyticsData, setAnalyticsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Fetch Analytics Function
  const fetchAnalytics = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const res = await getAdminAnalytics({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        ward: selectedWard !== 'ALL' ? selectedWard : undefined,
        category: selectedCategory !== 'ALL' ? selectedCategory : undefined,
        status: selectedStatus !== 'ALL' ? selectedStatus : undefined,
        period: trendPeriod
      });

      if (res.ok && res.data) {
        setAnalyticsData(res.data);
      } else {
        throw new Error(res.error || 'Failed to load administrative analytics');
      }
    } catch (err) {
      console.error('Analytics load error:', err);
      setError(err.message);
      addToast(err.message || 'Error fetching analytics', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [startDate, endDate, selectedWard, selectedCategory, selectedStatus, trendPeriod, addToast]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  // Quick Date Range Presets
  const applyPreset = (preset) => {
    const today = new Date();
    const endStr = today.toISOString().split('T')[0];

    if (preset === 'ALL') {
      setStartDate('');
      setEndDate('');
      return;
    }

    const start = new Date();
    if (preset === '7D') {
      start.setDate(today.getDate() - 7);
    } else if (preset === '30D') {
      start.setDate(today.getDate() - 30);
    } else if (preset === '90D') {
      start.setDate(today.getDate() - 90);
    }

    setStartDate(start.toISOString().split('T')[0]);
    setEndDate(endStr);
  };

  // Reset all filters
  const handleResetFilters = () => {
    setStartDate('');
    setEndDate('');
    setSelectedWard('ALL');
    setSelectedCategory('ALL');
    setSelectedStatus('ALL');
    setTrendPeriod('daily');
    addToast('Dashboard filters reset to default.', 'info');
  };

  // Export Analytics to CSV (with CSV formula injection neutralization)
  const escapeCsvCell = (value) => {
    const str = String(value ?? '');
    const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${neutralized.replace(/"/g, '""')}"`;
  };

  const handleExportCSV = () => {
    if (!analyticsData) return;
    const { kpis, categoryBreakdown, wardBreakdown, workerPerformance } = analyticsData;

    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'SMARTWASTE MUNICIPAL OPERATIONAL ANALYTICS REPORT\n';
    csvContent += `Generated At: ${new Date().toISOString()}\n\n`;

    csvContent += 'KEY PERFORMANCE INDICATORS (KPIS)\n';
    csvContent += `Total Reports,${kpis.totalReports}\n`;
    csvContent += `Submitted Reports,${kpis.submittedReports}\n`;
    csvContent += `Assigned Reports,${kpis.assignedReports}\n`;
    csvContent += `In Progress Reports,${kpis.inProgressReports}\n`;
    csvContent += `Resolved Reports,${kpis.resolvedReports}\n`;
    csvContent += `Rejected Reports,${kpis.rejectedReports}\n`;
    csvContent += `Unassigned Reports,${kpis.unassignedReports}\n`;
    csvContent += `Resolution Rate,${kpis.resolutionRate}%\n\n`;

    csvContent += 'CATEGORY DISTRIBUTION\nCategory,Count,Percentage\n';
    (categoryBreakdown || []).forEach((c) => {
      csvContent += `${escapeCsvCell(c.category)},${c.count},${c.percentage}%\n`;
    });

    csvContent += '\nWARD BREAKDOWN\nWard,Total Reports,Resolved,Unresolved,Resolution Rate\n';
    (wardBreakdown || []).forEach((w) => {
      csvContent += `${escapeCsvCell(w.ward)},${w.total},${w.resolved},${w.unresolved},${w.resolutionRate}%\n`;
    });

    csvContent += '\nWORKER PERFORMANCE\nWorker Name,Email,Assigned,Active Tasks,Resolved,Completion Rate\n';
    (workerPerformance || []).forEach((wp) => {
      csvContent += `${escapeCsvCell(wp.workerName)},${escapeCsvCell(wp.workerEmail)},${wp.totalAssigned},${wp.activeTasks},${wp.resolvedTasks},${wp.completionRate}%\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `SmartWaste-Analytics-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    addToast('Analytics report CSV exported successfully.', 'success');
  };

  const kpis = analyticsData?.kpis || {
    totalReports: 0,
    submittedReports: 0,
    assignedReports: 0,
    inProgressReports: 0,
    resolvedReports: 0,
    rejectedReports: 0,
    unassignedReports: 0,
    resolutionRate: 0,
    overallResolutionRate: 0
  };

  const categoryBreakdown = analyticsData?.categoryBreakdown || [];
  const statusBreakdown = analyticsData?.statusBreakdown || [];
  const trends = analyticsData?.trends || { daily: [], weekly: [], monthly: [] };
  const wardBreakdown = analyticsData?.wardBreakdown || [];
  const workerPerformance = analyticsData?.workerPerformance || [];
  const insights = analyticsData?.insights || [];

  // Extract unique wards for filter dropdown
  const availableWards = Array.from(new Set(wardBreakdown.map((w) => w.ward).filter(Boolean)));

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-3xs font-bold uppercase tracking-widest text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
              Operational Intelligence
            </span>
            <span className="text-3xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              Real Database Telemetry
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            City Waste Analytics &amp; Trends
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Real-time grievance metrics, disposal streams, municipal ward density, and crew workload
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => fetchAnalytics(true)}
            disabled={refreshing || loading}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-emerald-400' : 'text-slate-400'}`} />
            <span>Refresh Data</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={loading || !analyticsData}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-950 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>Export Analytics (CSV)</span>
          </button>
        </div>
      </div>

      {/* Filter Control Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2 text-white font-bold text-sm">
            <Filter className="w-4 h-4 text-emerald-400" />
            <span>Operational Filters &amp; Segmentation</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => applyPreset('7D')}
              className="px-2.5 py-1 rounded-lg text-2xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors cursor-pointer"
            >
              Last 7 Days
            </button>
            <button
              type="button"
              onClick={() => applyPreset('30D')}
              className="px-2.5 py-1 rounded-lg text-2xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors cursor-pointer"
            >
              Last 30 Days
            </button>
            <button
              type="button"
              onClick={() => applyPreset('ALL')}
              className="px-2.5 py-1 rounded-lg text-2xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors cursor-pointer"
            >
              All Time
            </button>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-2xs font-semibold bg-slate-800 hover:bg-rose-950/40 text-slate-300 hover:text-rose-400 border border-slate-700 hover:border-rose-800/60 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filters</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Start Date */}
          <div>
            <label className="block text-3xs font-bold uppercase tracking-wider text-slate-400 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* End Date */}
          <div>
            <label className="block text-3xs font-bold uppercase tracking-wider text-slate-400 mb-1">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Ward Filter */}
          <div>
            <label className="block text-3xs font-bold uppercase tracking-wider text-slate-400 mb-1">
              Municipal Ward
            </label>
            <select
              value={selectedWard}
              onChange={(e) => setSelectedWard(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Municipal Wards</option>
              {availableWards.map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>

          {/* Category Filter */}
          <div>
            <label className="block text-3xs font-bold uppercase tracking-wider text-slate-400 mb-1">
              Waste Category
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Categories</option>
              {WASTE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <label className="block text-3xs font-bold uppercase tracking-wider text-slate-400 mb-1">
              Grievance Status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Statuses</option>
              {REPORT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="py-12 flex flex-col items-center justify-center space-y-4">
          <LoadingSpinner size="lg" />
          <p className="text-sm font-semibold text-slate-400 animate-pulse">
            Computing real-data analytics and query aggregations...
          </p>
        </div>
      )}

      {/* Error Banner */}
      {error && !loading && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between text-rose-300 text-xs">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>Failed to load analytics: {error}</span>
          </div>
          <button
            onClick={() => fetchAnalytics()}
            className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          {/* Operational Insights Section */}
          {insights.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {insights.map((item) => {
                const isAlert = item.type === 'alert' || item.type === 'warning';
                const isSuccess = item.type === 'success';
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl p-4 border transition-all ${
                      isAlert
                        ? 'bg-amber-950/20 border-amber-800/40 text-amber-200'
                        : isSuccess
                        ? 'bg-emerald-950/20 border-emerald-800/40 text-emerald-200'
                        : 'bg-slate-900 border-slate-800 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-2xs font-bold uppercase tracking-wider text-slate-400">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-xs font-semibold leading-relaxed">
                      {item.message}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* 8 Real Database KPI Cards */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">
                Core Grievance &amp; Operational Benchmarks (8 Real Database KPIs)
              </h3>
              <div className="flex items-center gap-1.5 text-3xs text-slate-400">
                <Info className="w-3 h-3 text-emerald-400" />
                <span>Resolution Rate formula: resolved / (total - rejected) * 100</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {/* 1. Total Reports */}
              <StatCard
                title="Total Reports"
                value={kpis.totalReports}
                icon={FileText}
                description="Lodged grievances"
              />

              {/* 2. Submitted Reports */}
              <StatCard
                title="Submitted"
                value={kpis.submittedReports}
                icon={Clock}
                change={kpis.submittedReports > 0 ? 'Pending' : 'None'}
                changeType={kpis.submittedReports > 0 ? 'neutral' : 'positive'}
                description="Awaiting review"
              />

              {/* 3. Assigned Reports */}
              <StatCard
                title="Assigned"
                value={kpis.assignedReports}
                icon={Truck}
                change={kpis.assignedReports > 0 ? 'Dispatched' : 'Idle'}
                changeType="positive"
                description="With field crew"
              />

              {/* 4. In Progress */}
              <StatCard
                title="In Progress"
                value={kpis.inProgressReports}
                icon={TrendingUp}
                change={kpis.inProgressReports > 0 ? 'Active' : 'Clear'}
                changeType="neutral"
                description="Field cleanup active"
              />

              {/* 5. Resolved */}
              <StatCard
                title="Resolved"
                value={kpis.resolvedReports}
                icon={CheckCircle2}
                change="Cleared"
                changeType="positive"
                description="Grievances resolved"
              />

              {/* 6. Rejected */}
              <StatCard
                title="Rejected"
                value={kpis.rejectedReports}
                icon={XCircle}
                change={kpis.rejectedReports > 0 ? 'Invalid' : '0'}
                changeType="neutral"
                description="Duplicate/non-actionable"
              />

              {/* 7. Resolution Rate */}
              <StatCard
                title="Resolution Rate"
                value={`${kpis.resolutionRate}%`}
                icon={Percent}
                change={`${kpis.overallResolutionRate}% overall`}
                changeType={kpis.resolutionRate >= 70 ? 'positive' : 'neutral'}
                description="Of actionable issues"
              />

              {/* 8. Unassigned Reports */}
              <StatCard
                title="Unassigned"
                value={kpis.unassignedReports}
                icon={AlertTriangle}
                change={kpis.unassignedReports > 0 ? 'Needs Crew' : 'All Assigned'}
                changeType={kpis.unassignedReports > 0 ? 'negative' : 'positive'}
                description="Pending dispatcher"
              />
            </div>
          </div>

          {/* Time Series Trends Chart (Daily / Weekly / Monthly) */}
          <div>
            <ReportTrendsChart
              trends={trends}
              period={trendPeriod}
              onPeriodChange={(p) => setTrendPeriod(p)}
            />
          </div>

          {/* Categories and Status Lifecycle Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <CategoryDistributionChart categoryBreakdown={categoryBreakdown} />
            <StatusDistributionChart statusBreakdown={statusBreakdown} />
          </div>

          {/* Detailed Category Table Breakdown */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h4 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-400" />
                  <span>Waste Category Breakdown &amp; Segregation Distribution</span>
                </h4>
                <p className="text-2xs text-slate-400">
                  Granular counts and proportional share of verified complaints
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider text-3xs font-bold border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">Waste Category</th>
                    <th className="py-2.5 px-3">Complaint Count</th>
                    <th className="py-2.5 px-3">Percentage Share</th>
                    <th className="py-2.5 px-3">Proportional Bar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {categoryBreakdown.map((item) => (
                    <tr key={item.category} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-white">{item.category}</td>
                      <td className="py-2.5 px-3 font-mono">{item.count}</td>
                      <td className="py-2.5 px-3 font-mono">{item.percentage}%</td>
                      <td className="py-2.5 px-3">
                        <div className="w-full max-w-[200px] h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full transition-all"
                            style={{ width: `${item.percentage}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                  {categoryBreakdown.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-slate-500">
                        No category data available for selected filter parameters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Ward Analytics Chart and Table */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <WardAnalyticsChart wardBreakdown={wardBreakdown} />
            </div>

            {/* Ward Summary List */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="pb-3 border-b border-slate-800">
                <h4 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-teal-400" />
                  <span>Top Wards by Volume</span>
                </h4>
                <p className="text-2xs text-slate-400">
                  Municipal zones ordered by total citizen reports
                </p>
              </div>

              <div className="space-y-3 overflow-y-auto max-h-[300px] pr-1">
                {wardBreakdown.slice(0, 6).map((wb) => (
                  <div key={wb.ward} className="p-3 rounded-2xl bg-slate-950/50 border border-slate-800/80 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-white">{wb.ward}</span>
                      <span className="font-mono text-emerald-400">{wb.total} reports</span>
                    </div>
                    <div className="flex items-center justify-between text-2xs text-slate-400">
                      <span>Resolved: {wb.resolved}</span>
                      <span>Unresolved: {wb.unresolved}</span>
                      <span className="font-semibold text-emerald-300">{wb.resolutionRate}% rate</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{ width: `${wb.resolutionRate}%` }}
                      />
                    </div>
                  </div>
                ))}
                {wardBreakdown.length === 0 && (
                  <p className="text-xs text-slate-500 text-center py-6">
                    No ward data recorded in this timeframe.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Worker Performance & Workload Analytics */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <h4 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-400" />
                  <span>Collection Worker Operational Workload &amp; Resolution Performance</span>
                </h4>
                <p className="text-2xs text-slate-400">
                  Calculated from real task assignments, active fieldwork queues, and completion benchmarks
                </p>
              </div>
              <span className="text-3xs text-slate-400 font-semibold px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800">
                {workerPerformance.length} Registered Workers
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider text-3xs font-bold border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">Worker Name</th>
                    <th className="py-2.5 px-3">Email Address</th>
                    <th className="py-2.5 px-3">Assigned Tasks</th>
                    <th className="py-2.5 px-3">Active Tasks</th>
                    <th className="py-2.5 px-3">Resolved Tasks</th>
                    <th className="py-2.5 px-3">Completion Rate</th>
                    <th className="py-2.5 px-3">Workload Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {workerPerformance.map((wp) => (
                    <tr key={wp.workerId} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-white">{wp.workerName}</td>
                      <td className="py-2.5 px-3 text-slate-400 font-mono text-2xs">{wp.workerEmail}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-200">{wp.totalAssigned}</td>
                      <td className="py-2.5 px-3 font-mono text-cyan-400 font-bold">{wp.activeTasks}</td>
                      <td className="py-2.5 px-3 font-mono text-emerald-400 font-bold">{wp.resolvedTasks}</td>
                      <td className="py-2.5 px-3 font-mono">{wp.completionRate}%</td>
                      <td className="py-2.5 px-3">
                        {wp.activeTasks >= 5 ? (
                          <span className="px-2 py-0.5 rounded text-3xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            High Load ({wp.activeTasks})
                          </span>
                        ) : wp.activeTasks > 0 ? (
                          <span className="px-2 py-0.5 rounded text-3xs font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
                            Active ({wp.activeTasks})
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-3xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Available
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {workerPerformance.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-4 text-center text-slate-500">
                        No registered municipal collection workers found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
