import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  Users,
  CheckCircle2,
  Truck,
  BarChart3,
  Activity,
  Leaf,
  Sparkles,
  Cpu,
  RotateCcw
} from 'lucide-react';
import { DEMO_ENVIRONMENTAL_IMPACT } from '../../data/demoData';

export default function LandingPage() {
  return (
    <div className="space-y-20 pb-16">
      {/* Hero Section */}
      <section className="relative pt-16 sm:pt-24 pb-14 overflow-hidden border-b border-slate-800">
        <div className="absolute inset-0 bg-radial from-emerald-500/15 via-slate-950/60 to-transparent pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shadow-xs">
            <Activity className="w-3.5 h-3.5 animate-pulse" />
            <span>Intelligent Municipal Waste Management System</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-tight sm:leading-none">
            Transforming Urban Sanitation with <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400">IoT Intelligence</span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            SmartWaste empowers cities with real-time bin telemetry, automated shortest-path route dispatching, and rapid citizen grievance redressal built on sovereign PostgreSQL architecture.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link
              to="/report"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-base font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xl shadow-emerald-950 transition-all cursor-pointer hover:scale-[1.02]"
            >
              <span>Report Waste Grievance</span>
              <ArrowRight className="w-5 h-5" />
            </Link>

            <Link
              to="/dashboard"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-base font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all cursor-pointer"
            >
              <span>Explore Dashboard</span>
            </Link>
          </div>

          {/* Quick Metrics Bar */}
          <div className="pt-10 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-xs">
              <div className="text-2xl font-black text-emerald-400">94.2%</div>
              <div className="text-xs text-slate-400 mt-0.5">Fleet Efficiency</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-xs">
              <div className="text-2xl font-black text-teal-400">&lt; 3.5 hrs</div>
              <div className="text-xs text-slate-400 mt-0.5">Average Resolution</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-xs">
              <div className="text-2xl font-black text-emerald-400">100%</div>
              <div className="text-xs text-slate-400 mt-0.5">Postgres RLS Security</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-xs">
              <div className="text-2xl font-black text-cyan-400">Zero AWS</div>
              <div className="text-xs text-slate-400 mt-0.5">Sovereign Architecture</div>
            </div>
          </div>
        </div>
      </section>

      {/* Environmental Impact Statistics Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Leaf className="w-3.5 h-3.5" />
            <span>Sustainability Impact</span>
          </div>
          <h2 className="text-3xl font-extrabold text-white tracking-tight">
            Measurable Environmental Outcomes
          </h2>
          <p className="text-slate-400 max-w-2xl mx-auto text-sm">
            Real impact metrics recorded across monitored municipal sectors this quarter.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="p-6 rounded-2xl bg-gradient-to-b from-emerald-950/40 to-slate-900 border border-emerald-800/30 space-y-2 shadow-xs">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Carbon Offset</span>
            <div className="text-3xl font-black text-white">{DEMO_ENVIRONMENTAL_IMPACT.co2OffsetTons} Tons</div>
            <p className="text-xs text-slate-400">CO₂ greenhouse gas emissions prevented through optimized collection routes.</p>
          </div>

          <div className="p-6 rounded-2xl bg-gradient-to-b from-teal-950/40 to-slate-900 border border-teal-800/30 space-y-2 shadow-xs">
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-400">Landfill Diversion</span>
            <div className="text-3xl font-black text-white">{DEMO_ENVIRONMENTAL_IMPACT.landfillDiversionRate}</div>
            <p className="text-xs text-slate-400">Solid waste diverted into segregated recycling and composting streams.</p>
          </div>

          <div className="p-6 rounded-2xl bg-gradient-to-b from-cyan-950/40 to-slate-900 border border-cyan-800/30 space-y-2 shadow-xs">
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">Plastics Recovered</span>
            <div className="text-3xl font-black text-white">{(DEMO_ENVIRONMENTAL_IMPACT.plasticRecycledKg / 1000).toFixed(1)}k kg</div>
            <p className="text-xs text-slate-400">Post-consumer plastics channeled to accredited regional upcycling facilities.</p>
          </div>

          <div className="p-6 rounded-2xl bg-gradient-to-b from-emerald-950/40 to-slate-900 border border-emerald-800/30 space-y-2 shadow-xs">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Fuel Conserved</span>
            <div className="text-3xl font-black text-white">{DEMO_ENVIRONMENTAL_IMPACT.cleanFuelSavedLitres.toLocaleString()} L</div>
            <p className="text-xs text-slate-400">Diesel saved through real-time skip fill threshold trip suppression.</p>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-teal-500/10 text-teal-400 border border-teal-500/20">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Workflow Overview</span>
          </div>
          <h2 className="text-3xl font-extrabold text-white tracking-tight">
            How SmartWaste Operates
          </h2>
          <p className="text-slate-400 max-w-2xl mx-auto text-sm">
            End-to-end municipal waste management engineered for clarity, speed, and environmental efficiency.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3 relative group hover:border-emerald-500/40 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold text-sm border border-emerald-500/20">
              01
            </div>
            <div className="flex items-center gap-2 text-white font-bold text-base">
              <Cpu className="w-4 h-4 text-emerald-400" />
              <span>IoT Telemetry</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Ultrasonic sensors measure fill levels in real time and trigger automatic alerts when receptacles reach &ge;80% capacity.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3 relative group hover:border-teal-500/40 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-400 flex items-center justify-center font-bold text-sm border border-teal-500/20">
              02
            </div>
            <div className="flex items-center gap-2 text-white font-bold text-base">
              <Users className="w-4 h-4 text-teal-400" />
              <span>Citizen Reports</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Residents log overflowing dumpsters, missed collection sweeps, or damaged bins with photographic proof and GPS coordinates.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3 relative group hover:border-cyan-500/40 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold text-sm border border-cyan-500/20">
              03
            </div>
            <div className="flex items-center gap-2 text-white font-bold text-base">
              <Truck className="w-4 h-4 text-cyan-400" />
              <span>Route Dispatch</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Collection trucks dynamically compute shortest-path collection sequences, prioritizing critical bins and emergency reports.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3 relative group hover:border-emerald-500/40 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold text-sm border border-emerald-500/20">
              04
            </div>
            <div className="flex items-center gap-2 text-white font-bold text-base">
              <RotateCcw className="w-4 h-4 text-emerald-400" />
              <span>Recovery &amp; Audit</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Waste is transported to recovery depots, tonnage is audited, and reporting citizens verify resolution with satisfaction ratings.
            </p>
          </div>
        </div>
      </section>

      {/* Feature Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-extrabold text-white tracking-tight">
            Integrated Municipal Operations Ecosystem
          </h2>
          <p className="text-slate-400 max-w-2xl mx-auto text-sm">
            Bridging citizen engagement, field collection fleets, and municipal oversight into a unified system.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Card 1: Citizen Engagement */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-7 space-y-4 hover:border-emerald-500/40 transition-colors shadow-xs">
            <div className="p-3 w-fit rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Citizen Portal</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Residents easily report overflowing dumpsters, missed collection rounds, or damaged bins with photographic proof and GPS tagging.
            </p>
            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                Live status tracking on reported complaints
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                Community segregation awareness tips
              </li>
            </ul>
            <div className="pt-2">
              <Link to="/resident" className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-400 hover:text-emerald-300">
                <span>Access Resident Hub</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Card 2: Field Fleet */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-7 space-y-4 hover:border-teal-500/40 transition-colors shadow-xs">
            <div className="p-3 w-fit rounded-xl bg-teal-500/10 border border-teal-500/30 text-teal-400">
              <Truck className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Fleet &amp; Field Ops</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Collection drivers and sanitation workers receive optimized route instructions and prioritized bin clearance orders.
            </p>
            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                Real-time critical bin fill prioritization
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                Verified task completion with one tap
              </li>
            </ul>
            <div className="pt-2">
              <Link to="/worker" className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-400 hover:text-teal-300">
                <span>View Crew Console</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Card 3: Municipal Administration */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-7 space-y-4 hover:border-cyan-500/40 transition-colors shadow-xs">
            <div className="p-3 w-fit rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <BarChart3 className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Admin Intelligence</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Comprehensive city-wide analytics, GIS heatmaps of sensor fill levels, and complaint resolution SLA tracking.
            </p>
            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                Interactive OpenStreetMap sensor telemetry
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                Automated fleet workload balancing
              </li>
            </ul>
            <div className="pt-2">
              <Link to="/admin" className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-400 hover:text-cyan-300">
                <span>Open Admin Portal</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Diagnostics Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-8 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950/40 border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
          <div className="space-y-1 text-center md:text-left">
            <div className="flex items-center justify-center md:justify-start gap-2 text-emerald-400 font-semibold text-sm">
              <ShieldCheck className="w-4 h-4" />
              <span>Full-Stack Foundation Verified</span>
            </div>
            <h3 className="text-xl font-bold text-white">System Diagnostics &amp; Health Hub</h3>
            <p className="text-slate-400 text-xs max-w-xl">
              Inspect live backend heartbeat, Supabase PostgreSQL latency, and Row Level Security validation directly from the diagnostics hub.
            </p>
          </div>

          <Link
            to="/status"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-all shrink-0 cursor-pointer shadow-lg shadow-emerald-950"
          >
            <Activity className="w-4 h-4" />
            <span>Open System Diagnostics</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
