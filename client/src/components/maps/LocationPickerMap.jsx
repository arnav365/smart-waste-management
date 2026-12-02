import React, { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';

// Custom Pin Icon using HTML / SVG
const createPickerIcon = () => {
  return L.divIcon({
    className: 'custom-picker-marker',
    html: `
      <div class="relative flex items-center justify-center w-8 h-8 -translate-x-1 -translate-y-1">
        <span class="absolute w-6 h-6 rounded-full bg-emerald-500/40 animate-ping"></span>
        <div class="relative flex items-center justify-center w-8 h-8 rounded-full bg-emerald-600 text-white shadow-xl ring-4 ring-emerald-400/50">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>
          </svg>
        </div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32]
  });
};

function ClickAndDragHandler({ position, onPositionChange }) {
  useMapEvents({
    click(e) {
      onPositionChange(parseFloat(e.latlng.lat.toFixed(6)), parseFloat(e.latlng.lng.toFixed(6)));
    }
  });

  const marker = useMemo(() => {
    return (
      <Marker
        position={position}
        draggable={true}
        icon={createPickerIcon()}
        eventHandlers={{
          dragend(e) {
            const latlng = e.target.getLatLng();
            onPositionChange(parseFloat(latlng.lat.toFixed(6)), parseFloat(latlng.lng.toFixed(6)));
          }
        }}
      />
    );
  }, [position, onPositionChange]);

  return marker;
}

function RecenterMap({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position && position[0] && position[1]) {
      map.setView(position, map.getZoom(), { animate: true });
    }
  }, [position, map]);
  return null;
}

export default function LocationPickerMap({
  lat = 12.9716,
  lng = 77.5946,
  onPositionChange,
  height = '260px'
}) {
  const position = [parseFloat(lat) || 12.9716, parseFloat(lng) || 77.5946];

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-900 shadow-inner z-0">
      <MapContainer
        center={position}
        zoom={14}
        scrollWheelZoom={false}
        style={{ height, width: '100%' }}
        className="z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickAndDragHandler position={position} onPositionChange={onPositionChange} />
        <RecenterMap position={position} />
      </MapContainer>
      <div className="absolute bottom-2 left-2 right-2 bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-800 text-3xs text-slate-300 flex items-center justify-between pointer-events-none z-10">
        <span>📍 Click or drag pin to adjust coordinates</span>
        <span className="font-mono text-emerald-400">
          {position[0].toFixed(4)}, {position[1].toFixed(4)}
        </span>
      </div>
    </div>
  );
}
