import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Eye,
  MapPin,
  AlertCircle,
  Calendar,
  Layers,
  Image as ImageIcon
} from 'lucide-react';
import DataTable from '../components/common/DataTable';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import SearchBar from '../components/common/SearchBar';
import EmptyState from '../components/common/EmptyState';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { getMyWasteReports } from '../services/api';
import { getReportImageUrl } from '../services/storage';

const STATUS_STEPS = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'acknowledged', label: 'Acknowledged' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' }
];

function StatusTimeline({ currentStatus }) {
  const isRejected = currentStatus === 'rejected';

  if (isRejected) {
    return (
      <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
        <span>Grievance Rejected / Marked Invalid by Municipal Dispatch</span>
      </div>
    );
  }

  const currentIndex = STATUS_STEPS.findIndex((s) => s.key === currentStatus);

  return (
    <div className="space-y-2">
      <span className="text-3xs font-bold uppercase tracking-wider text-slate-400 block">
        Resolution Lifecycle
      </span>
      <div className="flex items-center justify-between relative">
        <div className="absolute left-2 right-2 top-3 h-0.5 bg-slate-800 -z-0" />
        {STATUS_STEPS.map((step, idx) => {
          const isPassed = idx <= currentIndex;
          const isCurrent = idx === currentIndex;

          return (
            <div key={step.key} className="flex flex-col items-center relative z-10">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-3xs font-bold transition-all ${
                  isPassed
                    ? 'bg-emerald-600 text-white ring-2 ring-emerald-400/50'
                    : 'bg-slate-800 text-slate-500 border border-slate-700'
                }`}
              >
                {isPassed ? '✓' : idx + 1}
              </div>
              <span
                className={`text-3xs mt-1 text-center font-medium ${
                  isCurrent
                    ? 'text-emerald-400 font-bold'
                    : isPassed
                    ? 'text-slate-300'
                    : 'text-slate-600'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function MyReportsPage() {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [selectedReport, setSelectedReport] = useState(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getMyWasteReports();
      if (res.ok) {
        setReports(res.data?.reports || []);
      } else {
        setError(res.error || 'Failed to load your waste reports.');
      }
    } catch (err) {
      console.error('Fetch my reports error:', err);
      setError(err.message || 'Unable to connect to database.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleOpenDetail = (report) => {
    setSelectedReport(report);
    setDetailModalOpen(true);
  };

  const filteredReports = useMemo(() => {
    return reports.filter((item) => {
      if (statusFilter !== 'ALL' && item.status.toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }
      if (categoryFilter !== 'ALL' && item.waste_category !== categoryFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesTitle = item.title.toLowerCase().includes(query);
        const matchesAddress = (item.location_address || '').toLowerCase().includes(query);
        const matchesId = item.id.toLowerCase().includes(query);
        if (!matchesTitle && !matchesAddress && !matchesId) return false;
      }
      return true;
    });
  }, [reports, statusFilter, categoryFilter, searchQuery]);

  const columns = [
    {
      header: 'Report ID',
      key: 'id',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-emerald-400">
          {row.id.substring(0, 8)}...
        </span>
      )
    },
    {
      header: 'Issue & Location',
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
      header: 'Evidence',
      render: (row) => {
        if (!row.image_path) {
          return <span className="text-3xs text-slate-500 italic">No photo</span>;
        }
        const imgUrl = getReportImageUrl(row.image_path);
        return (
          <div className="flex items-center gap-1.5">
            {imgUrl ? (
              <img
                src={imgUrl}
                alt="Evidence thumbnail"
                className="w-8 h-8 rounded-lg object-cover border border-slate-700 shadow-xs"
              />
            ) : (
              <ImageIcon className="w-4 h-4 text-slate-400" />
            )}
            <span className="text-3xs text-emerald-400 font-medium">Photo attached</span>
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
      header: 'Submitted At',
      render: (row) => (
        <span className="text-xs text-slate-400 font-mono">
          {new Date(row.created_at).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
          })}
        </span>
      )
    },
    {
      header: 'Actions',
      render: (row) => (
        <button
          onClick={() => handleOpenDetail(row)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5 text-emerald-400" />
          <span>Inspect</span>
        </button>
      )
    }
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            My Waste Reports
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Real-time track record of your submitted municipal waste complaints and resolution milestones
          </p>
        </div>

        <Link
          to="/report"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950 transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Log New Report</span>
        </Link>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="w-full md:max-w-md">
          <SearchBar
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onClear={() => setSearchQuery('')}
            placeholder="Search your reports by title, landmark or ticket ID..."
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Status Filter */}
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

          {/* Category Filter */}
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

          <button
            onClick={fetchReports}
            className="px-3 py-2 text-xs rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-colors cursor-pointer"
            title="Refresh database records"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="min-h-[40vh] flex items-center justify-center">
          <LoadingSpinner text="Retrieving your filed reports from database..." size="lg" />
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
          <h3 className="text-base font-bold text-white">Database Retrieval Error</h3>
          <p className="text-xs text-rose-300">{error}</p>
          <button
            onClick={fetchReports}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white"
          >
            Retry Connection
          </button>
        </div>
      ) : filteredReports.length === 0 ? (
        <EmptyState
          title={searchQuery || statusFilter !== 'ALL' || categoryFilter !== 'ALL' ? 'No Matching Reports Found' : 'No Waste Grievances Filed Yet'}
          description={
            searchQuery || statusFilter !== 'ALL' || categoryFilter !== 'ALL'
              ? 'Try adjusting your search criteria or resetting the category and status filters.'
              : 'You have not submitted any waste collection reports yet. Help keep the city clean by lodging an issue.'
          }
          actionLabel="Report New Waste Issue"
          onAction={() => window.location.href = '/report'}
        />
      ) : (
        <DataTable
          columns={columns}
          data={filteredReports}
          pageSize={8}
          searchPlaceholder="Filter listed table rows..."
        />
      )}

      {/* Report Detail Modal */}
      {selectedReport && (
        <Modal
          isOpen={detailModalOpen}
          onClose={() => setDetailModalOpen(false)}
          title={`Waste Grievance Details`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-6 text-sm">
            {/* Header / ID Badge */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-800 gap-2">
              <div>
                <span className="text-3xs uppercase font-bold text-slate-400">Database Ticket UUID</span>
                <div className="font-mono text-xs text-emerald-400 font-bold select-all">
                  {selectedReport.id}
                </div>
              </div>
              <StatusBadge status={selectedReport.status} />
            </div>

            {/* Lifecycle Timeline */}
            <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
              <StatusTimeline currentStatus={selectedReport.status} />
            </div>

            {/* Overview Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-800 space-y-1">
                <span className="text-3xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Layers className="w-3 h-3 text-emerald-400" /> Waste Category
                </span>
                <span className="text-sm font-semibold text-white block">
                  {selectedReport.waste_category}
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-800 space-y-1">
                <span className="text-3xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-emerald-400" /> Logged Timestamp
                </span>
                <span className="text-xs font-mono text-white block">
                  {new Date(selectedReport.created_at).toLocaleString()}
                </span>
              </div>
            </div>

            {/* Title & Description */}
            <div className="space-y-1.5">
              <span className="text-3xs font-bold uppercase tracking-wider text-slate-400">Issue Title</span>
              <h3 className="text-base font-bold text-white">{selectedReport.title}</h3>
              <p className="text-xs text-slate-300 leading-relaxed bg-slate-800/50 p-3 rounded-xl border border-slate-800">
                {selectedReport.description}
              </p>
            </div>

            {/* Location & GPS */}
            <div className="space-y-1.5">
              <span className="text-3xs font-bold uppercase tracking-wider text-slate-400">Location &amp; Coordinates</span>
              <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-800 text-xs space-y-1 text-slate-300">
                <div className="flex items-center gap-1.5 font-medium text-white">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{selectedReport.location_address} &bull; {selectedReport.ward}</span>
                </div>
                <div className="font-mono text-3xs text-emerald-400">
                  GPS: {selectedReport.latitude}, {selectedReport.longitude}
                </div>
              </div>
            </div>

            {/* Evidence Image Preview */}
            {selectedReport.image_path && (
              <div className="space-y-1.5">
                <span className="text-3xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5 text-emerald-400" /> Uploaded Photographic Evidence
                </span>
                <div className="rounded-2xl overflow-hidden border border-slate-700 bg-slate-950">
                  <img
                    src={getReportImageUrl(selectedReport.image_path)}
                    alt="Report evidence full preview"
                    className="w-full max-h-72 object-contain bg-slate-950"
                  />
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
