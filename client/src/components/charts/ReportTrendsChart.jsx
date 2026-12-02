import React from 'react';
import './ChartSetup';
import { Line } from 'react-chartjs-2';

export default function ReportTrendsChart({
  trends = { daily: [], weekly: [], monthly: [] },
  period = 'daily',
  onPeriodChange = () => {},
  title = 'Grievance Volume & Resolution Trends'
}) {
  const currentSeries = trends[period] || [];
  const hasData = currentSeries.length > 0;

  const labels = hasData
    ? currentSeries.map((item) => item.label || item.date || item.week || item.month)
    : ['No Data'];

  const totalReportsData = hasData
    ? currentSeries.map((item) => item.total)
    : [0];

  const resolvedReportsData = hasData
    ? currentSeries.map((item) => item.resolved)
    : [0];

  const chartData = {
    labels,
    datasets: [
      {
        label: 'Total Lodged Grievances',
        data: totalReportsData,
        borderColor: '#06b6d4', // cyan
        backgroundColor: 'rgba(6, 182, 212, 0.12)',
        fill: true,
        tension: 0.35,
        pointBackgroundColor: '#06b6d4',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 2,
        pointRadius: 4
      },
      {
        label: 'Resolved Grievances',
        data: resolvedReportsData,
        borderColor: '#10b981', // emerald
        backgroundColor: 'rgba(16, 185, 129, 0.12)',
        fill: true,
        tension: 0.35,
        pointBackgroundColor: '#10b981',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 2,
        pointRadius: 4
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
        borderWidth: 1,
        padding: 10
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(148, 163, 184, 0.08)' },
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-800">
        <div>
          <h4 className="text-base font-bold text-white tracking-tight">{title}</h4>
          <span className="text-2xs text-slate-400">
            Chronological report intake and clearance tracking over time
          </span>
        </div>

        {/* Daily / Weekly / Monthly Switcher */}
        <div className="inline-flex items-center rounded-xl bg-slate-950 p-1 border border-slate-800 self-start sm:self-auto">
          {['daily', 'weekly', 'monthly'].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onPeriodChange(p)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                period === p
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-[260px] relative">
        <Line data={chartData} options={options} />
        {!hasData && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="text-xs text-slate-500 font-medium">No chronological activity recorded</span>
          </div>
        )}
      </div>
    </div>
  );
}
