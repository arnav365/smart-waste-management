import React from 'react';
import { Truck, CheckCircle2, Fuel } from 'lucide-react';
import DataTable from '../../components/common/DataTable';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import { DEMO_COLLECTIONS_HISTORY } from '../../data/demoData';

export default function CollectionHistoryPage() {
  const columns = [
    {
      header: 'Run ID',
      key: 'id',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-teal-400">
          {row.id}
        </span>
      )
    },
    {
      header: 'Date',
      key: 'date',
      render: (row) => (
        <span className="text-xs font-mono text-slate-300">
          {row.date}
        </span>
      )
    },
    {
      header: 'Assigned Route',
      key: 'route',
      render: (row) => (
        <span className="font-medium text-slate-100 text-xs">
          {row.route}
        </span>
      )
    },
    {
      header: 'Tons Collected',
      key: 'tonsCollected',
      render: (row) => (
        <span className="font-bold text-xs text-emerald-400">
          {row.tonsCollected}
        </span>
      )
    },
    {
      header: 'Bins Emptied',
      key: 'binsEmptied',
      render: (row) => (
        <span className="text-xs text-slate-300 font-mono">
          {row.binsEmptied} bins
        </span>
      )
    },
    {
      header: 'Route Efficiency',
      key: 'fuelEfficiency',
      render: (row) => (
        <span className="text-xs font-semibold text-teal-300">
          {row.fuelEfficiency}
        </span>
      )
    },
    {
      header: 'Audit Status',
      key: 'status',
      render: (row) => <StatusBadge status={row.status} size="sm" />
    }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">
          Historical Collection Logs
        </h1>
        <p className="text-xs text-slate-400">
          Audited records of completed vehicle routes, emptied bin counts, and gross tonnage
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Past 7 Days Tonnage"
          value="11.2 Tons"
          icon={Truck}
          description="Across 3 municipal sectors"
        />
        <StatCard
          title="Total Receptacles Cleared"
          value="84 Bins"
          icon={CheckCircle2}
          description="Zero missed priority checkpoints"
        />
        <StatCard
          title="Average Fleet Efficiency"
          value="92.0%"
          icon={Fuel}
          description="Optimal fuel and route adherence"
        />
      </div>

      <DataTable
        columns={columns}
        data={DEMO_COLLECTIONS_HISTORY}
        searchKey="route"
        searchPlaceholder="Filter history by route name..."
      />
    </div>
  );
}
