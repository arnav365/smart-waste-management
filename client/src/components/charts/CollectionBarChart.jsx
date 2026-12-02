import React from 'react';
import './ChartSetup';
import { Bar } from 'react-chartjs-2';

export default function CollectionBarChart({ data, title = 'Fleet Efficiency by Sector' }) {
  const chartData = data || {
    labels: ['Sector 1', 'Sector 2', 'Sector 3', 'Sector 4', 'Sector 5', 'Sector 6'],
    datasets: [
      {
        label: 'Emptied Bins',
        data: [45, 52, 38, 64, 48, 59],
        backgroundColor: '#0d9488',
        borderRadius: 6
      },
      {
        label: 'Pending Bins',
        data: [5, 8, 3, 12, 6, 4],
        backgroundColor: '#f59e0b',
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
          font: { size: 12 }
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
        ticks: { color: '#94a3b8', font: { size: 11 } },
        beginAtZero: true
      }
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
      <div className="mb-4">
        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</h4>
        <span className="text-2xs text-slate-400">Sector-wise completion rate</span>
      </div>
      <div className="h-64">
        <Bar data={chartData} options={options} />
      </div>
    </div>
  );
}

