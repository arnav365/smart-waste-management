import React from 'react';

export default function ChartCard({
  title,
  subtitle,
  badge,
  badgeType = 'positive',
  children,
  action,
  period,
  onPeriodChange,
  periodOptions = ['Last 7 Days', 'Last 30 Days', 'Year to Date']
}) {
  return (
    <div className="bg-slate-900/90 backdrop-blur-xs border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs hover:border-slate-700/80 transition-all flex flex-col justify-between">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-white tracking-tight">{title}</h3>
            {badge && (
              <span
                className={`text-2xs font-semibold px-2 py-0.5 rounded-full ${
                  badgeType === 'positive'
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : badgeType === 'negative'
                    ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    : 'bg-slate-800 text-slate-300 border border-slate-700'
                }`}
              >
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {onPeriodChange && (
            <select
              value={period}
              onChange={(e) => onPeriodChange(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 focus:outline-hidden focus:ring-1 focus:ring-emerald-500/50 cursor-pointer"
            >
              {periodOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          )}
          {action}
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="flex-1 min-h-[220px]">
        {children}
      </div>
    </div>
  );
}

