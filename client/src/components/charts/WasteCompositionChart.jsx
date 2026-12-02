import React from 'react';
import './ChartSetup';
import { Doughnut } from 'react-chartjs-2';

export default function WasteCompositionChart({ data, title = 'Waste Segregation Breakdown' }) {
  const chartData = data || {
    labels: ['Organic Waste', 'Recyclables', 'General Waste', 'E-Waste / Hazardous'],
    datasets: [
      {
        data: [42, 28, 22, 8],
        backgroundColor: [
          '#10b981', // emerald
          '#06b6d4', // cyan
          '#64748b', // slate
          '#f59e0b'  // amber
        ],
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
          padding: 14
        }
      },
      tooltip: {
        backgroundColor: '#0f172a',
        titleColor: '#f8fafc',
        bodyColor: '#e2e8f0',
        borderColor: '#334155',
        borderWidth: 1,
        callbacks: {
          label: (ctx) => ` ${ctx.label}: ${ctx.raw}%`
        }
      }
    },
    cutout: '72%'
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
      <div className="mb-4">
        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</h4>
        <span className="text-2xs text-slate-400">Preview metrics (segregation efficiency by category)</span>
      </div>
      <div className="h-64 flex items-center justify-center">
        <Doughnut data={chartData} options={options} />
      </div>
    </div>
  );
}

