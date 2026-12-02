import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Truck,
  MapPin,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Download,
  Loader2
} from 'lucide-react';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import ChartCard from '../../components/common/ChartCard';
import WasteMap from '../../components/maps/WasteMap';
import WasteTrendsChart from '../../components/charts/WasteTrendsChart';
import WasteCompositionChart from '../../components/charts/WasteCompositionChart';
import CollectionBarChart from '../../components/charts/CollectionBarChart';
import DuplicateReviewPanel from '../../components/admin/DuplicateReviewPanel';
import SmartAdminInsightsPanel from '../../components/admin/SmartAdminInsightsPanel';
import {
  DEMO_METRICS,
  DEMO_COMPLAINTS,
  DEMO_USER_STATS,
  DEMO_BINS,
  DEMO_COLLECTION_CENTERS
} from '../../data/demoData';
import { getAllWasteReports, getAdminAnalytics } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function AdminDashboardPage() {
  const { addToast } = useToast();
  const [trendsPeriod, setTrendsPeriod] = useState('Last 7 Days');
  const [liveReports, setLiveReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [analytics, setAnalytics] = useState(null);

  const fetchLiveReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const [reportsRes, analyticsRes] = await Promise.all([
        getAllWasteReports({ limit: 4 }),
        getAdminAnalytics().catch(() => ({ ok: false }))
      ]);

      if (reportsRes.ok && reportsRes.data?.reports) {
        setLiveReports(reportsRes.data.reports);
      }
      if (analyticsRes.ok && analyticsRes.data) {
        setAnalytics(analyticsRes.data);
      }
    } catch {
      // Fallback to demo data if backend is offline
    } finally {
      setLoadingReports(false);
    }
  }, []);

  useEffect(() => {
    fetchLiveReports();
  }, [fetchLiveReports]);

  const displayReports = liveReports.length > 0 ? liveReports : DEMO_COMPLAINTS.slice(0, 4);
  const isLive = liveReports.length > 0;

  const handleExportAudit = () => {
    addToast('Generating municipal administration audit CSV...', 'info');
    setTimeout(() => {
      addToast('City-Sanitation-Audit-October-2026.csv downloaded.', 'success');
    }, 700);
  };

  return (
    <div className="space-y-8">
      {/* Admin Command Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-3xs font-bold uppercase tracking-widest text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
              Municipal Command Center
            </span>
            <span className="text-3xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              City Operations Level 4
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Administrator Operations Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Real-time IoT telemetry, fleet coordination, and grievance redressal metrics
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/admin/analytics"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-950 transition-all cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Operational Analytics</span>
          </Link>

          <Link
            to="/admin/complaints"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all cursor-pointer"
          >
            <FileText className="w-4 h-4 text-emerald-400" />
            <span>Manage Complaints</span>
          </Link>

          <Link
            to="/map"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-teal-400" />
            <span>Interactive Map</span>
          </Link>

          <button
            onClick={handleExportAudit}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all cursor-pointer"
          >
            <Download className="w-4 h-4 text-teal-400" />
            <span>Export Audit</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Row: Real Database Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Grievances"
          value={analytics ? analytics.kpis.totalReports : DEMO_USER_STATS.registeredCitizens.toLocaleString()}
          change={analytics ? `${analytics.kpis.unassignedReports} unassigned` : '+340 this month'}
          changeType={analytics?.kpis.unassignedReports > 0 ? 'negative' : 'positive'}
          icon={FileText}
          description="Verified citizen lodged reports"
        />
        <StatCard
          title="Active Field Tasks"
          value={analytics ? (analytics.kpis.inProgressReports + analytics.kpis.assignedReports) : `${DEMO_METRICS.fleetOnRoute} Units`}
          change={analytics ? `${analytics.kpis.inProgressReports} in cleanup` : DEMO_METRICS.collectionEfficiency}
          changeType="positive"
          icon={Truck}
          description="Field operations assigned to crews"
        />
        <StatCard
          title="Resolved Complaints"
          value={analytics ? analytics.kpis.resolvedReports : `${DEMO_METRICS.criticalBins} Bins`}
          change={analytics ? `${analytics.kpis.submittedReports} in queue` : 'Action Required'}
          changeType={analytics?.kpis.resolvedReports > 0 ? 'positive' : 'neutral'}
          icon={CheckCircle2}
          description="Grievances completed and cleared"
        />
        <StatCard
          title="Resolution Efficiency"
          value={analytics ? `${analytics.kpis.resolutionRate}%` : `${DEMO_USER_STATS.resolutionRatePercent}%`}
          change={analytics ? `${analytics.kpis.overallResolutionRate}% gross` : `Avg ${DEMO_USER_STATS.avgResolutionHours}h`}
          changeType={analytics?.kpis.resolutionRate >= 70 ? 'positive' : 'neutral'}
          icon={ShieldCheck}
          description="resolved / (total - rejected) * 100"
        />
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ChartCard
            title="City-Wide Waste Influx (Tons / Day)"
            subtitle="Comparing daily collected tonnage vs baseline target"
            badge="On Target"
            badgeType="positive"
            period={trendsPeriod}
            onPeriodChange={setTrendsPeriod}
          >
            <WasteTrendsChart />
          </ChartCard>
        </div>

        <div>
          <ChartCard
            title="Material Recovery Streams"
            subtitle="Segregation breakdown across all depots"
            badge="42.6% Diverted"
            badgeType="positive"
          >
            <WasteCompositionChart />
          </ChartCard>
        </div>
      </div>

      {/* Sector Bar Chart */}
      <div>
        <ChartCard
          title="Fleet Efficiency by Municipal Sector"
          subtitle="Emptied vs pending receptacles across districts"
        >
          <CollectionBarChart />
        </ChartCard>
      </div>

      {/* Map & Recent Reports Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sensor Map Preview */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-400" />
                <span>Geospatial Receptacle Telemetry</span>
              </h3>
              <p className="text-xs text-slate-400">
                OpenStreetMap GIS overview showing smart bin fill thresholds across central wards
              </p>
            </div>
            <Link
              to="/map"
              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
            >
              <span>Expand Map</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <WasteMap
            bins={DEMO_BINS}
            reports={DEMO_COMPLAINTS}
            centers={DEMO_COLLECTION_CENTERS}
            height="380px"
          />
        </div>

        {/* Priority Grievance Triage Feed */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-white">
                    Recent Citizen Reports
                  </h3>
                  <span
                    className={`text-3xs font-semibold px-2 py-0.5 rounded-full ${
                      isLive
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {isLive ? 'Live DB' : 'Demo Telemetry'}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Tickets awaiting dispatch confirmation
                </p>
              </div>
              <Link
                to="/admin/complaints"
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
              >
                <span>Dispatch All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loadingReports ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {displayReports.map((item) => (
                  <div key={item.id} className="py-3 first:pt-1 last:pb-1 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-emerald-400 font-bold">
                        {item.id.length > 8 ? `#${item.id.slice(0, 8)}` : item.id}
                      </span>
                      <StatusBadge status={item.status} size="sm" />
                    </div>
                    <h4 className="font-semibold text-white leading-snug truncate" title={item.title}>
                      {item.title}
                    </h4>
                    <div className="text-slate-400 text-3xs flex items-center justify-between">
                      <span className="truncate max-w-[150px]">
                        {item.location_address || item.address || 'Central Municipal Ward'}
                      </span>
                      <span className="font-semibold text-rose-400">
                        {item.priority ? `${item.priority} Priority` : (item.waste_category || 'General')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800">
            <Link
              to="/admin/teams"
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
            >
              <Truck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Review Fleet Crew Roster &amp; Shifts</span>
            </Link>
          </div>
        </div>
      </div>

      {/* AI Smart Admin Insights (Week 7.5) */}
      <SmartAdminInsightsPanel />

      {/* AI Duplicate Report Review Queue (Week 7.4) */}
      <DuplicateReviewPanel />
    </div>
  );
}
