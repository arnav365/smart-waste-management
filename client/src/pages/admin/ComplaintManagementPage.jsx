import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  UserCheck,
  UserPlus,
  Eye,
  MapPin,
  AlertCircle,
  Truck
} from 'lucide-react';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import SearchBar from '../../components/common/SearchBar';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import {
  getAllWasteReports,
  updateWasteReportStatus,
  getAvailableWorkers,
  assignWasteReport
} from '../../services/api';
import { getReportImageUrl } from '../../services/storage';
import { useToast } from '../../context/ToastContext';

export default function ComplaintManagementPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Workers state
  const [workers, setWorkers] = useState([]);
  const [loadingWorkers, setLoadingWorkers] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [assignmentFilter, setAssignmentFilter] = useState('ALL');

  // Modals state
  const [selectedReport, setSelectedReport] = useState(null);
  const [inspectModalOpen, setInspectModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);

  // Status modal form
  const [newStatus, setNewStatus] = useState('acknowledged');
  const [assignWorker, setAssignWorker] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  // Assignment modal form
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [assignmentNotes, setAssignmentNotes] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);

  const { addToast } = useToast();

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAllWasteReports();
      if (res.ok) {
        setReports(res.data?.reports || []);
      } else {
        setError(res.error || 'Failed to fetch municipal reports.');
      }
    } catch (err) {
      console.error('Fetch admin complaints error:', err);
      setError(err.message || 'Database connection error.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchWorkers = useCallback(async () => {
    setLoadingWorkers(true);
    try {
      const res = await getAvailableWorkers();
      if (res.ok) {
        setWorkers(res.data?.workers || []);
      }
    } catch (err) {
      console.error('Fetch workers error:', err);
    } finally {
      setLoadingWorkers(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
    fetchWorkers();
  }, [fetchReports, fetchWorkers]);

  const handleOpenInspect = (row) => {
    setSelectedReport(row);
    setInspectModalOpen(true);
  };

  const handleOpenStatusModal = (row) => {
    setSelectedReport(row);
    setNewStatus(row.status);
    setAssignWorker(row.assigned_to || '');
    setStatusModalOpen(true);
  };

  const handleOpenAssignModal = (row) => {
    setSelectedReport(row);
    setSelectedWorkerId(row.assigned_to || (workers.length > 0 ? workers[0].id : ''));
    setAssignmentNotes(row.assignment_notes || '');
    setAssignModalOpen(true);
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!selectedReport || !selectedWorkerId) {
      addToast('Please select a collection specialist to assign.', 'error');
      return;
    }

    setIsAssigning(true);
    try {
      const res = await assignWasteReport(selectedReport.id, {
        worker_id: selectedWorkerId,
        assignment_notes: assignmentNotes.trim() || undefined
      });

      if (!res.ok) {
        throw new Error(res.error || 'Failed to assign worker to report.');
      }

      addToast(
        `Report ${selectedReport.id.substring(0, 8)} assigned successfully! Status updated to 'assigned'.`,
        'success'
      );
      setAssignModalOpen(false);
      fetchReports();
      fetchWorkers();
    } catch (err) {
      console.error('Assignment error:', err);
      addToast(err.message || 'Worker assignment failed.', 'error');
    } finally {
      setIsAssigning(false);
    }
  };

  const handleUpdateStatusSubmit = async (e) => {
    e.preventDefault();
    if (!selectedReport) return;

    setIsUpdating(true);
    try {
      const payload = {
        status: newStatus,
        assigned_to: assignWorker || null
      };

      const res = await updateWasteReportStatus(selectedReport.id, payload);
      if (!res.ok) {
        throw new Error(res.error || 'Failed to update report status.');
      }

      addToast(`Ticket ${selectedReport.id.substring(0, 8)} updated to '${newStatus}'.`, 'success');
      setStatusModalOpen(false);
      fetchReports();
    } catch (err) {
      console.error('Status update error:', err);
      addToast(err.message || 'Failed to update status.', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const filteredReports = useMemo(() => {
    return reports.filter((item) => {
      if (statusFilter !== 'ALL' && item.status.toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }
      if (categoryFilter !== 'ALL' && item.waste_category !== categoryFilter) {
        return false;
      }
      if (assignmentFilter === 'ASSIGNED' && !item.assigned_to) {
        return false;
      }
      if (assignmentFilter === 'UNASSIGNED' && item.assigned_to) {
        return false;
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesTitle = item.title.toLowerCase().includes(query);
        const matchesAddress = (item.location_address || '').toLowerCase().includes(query);
        const matchesId = item.id.toLowerCase().includes(query);
        const matchesWorker = item.assigned_worker?.full_name?.toLowerCase().includes(query) ||
                              item.assigned_worker?.email?.toLowerCase().includes(query);
        if (!matchesTitle && !matchesAddress && !matchesId && !matchesWorker) return false;
      }
      return true;
    });
  }, [reports, statusFilter, categoryFilter, assignmentFilter, searchQuery]);

  const columns = [
    {
      header: 'Ticket ID',
      key: 'id',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-emerald-400">
          {row.id.substring(0, 8)}...
        </span>
      )
    },
    {
      header: 'Subject & Location',
      render: (row) => (
        <div className="max-w-xs">
          <div className="font-semibold text-slate-100 truncate">{row.title}</div>
          <div className="text-2xs text-slate-400 truncate flex items-center gap-1 mt-0.5">
            <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
            <span className="truncate">{row.location_address} &bull; {row.ward}</span>
          </div>
        </div>
      )
    },
    {
      header: 'Category',
      key: 'waste_category',
      render: (row) => (
        <span className="text-xs px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 font-medium">
          {row.waste_category}
        </span>
      )
    },
    {
      header: 'Assigned Worker',
      render: (row) => {
        if (!row.assigned_to) {
          return (
            <span className="text-3xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700/60 font-medium">
              Unassigned
            </span>
          );
        }
        const worker = row.assigned_worker;
        return (
          <div className="flex items-center gap-1.5">
            <div className="w-6 h-6 rounded-full bg-teal-500/20 border border-teal-500/40 flex items-center justify-center shrink-0">
              <Truck className="w-3 h-3 text-teal-400" />
            </div>
            <div className="max-w-[120px] truncate">
              <div className="text-xs font-semibold text-teal-300 truncate">
                {worker?.full_name || 'Sanitation Worker'}
              </div>
              <div className="text-3xs text-slate-400 truncate">
                {worker?.email || 'worker@smartwaste'}
              </div>
            </div>
          </div>
        );
      }
    },
    {
      header: 'Evidence',
      render: (row) => {
        if (!row.image_path) {
          return <span className="text-3xs text-slate-500 italic">No photo</span>;
        }
        const imgUrl = getReportImageUrl(row.image_path);
        return (
          <div className="flex items-center gap-1.5">
            {imgUrl && (
              <img
                src={imgUrl}
                alt="Evidence thumbnail"
                className="w-8 h-8 rounded-lg object-cover border border-slate-700 shadow-xs"
              />
            )}
            <span className="text-3xs text-emerald-400 font-medium">Attached</span>
          </div>
        );
      }
    },
    {
      header: 'Status',
      key: 'status',
      render: (row) => <StatusBadge status={row.status} />
    },
    {
      header: 'Submitted',
      render: (row) => (
        <span className="text-xs text-slate-400 font-mono">
          {new Date(row.created_at).toLocaleDateString()}
        </span>
      )
    },
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => handleOpenInspect(row)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title="Inspect full report"
          >
            <Eye className="w-3.5 h-3.5 text-emerald-400" />
          </button>

          {/* Assign / Reassign Button */}
          <button
            onClick={() => handleOpenAssignModal(row)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              row.assigned_to
                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-600 hover:text-white'
                : 'bg-teal-600/20 text-teal-300 border border-teal-500/30 hover:bg-teal-600 hover:text-white'
            }`}
            title={row.assigned_to ? 'Reassign to another collection crew' : 'Assign to municipal worker'}
          >
            <UserPlus className="w-3 h-3" />
            <span>{row.assigned_to ? 'Reassign' : 'Assign'}</span>
          </button>

          <button
            onClick={() => handleOpenStatusModal(row)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-white transition-all cursor-pointer"
            title="Update Lifecycle Status"
          >
            <UserCheck className="w-3 h-3" />
            <span>Status</span>
          </button>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Grievance Redressal Dispatch
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Real-time citizen waste complaints triage, crew dispatch, and status verification
          </p>
        </div>

        <button
          onClick={fetchReports}
          className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors self-start sm:self-auto"
        >
          Refresh Live Data
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="w-full md:max-w-md">
          <SearchBar
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onClear={() => setSearchQuery('')}
            placeholder="Search reports by title, landmark or ticket ID..."
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <select
            value={assignmentFilter}
            onChange={(e) => setAssignmentFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-700 bg-slate-800 text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
          >
            <option value="ALL">All Assignment States</option>
            <option value="ASSIGNED">Assigned Only</option>
            <option value="UNASSIGNED">Unassigned Only</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-700 bg-slate-800 text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
          >
            <option value="ALL">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-700 bg-slate-800 text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
          >
            <option value="ALL">All Categories</option>
            <option value="General Waste">General Waste</option>
            <option value="Plastic">Plastic</option>
            <option value="Paper">Paper</option>
            <option value="Glass">Glass</option>
            <option value="Metal">Metal</option>
            <option value="Organic Waste">Organic Waste</option>
            <option value="Electronic Waste">Electronic Waste</option>
            <option value="Hazardous Waste">Hazardous Waste</option>
            <option value="Construction Waste">Construction Waste</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </div>

      {/* Content Area */}
      {loading ? (
        <div className="min-h-[40vh] flex items-center justify-center">
          <LoadingSpinner text="Querying waste reports from database..." size="lg" />
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
          <h3 className="text-base font-bold text-white">Database Query Error</h3>
          <p className="text-xs text-rose-300">{error}</p>
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={filteredReports}
          pageSize={10}
          searchPlaceholder="Filter table rows..."
        />
      )}

      {/* Full Inspect Modal */}
      {selectedReport && (
        <Modal
          isOpen={inspectModalOpen}
          onClose={() => setInspectModalOpen(false)}
          title="Municipal Grievance Inspection"
          maxWidth="max-w-2xl"
        >
          <div className="space-y-5 text-sm">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <span className="text-3xs uppercase font-bold text-slate-400 block">Report UUID</span>
                <span className="font-mono text-xs text-emerald-400 font-bold">{selectedReport.id}</span>
              </div>
              <StatusBadge status={selectedReport.status} />
            </div>

            <div>
              <span className="text-3xs uppercase font-bold text-slate-400">Issue Title</span>
              <h3 className="text-base font-bold text-white">{selectedReport.title}</h3>
              <p className="text-xs text-slate-300 mt-1 bg-slate-800/50 p-3 rounded-xl border border-slate-800">
                {selectedReport.description}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-800">
                <span className="text-3xs font-bold uppercase text-slate-400 block mb-0.5">Category</span>
                <span className="font-semibold text-white">{selectedReport.waste_category}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-800">
                <span className="text-3xs font-bold uppercase text-slate-400 block mb-0.5">Logged Date</span>
                <span className="font-mono text-white">{new Date(selectedReport.created_at).toLocaleString()}</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-800 text-xs">
              <span className="text-3xs font-bold uppercase text-slate-400 block mb-0.5">Location &amp; Coordinates</span>
              <div className="text-white flex items-center gap-1.5 font-medium">
                <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{selectedReport.location_address} ({selectedReport.ward})</span>
              </div>
              <div className="text-3xs font-mono text-emerald-400 mt-1">
                GPS: {selectedReport.latitude}, {selectedReport.longitude}
              </div>
            </div>

            {/* Assignment & Operational Details */}
            <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-3xs font-bold uppercase text-slate-400">Assigned Collection Crew</span>
                {selectedReport.assigned_worker ? (
                  <span className="text-3xs font-semibold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/30">
                    Dispatched
                  </span>
                ) : (
                  <span className="text-3xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                    Unassigned
                  </span>
                )}
              </div>

              {selectedReport.assigned_worker ? (
                <div className="flex items-center gap-2 pt-1 text-white">
                  <div className="w-7 h-7 rounded-full bg-teal-500/20 border border-teal-500/40 flex items-center justify-center shrink-0">
                    <Truck className="w-3.5 h-3.5 text-teal-400" />
                  </div>
                  <div>
                    <div className="font-semibold text-slate-100">{selectedReport.assigned_worker.full_name}</div>
                    <div className="text-3xs text-slate-400">
                      {selectedReport.assigned_worker.email} {selectedReport.assigned_worker.phone ? `• ${selectedReport.assigned_worker.phone}` : ''}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-3xs text-slate-400 italic">No crew assigned yet. Use the &quot;Assign&quot; action to dispatch a worker.</p>
              )}

              {selectedReport.assignment_notes && (
                <div className="mt-2 pt-2 border-t border-slate-700/60 text-xs">
                  <span className="text-3xs font-bold uppercase text-slate-400 block mb-0.5">Admin Dispatch Notes:</span>
                  <p className="text-slate-300 italic">{selectedReport.assignment_notes}</p>
                </div>
              )}

              {selectedReport.completion_notes && (
                <div className="mt-2 pt-2 border-t border-slate-700/60 text-xs">
                  <span className="text-3xs font-bold uppercase text-emerald-400 block mb-0.5">Worker Field Completion Notes:</span>
                  <p className="text-slate-200">{selectedReport.completion_notes}</p>
                </div>
              )}
            </div>

            {selectedReport.image_path && (
              <div>
                <span className="text-3xs font-bold uppercase text-slate-400 block mb-1">Evidence Photo</span>
                <div className="rounded-xl overflow-hidden border border-slate-700 bg-slate-950">
                  <img
                    src={getReportImageUrl(selectedReport.image_path)}
                    alt="Evidence full view"
                    className="w-full max-h-72 object-contain bg-slate-950"
                  />
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Dedicated Worker Assignment Modal */}
      {selectedReport && (
        <Modal
          isOpen={assignModalOpen}
          onClose={() => setAssignModalOpen(false)}
          title={selectedReport.assigned_to ? 'Reassign Waste Report' : 'Assign Worker to Grievance'}
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleAssignSubmit} className="space-y-4">
            {/* Report Summary */}
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-emerald-400 font-bold">#{selectedReport.id.slice(0, 8)}</span>
                <StatusBadge status={selectedReport.status} size="sm" />
              </div>
              <div className="font-semibold text-white truncate">{selectedReport.title}</div>
              <div className="text-3xs text-slate-400 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                <span className="truncate">{selectedReport.location_address} ({selectedReport.ward})</span>
              </div>
            </div>

            {/* Worker selection list */}
            <div>
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                Select Sanitation Specialist / Crew *
              </label>
              {loadingWorkers ? (
                <div className="py-4 flex items-center justify-center text-xs text-slate-400">
                  <LoadingSpinner size="sm" text="Loading registered workers..." />
                </div>
              ) : workers.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs text-center">
                  No registered municipal workers found in system.
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {workers.map((w) => {
                    const isSelected = selectedWorkerId === w.id;
                    return (
                      <div
                        key={w.id}
                        onClick={() => setSelectedWorkerId(w.id)}
                        className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between ${
                          isSelected
                            ? 'bg-teal-500/15 border-teal-500/60 text-white shadow-xs'
                            : 'bg-slate-800/60 border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="font-semibold flex items-center gap-1.5 text-white">
                            <Truck className={`w-3.5 h-3.5 ${isSelected ? 'text-teal-400' : 'text-slate-400'}`} />
                            <span>{w.full_name || 'Sanitation Worker'}</span>
                          </div>
                          <div className="text-3xs text-slate-400 flex items-center gap-2">
                            <span>{w.email}</span>
                            {w.ward && <span>&bull; {w.ward}</span>}
                          </div>
                        </div>

                        <span className={`text-3xs font-semibold px-2 py-0.5 rounded-full border ${
                          w.active_tasks_count > 3
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            : 'bg-teal-500/15 text-teal-300 border-teal-500/30'
                        }`}>
                          {w.active_tasks_count} Active {w.active_tasks_count === 1 ? 'Task' : 'Tasks'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Assignment Notes */}
            <div>
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                Operational Dispatch Notes (Optional)
              </label>
              <textarea
                value={assignmentNotes}
                onChange={(e) => setAssignmentNotes(e.target.value)}
                placeholder="E.g., High priority cleanup required near school gate. Bring heavy container compactor."
                rows={3}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-700 bg-slate-800 text-white placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
              />
            </div>

            {/* Actions */}
            <div className="pt-2 flex justify-end gap-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isAssigning || !selectedWorkerId || workers.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-500 text-white shadow-md disabled:opacity-50 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isAssigning ? 'Assigning...' : (selectedReport.assigned_to ? 'Confirm Reassignment' : 'Assign Report')}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Status Update / Dispatch Modal */}
      {selectedReport && (
        <Modal
          isOpen={statusModalOpen}
          onClose={() => setStatusModalOpen(false)}
          title={`Update Ticket Status`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleUpdateStatusSubmit} className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
              <span className="text-slate-400 block text-3xs uppercase font-bold">Ticket Subject</span>
              <span className="font-semibold text-white truncate block">{selectedReport.title}</span>
              <span className="font-mono text-3xs text-emerald-400 mt-0.5 block">{selectedReport.id}</span>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                New Lifecycle Status *
              </label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-700 bg-slate-800 text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
              >
                <option value="submitted">Submitted (Received)</option>
                <option value="acknowledged">Acknowledged (Under Review)</option>
                <option value="assigned">Assigned (Crew Dispatched)</option>
                <option value="in_progress">In Progress (Field Operations Active)</option>
                <option value="resolved">Resolved (Clearing Complete)</option>
                <option value="rejected">Rejected (Invalid Report)</option>
              </select>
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
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md disabled:opacity-50"
              >
                {isUpdating ? 'Saving...' : 'Apply Status Update'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
