import React from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { DEMO_BINS, DEMO_COMPLAINTS, DEMO_COLLECTION_CENTERS } from '../../data/demoData';
import { Trash2, Battery, Clock, AlertCircle } from 'lucide-react';

// Custom clean HTML markers using Leaflet divIcon
const createBinIcon = (fillLevel) => {
  let bgColor = 'bg-emerald-500';
  let ringColor = 'ring-emerald-400/40';

  if (fillLevel >= 80) {
    bgColor = 'bg-rose-500';
    ringColor = 'ring-rose-400/40';
  } else if (fillLevel >= 50) {
    bgColor = 'bg-amber-500';
    ringColor = 'ring-amber-400/40';
  }

  return L.divIcon({
    className: 'custom-bin-marker',
    html: `
      <div class="relative flex items-center justify-center w-8 h-8 rounded-full ${bgColor} text-white shadow-lg ring-4 ${ringColor} transition-transform hover:scale-110">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>
        </svg>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16]
  });
};

const createReportIcon = (priority) => {
  const isHigh = priority === 'High' || priority === 'Critical';
  const bgColor = isHigh ? 'bg-orange-500' : 'bg-amber-500';
  const ringColor = isHigh ? 'ring-orange-400/40' : 'ring-amber-400/40';

  return L.divIcon({
    className: 'custom-bin-marker',
    html: `
      <div class="relative flex items-center justify-center w-8 h-8 rounded-full ${bgColor} text-white shadow-lg ring-4 ${ringColor} transition-transform hover:scale-110">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
        </svg>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16]
  });
};

const createCenterIcon = () => {
  return L.divIcon({
    className: 'custom-bin-marker',
    html: `
      <div class="relative flex items-center justify-center w-8 h-8 rounded-full bg-cyan-600 text-white shadow-lg ring-4 ring-cyan-400/40 transition-transform hover:scale-110">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect width="16" height="20" x="4" y="2" rx="2" ry="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/>
        </svg>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16]
  });
};

export default function WasteMap({
  bins = DEMO_BINS,
  reports = DEMO_COMPLAINTS,
  centers = DEMO_COLLECTION_CENTERS,
  center = [12.9716, 77.5946],
  zoom = 14,
  height = '500px',
  showReports = true,
  showCenters = true
}) {
  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-800 shadow-xl z-0" style={{ height }}>
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom={false}
        className="w-full h-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Smart Bin Markers */}
        {bins.map((bin) => (
          <Marker
            key={bin.id}
            position={[bin.lat, bin.lng]}
            icon={createBinIcon(bin.fillLevel)}
          >
            <Popup className="smartwaste-popup">
              <div className="p-1 min-w-[210px] text-slate-800">
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200">
                  <div>
                    <h5 className="font-bold text-sm text-slate-900 leading-tight">{bin.name}</h5>
                    <span className="text-2xs font-mono text-slate-500">{bin.id}</span>
                  </div>
                  <span
                    className={`text-2xs font-bold px-2 py-0.5 rounded-full ${
                      bin.fillLevel >= 80
                        ? 'bg-rose-100 text-rose-700'
                        : bin.fillLevel >= 50
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {bin.fillLevel}% Full
                  </span>
                </div>

                <div className="mt-2 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>Category: <strong>{bin.category}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Battery className="w-3.5 h-3.5 text-slate-400" />
                    <span>Sensor Battery: <strong>{bin.battery}</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>Last Emptied: {bin.lastEmptied}</span>
                  </div>
                  {bin.fillLevel >= 80 && (
                    <div className="flex items-center gap-1 text-rose-600 font-semibold text-2xs mt-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>Collection route optimization suggested</span>
                    </div>
                  )}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Citizen Waste Report Markers */}
        {showReports &&
          reports.map((rep) => (
            <Marker
              key={rep.id}
              position={[rep.lat, rep.lng]}
              icon={createReportIcon(rep.priority)}
            >
              <Popup className="smartwaste-popup">
                <div className="p-1 min-w-[210px] text-slate-800">
                  <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-200">
                    <div>
                      <span className="text-3xs font-bold uppercase tracking-wider text-orange-600">
                        Citizen Report
                      </span>
                      <h5 className="font-bold text-sm text-slate-900 leading-tight">{rep.title}</h5>
                    </div>
                    <span className="text-2xs font-semibold px-2 py-0.5 rounded-full bg-orange-100 text-orange-800">
                      {rep.status}
                    </span>
                  </div>

                  <div className="mt-2 space-y-1 text-xs text-slate-600">
                    <p className="text-3xs text-slate-500">{rep.address}</p>
                    <div>Category: <strong>{rep.category}</strong></div>
                    <div>Priority: <strong className="text-rose-600">{rep.priority}</strong></div>
                    <div>Assigned Crew: <strong>{rep.assignedTeam}</strong></div>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}

        {/* Collection & Recycling Centers */}
        {showCenters &&
          centers.map((cen) => (
            <Marker
              key={cen.id}
              position={[cen.lat, cen.lng]}
              icon={createCenterIcon()}
            >
              <Popup className="smartwaste-popup">
                <div className="p-1 min-w-[210px] text-slate-800">
                  <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-200">
                    <div>
                      <span className="text-3xs font-bold uppercase tracking-wider text-cyan-700">
                        Municipal Depot
                      </span>
                      <h5 className="font-bold text-sm text-slate-900 leading-tight">{cen.name}</h5>
                    </div>
                    <span className="text-2xs font-semibold px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-800">
                      Active
                    </span>
                  </div>

                  <div className="mt-2 space-y-1 text-xs text-slate-600">
                    <div>Facility: <strong>{cen.category}</strong></div>
                    <div>Capacity: <strong>{cen.capacity}</strong></div>
                    <div>Hours: <strong>{cen.operatingHours}</strong></div>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
      </MapContainer>

      {/* Map Legend Overlay */}
      <div className="absolute bottom-4 right-4 z-[400] bg-slate-900/95 backdrop-blur-md p-3.5 rounded-xl border border-slate-800 shadow-2xl text-xs space-y-2 text-slate-300">
        <span className="font-bold text-white text-2xs uppercase tracking-wider block mb-1">
          Map Legend
        </span>

        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-slate-300 text-3xs">Smart Bin (&lt;50% Normal)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span className="text-slate-300 text-3xs">Smart Bin (50-79% Warning)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span className="text-slate-300 text-3xs">Smart Bin (&ge;80% Critical)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
            <span className="text-slate-300 text-3xs">Reported Waste Issue</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-500" />
            <span className="text-slate-300 text-3xs">Municipal Depot / Facility</span>
          </div>
        </div>
      </div>
    </div>
  );
}
