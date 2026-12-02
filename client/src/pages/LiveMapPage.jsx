import React, { useState } from 'react';
import WasteMap from '../components/maps/WasteMap';
import { DEMO_BINS, DEMO_COMPLAINTS, DEMO_COLLECTION_CENTERS } from '../data/demoData';
import { MapPin, Trash2, AlertTriangle, Building2, Eye, EyeOff } from 'lucide-react';

export default function LiveMapPage() {
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [fillFilter, setFillFilter] = useState('ALL');
  const [showReports, setShowReports] = useState(true);
  const [showCenters, setShowCenters] = useState(true);

  const filteredBins = DEMO_BINS.filter((bin) => {
    if (selectedCategory !== 'ALL' && bin.category.toLowerCase() !== selectedCategory.toLowerCase()) {
      return false;
    }
    if (fillFilter === 'CRITICAL' && bin.fillLevel < 80) return false;
    if (fillFilter === 'WARNING' && (bin.fillLevel < 50 || bin.fillLevel >= 80)) return false;
    if (fillFilter === 'NORMAL' && bin.fillLevel >= 50) return false;
    return true;
  });

  const criticalCount = DEMO_BINS.filter((b) => b.fillLevel >= 80).length;

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-3xs font-bold uppercase tracking-widest text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
              GIS Telemetry
            </span>
            <span className="text-3xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              OpenStreetMap Layer
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Live Municipal Waste Map
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Geospatial tracking of ultrasonic fill sensors, citizen grievance sites, and material recovery depots
          </p>
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white focus:outline-hidden focus:ring-1 focus:ring-emerald-500/50 cursor-pointer"
          >
            <option value="ALL">All Waste Types</option>
            <option value="General Waste">General Waste</option>
            <option value="Organic">Organic Compost</option>
            <option value="Recyclables">Recyclables</option>
            <option value="E-Waste">E-Waste</option>
            <option value="Hazardous">Hazardous</option>
          </select>

          {/* Fill Threshold Filter */}
          <select
            value={fillFilter}
            onChange={(e) => setFillFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white focus:outline-hidden focus:ring-1 focus:ring-emerald-500/50 cursor-pointer"
          >
            <option value="ALL">All Fill Levels</option>
            <option value="CRITICAL">Critical (&ge; 80%)</option>
            <option value="WARNING">Warning (50–79%)</option>
            <option value="NORMAL">Normal (&lt; 50%)</option>
          </select>

          {/* Layer Toggles */}
          <button
            type="button"
            onClick={() => setShowReports(!showReports)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border font-semibold transition-colors cursor-pointer ${
              showReports
                ? 'bg-orange-500/10 text-orange-400 border-orange-500/30'
                : 'bg-slate-800/80 text-slate-400 border-slate-700'
            }`}
          >
            {showReports ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>Grievances</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCenters(!showCenters)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border font-semibold transition-colors cursor-pointer ${
              showCenters
                ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
                : 'bg-slate-800/80 text-slate-400 border-slate-700'
            }`}
          >
            {showCenters ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>Depots</span>
          </button>
        </div>
      </div>

      {/* Main Map Box */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-3 sm:p-4 shadow-2xl">
        <WasteMap
          bins={filteredBins}
          reports={DEMO_COMPLAINTS}
          centers={DEMO_COLLECTION_CENTERS}
          showReports={showReports}
          showCenters={showCenters}
          height="580px"
        />
      </div>

      {/* Sensor Status Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-3xs uppercase font-bold text-slate-400 block">Monitored Bins</span>
            <span className="text-xl font-extrabold text-white">{filteredBins.length} Active</span>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400">
            <Trash2 className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-3xs uppercase font-bold text-slate-400 block">Critical Fill (&ge;80%)</span>
            <span className="text-xl font-extrabold text-rose-400">{criticalCount} Flagged</span>
          </div>
          <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-3xs uppercase font-bold text-slate-400 block">Open Grievances</span>
            <span className="text-xl font-extrabold text-orange-400">{DEMO_COMPLAINTS.length} Sites</span>
          </div>
          <div className="p-2.5 rounded-xl bg-orange-500/10 text-orange-400">
            <MapPin className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-3xs uppercase font-bold text-slate-400 block">Recovery Facilities</span>
            <span className="text-xl font-extrabold text-cyan-400">{DEMO_COLLECTION_CENTERS.length} Depots</span>
          </div>
          <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400">
            <Building2 className="w-5 h-5" />
          </div>
        </div>
      </div>
    </div>
  );
}
