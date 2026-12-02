import React from 'react';
import { Trash2, ShieldCheck, Heart } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-slate-900 border-t border-slate-800 text-slate-400 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center gap-2 text-white font-bold text-base">
              <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                <Trash2 className="w-4 h-4" />
              </div>
              <span>SmartWaste</span>
            </div>
            <p className="text-slate-400 leading-relaxed text-xs">
              Municipal intelligence, route optimization, and citizen participation platform.
            </p>
          </div>

          <div>
            <h5 className="font-semibold text-slate-200 uppercase tracking-wider text-2xs mb-3">
              Portals
            </h5>
            <ul className="space-y-2">
              <li><Link to="/resident" className="hover:text-emerald-400 transition-colors">Resident Portal</Link></li>
              <li><Link to="/worker" className="hover:text-emerald-400 transition-colors">Collection Crew</Link></li>
              <li><Link to="/admin" className="hover:text-emerald-400 transition-colors">Municipal Administration</Link></li>
              <li><Link to="/resident/report" className="hover:text-emerald-400 transition-colors">Report an Issue</Link></li>
            </ul>
          </div>

          <div>
            <h5 className="font-semibold text-slate-200 uppercase tracking-wider text-2xs mb-3">
              Platform
            </h5>
            <ul className="space-y-2">
              <li><Link to="/about" className="hover:text-emerald-400 transition-colors">About SmartWaste</Link></li>
              <li><Link to="/status" className="hover:text-emerald-400 transition-colors">System Diagnostics</Link></li>
              <li><Link to="/login" className="hover:text-emerald-400 transition-colors">Sign In</Link></li>
              <li><Link to="/register" className="hover:text-emerald-400 transition-colors">Citizen Registration</Link></li>
            </ul>
          </div>

          <div>
            <h5 className="font-semibold text-slate-200 uppercase tracking-wider text-2xs mb-3">
              Security &amp; Compliance
            </h5>
            <div className="flex items-start gap-2 text-slate-400 text-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>Row Level Security (RLS) enabled across public registries. Zero AWS reliance.</span>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-slate-500 text-3xs">
          <span>&copy; {new Date().getFullYear()} SmartWaste Municipal Technologies. All rights reserved.</span>
          <span className="flex items-center gap-1">
            Engineered for cleaner, sustainable cities with <Heart className="w-3 h-3 text-rose-500 inline" />
          </span>
        </div>
      </div>
    </footer>
  );
}

