import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Truck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MapPin,
  Check,
  Eye,
  Percent,
  ListTodo,
  TrendingUp
} from 'lucide-react';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import CategoryDistributionChart from '../../components/charts/CategoryDistributionChart';
import { getAllWasteReports, updateWasteReportStatus, getWorkerAnalytics } from '../../services/api';
import { getReportImageUrl } from '../../services/storage';
import { useToast } from '../../context/ToastContext';

export default function WorkerDashboard() {
  const { addToast } = useToast();
  const [reports, setReports] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState(null);
  const [inspectModalOpen, setInspectModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [newStatus, setNewStatus] = useState('in_progress');
  const [completionNotes, setCompletionNotes] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchWorkerReports = useCallback(async () => {
    try {
      const [reportsRes, analyticsRes] = await Promise.all([
        getAllWasteReports({ limit: 50 }),
        getWorkerAnalytics().catch(() => ({ ok: false }))
      ]);

      if (reportsRes.ok) {
        setReports(reportsRes.data?.reports || []);
      }
      if (analyticsRes.ok && analyticsRes.data) {
        setAnalytics(analyticsRes.data);
      }
    } catch (err) {
      console.warn('Worker reports fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWorkerReports();
  }, [fetchWorkerReports]);

  // Operational metrics from real database
  const activeQueueCount = reports.filter((r) => ['submitted', 'acknowledged', 'assigned'].includes(r.status)).length;
  const inProgressCount = reports.filter((r) => r.status === 'in_progress').length;
  const resolvedCount = reports.filter((r) => r.status === 'resolved').length;

  const handleOpenInspect = (r) => {
    setSelectedReport(r);
    setInspectModalOpen(true);
  };

  const handleOpenStatusModal = (r) => {
    setSelectedReport(r);
    setNewStatus(r.status === 'assigned' ? 'in_progress' : (r.status === 'in_progress' ? 'resolved' : 'in_progress'));
    setCompletionNotes(r.completion_notes || '');
    setStatusModalOpen(true);
  };

  const handleUpdateStatusSubmit = async (e) => {
    e.preventDefault();
    if (!selectedReport) return;

    setIsUpdating(true);
    try {
      const res = await updateWasteReportStatus(selectedReport.id, {
        status: newStatus,
        completion_notes: completionNotes.trim() || undefined
      });

      if (!res.ok) {
        throw new Error(res.error || 'Failed to update task status.');
      }

      addToast(`Grievance ${selectedReport.id.substring(0, 8)} status updated to '${newStatus}'`, 'success');
      setStatusModalOpen(false);
      fetchWorkerReports();
    } catch (err) {
      console.error('Status update error:', err);
      addToast(err.message || 'Worker status update forbidden.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Shift Command Banner */}
      <div className="bg-gradient-to-r from-teal-950/60 via-slate-900 to-emerald-950/40 border border-teal-800/40 rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 shadow-xl">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-3xs font-bold uppercase tracking-widest text-teal-400 bg-teal-500/10 border border-teal-500/30">
            <Truck className="w-3.5 h-3.5" />
            <span>Field Operations &bull; Sanitation Fleet</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Collection Specialist Shift Console
          </h1>
          <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
            Active civic waste grievances, route navigation, and field clearance verification in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/map"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-950 transition-all cursor-pointer"
          >
            <MapPin className="w-4 h-4" />
            <span>View Fleet GIS Map</span>
          </Link>
          <button
            onClick={fetchWorkerReports}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all cursor-pointer"
          >
            <span>Refresh Tasks</span>
          </button>
        </div>
      </div>

      {/* Real Operational Metrics: 5 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatCard
          title="Total Assigned"
          value={loading ? '...' : (analytics?.metrics?.totalAssigned ?? reports.length)}
          change="Personal scope"
          changeType="neutral"
          icon={ListTodo}
          description="Assigned directly to you"
        />
        <StatCard
          title="Pending Queue"
          value={loading ? '...' : (analytics?.metrics?.pendingTasks ?? activeQueueCount)}
          change={(analytics?.metrics?.pendingTasks ?? activeQueueCount) > 0 ? 'Pending triage' : 'Clear'}
          changeType={(analytics?.metrics?.pendingTasks ?? activeQueueCount) > 0 ? 'warning' : 'positive'}
          icon={Clock}
          description="Awaiting arrival on site"
        />
        <StatCard
          title="In Progress"
          value={loading ? '...' : (analytics?.metrics?.inProgressTasks ?? inProgressCount)}
          change={(analytics?.metrics?.inProgressTasks ?? inProgressCount) > 0 ? 'Active cleanup' : '0 active'}
          changeType="positive"
          icon={AlertTriangle}
          description="Currently being serviced"
        />
        <StatCard
          title="Resolved"
          value={loading ? '...' : (analytics?.metrics?.resolvedTasks ?? resolvedCount)}
          change="Cleared"
          changeType="positive"
          icon={CheckCircle2}
          description="Completed field tasks"
        />
        <StatCard
          title="Completion Rate"
          value={loading ? '...' : `${analytics?.metrics?.completionRate ?? 0}%`}
          change="Personal SLA"
          changeType={(analytics?.metrics?.completionRate ?? 0) >= 70 ? 'positive' : 'neutral'}
          icon={Percent}
          description="resolved / total assigned"
        />
      </div>

      {/* Workload Summary & Assigned Categories Grid */}
      {analytics && analytics.categoryBreakdown?.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <CategoryDistributionChart
              categoryBreakdown={analytics.categoryBreakdown}
              title="Assigned Task Categories"
            />
          </div>
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
                <h4 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                  <span>Personal Shift Workload Benchmark</span>
                </h4>
                <span className="text-3xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                  Worker ID: {analytics.workerId?.substring(0, 8)}...
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">
                You are currently assigned <strong className="text-white">{analytics.metrics.totalAssigned}</strong> citizen grievances.
                Your current active fieldwork load is <strong className="text-cyan-400">{analytics.metrics.activeTasks}</strong> task(s) with <strong className="text-emerald-400">{analytics.metrics.resolvedTasks}</strong> completed.
              </p>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Shift Completion Progress</span>
                  <span className="font-mono font-bold text-emerald-400">{analytics.metrics.completionRate}%</span>
                </div>
                <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full transition-all"
                    style={{ width: `${analytics.metrics.completionRate}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800/80 grid grid-cols-3 gap-3 text-center text-2xs mt-4">
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                <span className="text-slate-400 block mb-0.5">Queued</span>
                <span className="text-sm font-bold text-amber-400 font-mono">{analytics.metrics.pendingTasks}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                <span className="text-slate-400 block mb-0.5">In Progress</span>
                <span className="text-sm font-bold text-cyan-400 font-mono">{analytics.metrics.inProgressTasks}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                <span className="text-slate-400 block mb-0.5">Resolved</span>
                <span className="text-sm font-bold text-emerald-400 font-mono">{analytics.metrics.resolvedTasks}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Field Operations Grievance Queue */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-400" />
              Live Civic Waste Grievance Queue
            </h2>
            <p className="text-xs text-slate-400">
              Live database reports &bull; Inspect photo evidence and update status as work proceeds
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-400 font-semibold">
            {reports.length} total tasks in system
          </span>
        </div>

        {loading ? (
          <div className="py-8">
            <LoadingSpinner text="Connecting to field queue..." size="sm" />
          </div>
        ) : reports.length === 0 ? (
          <div className="text-center py-10 px-4 rounded-2xl bg-slate-950/40 border border-slate-800/80 space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
            <h3 className="text-sm font-semibold text-slate-300">All Grievances Cleared</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              No pending citizen reports at this time. Scheduled bin route collection active.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase text-3xs font-bold tracking-wider">
                  <th className="pb-3 px-3">Grievance &amp; Location</th>
                  <th className="pb-3 px-3">Category</th>
                  <th className="pb-3 px-3">Evidence</th>
                  <th className="pb-3 px-3">Status</th>
                  <th className="pb-3 px-3">Logged</th>
                  <th className="pb-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {reports.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 max-w-xs">
                      <div className="font-semibold text-slate-100 truncate">{r.title}</div>
                      <div className="text-3xs text-slate-400 truncate flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-teal-400 shrink-0" />
                        <span>{r.location_address} &bull; {r.ward}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-3xs font-medium">
                        {r.waste_category}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      {r.image_path ? (
                        <div className="flex items-center gap-1.5">
                          <img
                            src={getReportImageUrl(r.image_path)}
                            alt="Photo"
                            className="w-7 h-7 rounded object-cover border border-slate-700"
                          />
                          <span className="text-3xs text-emerald-400 font-medium">Photo</span>
                        </div>
                      ) : (
                        <span className="text-3xs text-slate-500 italic">None</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-400 text-3xs">
                      {new Date(r.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-3 text-right space-x-1.5">
                      <button
                        onClick={() => handleOpenInspect(r)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer"
                        title="View photo & GPS"
                      >
                        <Eye className="w-3 h-3 text-teal-400" />
                        <span>View</span>
                      </button>
                      <button
                        onClick={() => handleOpenStatusModal(r)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600 hover:text-white transition-all cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>{r.status === 'in_progress' ? 'Resolve' : 'Update'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspect Report Modal */}
      {selectedReport && (
        <Modal
          isOpen={inspectModalOpen}
          onClose={() => setInspectModalOpen(false)}
          title="Field Grievance Inspection"
          maxWidth="max-w-xl"
        >
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <span className="font-mono text-xs text-teal-400 font-bold">{selectedReport.id}</span>
              <StatusBadge status={selectedReport.status} />
            </div>

            <div>
              <span className="text-3xs uppercase font-bold text-slate-400">Title &amp; Context</span>
              <h3 className="text-base font-bold text-white">{selectedReport.title}</h3>
              <p className="text-xs text-slate-300 mt-1 bg-slate-800/50 p-3 rounded-xl border border-slate-800">
                {selectedReport.description}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-800 text-xs">
              <span className="text-3xs font-bold uppercase text-slate-400 block mb-0.5">Location &amp; Coordinates</span>
              <div className="text-white flex items-center gap-1.5 font-medium">
                <MapPin className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                <span>{selectedReport.location_address} ({selectedReport.ward})</span>
              </div>
              <div className="text-3xs font-mono text-emerald-400 mt-1">
                GPS: {selectedReport.latitude}, {selectedReport.longitude}
              </div>
            </div>

            {selectedReport.assignment_notes && (
              <div className="p-3 rounded-xl bg-teal-950/40 border border-teal-800/50 text-xs">
                <span className="text-3xs font-bold uppercase text-teal-400 block mb-0.5">Administrator Dispatch Notes:</span>
                <p className="text-slate-200">{selectedReport.assignment_notes}</p>
              </div>
            )}

            {selectedReport.completion_notes && (
              <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-800/50 text-xs">
                <span className="text-3xs font-bold uppercase text-emerald-400 block mb-0.5">Your Recorded Completion Notes:</span>
                <p className="text-slate-200">{selectedReport.completion_notes}</p>
              </div>
            )}

            {selectedReport.image_path && (
              <div>
                <span className="text-3xs font-bold uppercase text-slate-400 block mb-1">Citizen Photo Evidence</span>
                <div className="rounded-xl overflow-hidden border border-slate-700 bg-slate-950">
                  <img
                    src={getReportImageUrl(selectedReport.image_path)}
                    alt="Citizen photo"
                    className="w-full max-h-64 object-contain bg-slate-950"
                  />
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Worker Update Status Modal */}
      {selectedReport && (
        <Modal
          isOpen={statusModalOpen}
          onClose={() => setStatusModalOpen(false)}
          title="Update Clearance Status"
          maxWidth="max-w-md"
        >
          <form onSubmit={handleUpdateStatusSubmit} className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
              <span className="text-slate-400 block text-3xs uppercase font-bold">Grievance</span>
              <span className="font-semibold text-white truncate block">{selectedReport.title}</span>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                Set Field Clearance Status *
              </label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-700 bg-slate-800 text-white focus:outline-hidden focus:ring-2 focus:ring-teal-500/50"
              >
                <option value="in_progress">In Progress (Crew on site / clearing)</option>
                <option value="resolved">Resolved (Clearing Complete / Area sanitized)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                Field Clearance Remarks (Optional)
              </label>
              <textarea
                value={completionNotes}
                onChange={(e) => setCompletionNotes(e.target.value)}
                placeholder="E.g., Cleared 200kg debris. Bin replaced and area sanitized."
                rows={3}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-700 bg-slate-800 text-white placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-teal-500/50"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setStatusModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUpdating}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-500 text-white shadow-md disabled:opacity-50"
              >
                {isUpdating ? 'Updating...' : 'Confirm Status Change'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
