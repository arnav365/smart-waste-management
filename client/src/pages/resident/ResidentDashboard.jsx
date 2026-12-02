import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Clock,
  CheckCircle2,
  Calendar,
  ArrowRight,
  Leaf
} from 'lucide-react';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import { DEMO_COMPLAINTS } from '../../data/demoData';

export default function ResidentDashboard() {
  const residentComplaints = DEMO_COMPLAINTS.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome */}
      <div className="bg-gradient-to-r from-emerald-950/60 to-slate-900 border border-emerald-900/50 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <span className="text-2xs font-semibold uppercase tracking-widest text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
            Citizen Ward 12 &bull; Indiranagar
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Welcome back, Anita
          </h1>
          <p className="text-sm text-slate-300 max-w-xl">
            Keep your neighborhood clean. Your next scheduled collection is <strong>Dry Waste Pickup</strong> tomorrow morning at 08:30 AM.
          </p>
        </div>

        <Link
          to="/resident/report"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950 transition-colors shrink-0 cursor-pointer"
        >
          <AlertCircle className="w-4 h-4" />
          <span>Report Waste Issue</span>
        </Link>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Grievances"
          value="1"
          change="In Progress"
          changeType="neutral"
          icon={Clock}
          description="Assigned to Route Unit Alpha"
        />
        <StatCard
          title="Resolved Cases"
          value="4"
          change="100% Verified"
          changeType="positive"
          icon={CheckCircle2}
          description="Average resolution time: 4.2h"
        />
        <StatCard
          title="Next Pickup"
          value="Tomorrow"
          change="08:30 AM"
          changeType="positive"
          icon={Calendar}
          description="Recyclable Paper & Plastics"
        />
        <StatCard
          title="Eco Segregation Score"
          value="92 / 100"
          change="Top 10%"
          changeType="positive"
          icon={Leaf}
          description="Consistent waste segregation"
        />
      </div>

      {/* Active Complaints & Schedule Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Grievances List */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                My Reported Complaints
              </h3>
              <p className="text-xs text-slate-400">
                Live resolution tracking of logged sanitation issues
              </p>
            </div>
            <Link
              to="/resident/complaints"
              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {residentComplaints.map((item) => (
              <div key={item.id} className="py-3.5 first:pt-1 last:pb-1 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-semibold text-slate-400">{item.id}</span>
                    <StatusBadge status={item.status} size="sm" />
                  </div>
                  <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 leading-snug">
                    {item.title}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {item.address} &bull; Logged {item.createdAt}
                  </p>
                </div>

                <Link
                  to={`/resident/complaints/${item.id}`}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-300 transition-colors shrink-0"
                >
                  Details
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Weekly Ward Schedule */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Ward 12 Collection Schedule
            </h3>
            <p className="text-xs text-slate-400">
              Municipal timetable for segregated doorstep pickup
            </p>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">Mon, Wed, Fri</span>
                <span className="text-slate-400">Wet &amp; Organic Compost</span>
              </div>
              <span className="text-2xs font-semibold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                07:00 AM
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">Tue, Thu, Sat</span>
                <span className="text-slate-400">Dry Recyclables &amp; Paper</span>
              </div>
              <span className="text-2xs font-semibold px-2 py-0.5 rounded bg-teal-500/10 text-teal-400 border border-teal-500/30">
                08:30 AM
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">First Sunday / Month</span>
                <span className="text-slate-400">Domestic Hazardous &amp; E-Waste</span>
              </div>
              <span className="text-2xs font-semibold px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/30">
                10:00 AM
              </span>
            </div>
          </div>

          <div className="pt-2">
            <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-900/40 text-emerald-300 text-xs">
              <strong>Need a bulk pickup?</strong> Furniture and construction debris require special clearance orders.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
