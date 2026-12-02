import React from 'react';
import './ChartSetup';
import { Bar } from 'react-chartjs-2';

export default function WardAnalyticsChart({
  wardBreakdown = [],
  title = 'Grievance Density & Resolution by Municipal Ward'
}) {
  const hasData = wardBreakdown.length > 0;

  // Take top 8 wards by volume
  const topWards = wardBreakdown.slice(0, 8);

  const labels = hasData
    ? topWards.map((w) => w.ward)
    : ['No Ward Data'];

  const resolvedData = hasData
    ? topWards.map((w) => w.resolved)
    : [0];

  const unresolvedData = hasData
    ? topWards.map((w) => w.unresolved)
    : [0];

  const chartData = {
    labels,
    datasets: [
      {
        label: 'Resolved Grievances',
        data: resolvedData,
        backgroundColor: '#10b981', // emerald
        borderRadius: 6
      },
      {
        label: 'Unresolved / Active',
        data: unresolvedData,
        backgroundColor: '#f59e0b', // amber
        borderRadius: 6
      }
    ]
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          boxWidth: 12,
          usePointStyle: true,
          color: '#94a3b8',
          font: { size: 11 }
        }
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
      x: {
        grid: { display: false },
        ticks: { color: '#94a3b8', font: { size: 11 } }
      },
      y: {
        grid: { color: 'rgba(148, 163, 184, 0.08)' },
        ticks: { color: '#94a3b8', font: { size: 11 }, precision: 0 },
        beginAtZero: true
      }
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xs flex flex-col h-full">
      <div className="mb-4 pb-3 border-b border-slate-800">
        <h4 className="text-base font-bold text-white tracking-tight">{title}</h4>
        <span className="text-2xs text-slate-400">
          Distribution of resolved vs pending backlog across municipal administrative sectors
        </span>
      </div>
      <div className="flex-1 min-h-[260px] relative">
        <Bar data={chartData} options={options} />
        {!hasData && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="text-xs text-slate-500 font-medium">No ward records found</span>
          </div>
        )}
      </div>
    </div>
  );
}
