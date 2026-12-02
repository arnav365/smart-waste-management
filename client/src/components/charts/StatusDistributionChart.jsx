import React from 'react';
import './ChartSetup';
import { Doughnut } from 'react-chartjs-2';

const STATUS_CONFIG = {
  submitted: { label: 'Submitted', color: '#f59e0b' },      // amber
  acknowledged: { label: 'Acknowledged', color: '#3b82f6' },// blue
  assigned: { label: 'Assigned', color: '#8b5cf6' },        // purple
  in_progress: { label: 'In Progress', color: '#06b6d4' },  // cyan
  resolved: { label: 'Resolved', color: '#10b981' },        // emerald
  rejected: { label: 'Rejected', color: '#f43f5e' }         // rose
};

export default function StatusDistributionChart({
  statusBreakdown = [],
  title = 'Grievance Lifecycle Distribution'
}) {
  const hasData = statusBreakdown.some((s) => s.count > 0);

  const activeStatuses = hasData
    ? statusBreakdown.filter((s) => s.count > 0)
    : [];

  const labels = hasData
    ? activeStatuses.map((s) => STATUS_CONFIG[s.status]?.label || s.status)
    : ['No Reports'];

  const dataValues = hasData
    ? activeStatuses.map((s) => s.count)
    : [1];

  const bgColors = hasData
    ? activeStatuses.map((s) => STATUS_CONFIG[s.status]?.color || '#64748b')
    : ['#334155'];

  const chartData = {
    labels,
    datasets: [
      {
        data: dataValues,
        backgroundColor: bgColors,
        borderColor: '#0f172a',
        borderWidth: 2,
        hoverOffset: 4
      }
    ]
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          boxWidth: 10,
          usePointStyle: true,
          color: '#94a3b8',
          font: { size: 11 },
          padding: 10
        }
      },
      tooltip: {
        backgroundColor: '#0f172a',
        titleColor: '#f8fafc',
        bodyColor: '#e2e8f0',
        borderColor: '#334155',
        borderWidth: 1,
        callbacks: {
          label: (ctx) => {
            if (!hasData) return ' No reports logged';
            const val = ctx.raw;
            const total = dataValues.reduce((a, b) => a + b, 0);
            const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
            return ` ${ctx.label}: ${val} (${pct}%)`;
          }
        }
      }
    },
    cutout: '68%'
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xs flex flex-col h-full">
      <div className="mb-3">
        <h4 className="text-sm font-bold text-white tracking-tight">{title}</h4>
        <span className="text-2xs text-slate-400">Current state across redressal lifecycle stages</span>
      </div>
      <div className="flex-1 min-h-[240px] flex items-center justify-center relative">
        <Doughnut data={chartData} options={options} />
        {!hasData && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="text-2xs text-slate-500 font-medium">No reports recorded</span>
          </div>
        )}
      </div>
    </div>
  );
}
