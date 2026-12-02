import React from 'react';
import { Link } from 'react-router-dom';
import { Eye } from 'lucide-react';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import { DEMO_TASKS } from '../../data/demoData';

export default function AssignedTasksPage() {
  const columns = [
    {
      header: 'Task ID',
      key: 'id',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-teal-400">
          {row.id}
        </span>
      )
    },
    {
      header: 'Route & Zone',
      render: (row) => (
        <div>
          <div className="font-semibold text-slate-100">{row.title}</div>
          <div className="text-2xs text-slate-400">{row.zone}</div>
        </div>
      )
    },
    {
      header: 'Stops & Clearance',
      render: (row) => (
        <span className="text-xs text-slate-200 font-mono">
          {row.completedBins} / {row.binsCount} bins
        </span>
      )
    },
    {
      header: 'Assigned Truck',
      key: 'assignedTruck',
      render: (row) => (
        <span className="text-xs text-slate-300">
          {row.assignedTruck}
        </span>
      )
    },
    {
      header: 'Priority',
      key: 'priority',
      render: (row) => <StatusBadge status={row.priority} size="sm" />
    },
    {
      header: 'Status',
      key: 'status',
      render: (row) => <StatusBadge status={row.status} size="sm" />
    },
    {
      header: 'Actions',
      render: (row) => (
        <Link
          to={`/worker/tasks/${row.id}`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-teal-400 transition-colors"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>View Route</span>
        </Link>
      )
    }
  ];

  const filterOptions = [
    { label: 'In Progress', value: 'In Progress' },
    { label: 'Pending', value: 'Pending' },
    { label: 'Completed', value: 'Completed' }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">
          Assigned Collection Routes
        </h1>
        <p className="text-xs text-slate-400">
          Daily collection schedules and prioritized municipal clearance tasks
        </p>
      </div>

      <DataTable
        columns={columns}
        data={DEMO_TASKS}
        searchKey="title"
        searchPlaceholder="Search routes by title or zone..."
        filterKey="status"
        filterOptions={filterOptions}
      />
    </div>
  );
}
