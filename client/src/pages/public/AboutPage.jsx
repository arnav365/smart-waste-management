import React from 'react';
import { Cpu, Leaf, Database, Lock, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
      {/* Title */}
      <div className="text-center space-y-4">
        <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-full">
          Mission &amp; Architecture
        </span>
        <h1 className="text-4xl font-extrabold text-white tracking-tight">
          About SmartWaste Platform
        </h1>
        <p className="text-base text-slate-400 max-w-2xl mx-auto">
          Modernizing civic sanitation through open standards, real-time IoT sensors, and transparent municipal governance.
        </p>
      </div>

      {/* 4 Core Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
          <div className="p-3 w-fit rounded-xl bg-emerald-500/10 text-emerald-400">
            <Cpu className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-white">IoT Ultrasonic Telemetry</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            Smart sensors mounted on community and commercial receptacles measure fill percentages, internal temperature, and battery health every 15 minutes, cutting unnecessary collection runs by 35%.
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
          <div className="p-3 w-fit rounded-xl bg-teal-500/10 text-teal-400">
            <Leaf className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-white">Dynamic Route Optimization</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            Collection schedules dynamically compute shortest-path routes based on actual fill thresholds (&ge; 80%) rather than static timetable sweeps, reducing municipal fuel emissions.
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
          <div className="p-3 w-fit rounded-xl bg-cyan-500/10 text-cyan-400">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-white">Row Level Security (RLS)</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            Every database table enforces strict PostgreSQL Row Level Security. Citizens can only access their own reported records, field crews view their assigned routes, and sensitive credentials stay server-side.
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
          <div className="p-3 w-fit rounded-xl bg-emerald-500/10 text-emerald-400">
            <Database className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-white">Sovereign Architecture</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            Built without proprietary cloud lock-in (no AWS dependencies). Powered by Node.js ES Modules, standard Express REST APIs, Supabase PostgreSQL, and open Leaflet mapping.
          </p>
        </div>
      </div>

      {/* Citizen Grievance Lifecycle */}
      <section className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 space-y-6">
        <h2 className="text-2xl font-bold text-white tracking-tight">
          How Grievance Redressal Works
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-6 text-sm">
          <div className="space-y-2">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center">
              1
            </div>
            <h4 className="font-semibold text-slate-200">Incident Report</h4>
            <p className="text-xs text-slate-400">
              Resident logs location, issue type, and photo evidence via web portal.
            </p>
          </div>

          <div className="space-y-2">
            <div className="w-8 h-8 rounded-full bg-teal-500/20 text-teal-400 font-bold flex items-center justify-center">
              2
            </div>
            <h4 className="font-semibold text-slate-200">Auto-Dispatch</h4>
            <p className="text-xs text-slate-400">
              System flags nearest collection unit and integrates into active route.
            </p>
          </div>

          <div className="space-y-2">
            <div className="w-8 h-8 rounded-full bg-cyan-500/20 text-cyan-400 font-bold flex items-center justify-center">
              3
            </div>
            <h4 className="font-semibold text-slate-200">Field Clearance</h4>
            <p className="text-xs text-slate-400">
              Sanitation worker empties bin or clears debris and marks status completed.
            </p>
          </div>

          <div className="space-y-2">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center">
              4
            </div>
            <h4 className="font-semibold text-slate-200">Resolution Verification</h4>
            <p className="text-xs text-slate-400">
              Resident receives notification and confirms closure with citizen rating.
            </p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <div className="text-center pt-6 space-y-4">
        <h3 className="text-xl font-bold text-white">Ready to report an issue or explore portals?</h3>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/resident/report"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
          >
            <span>Report a Grievance</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/status"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
          >
            <span>System Diagnostics</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
