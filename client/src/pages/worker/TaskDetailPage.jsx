import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Check,
  RotateCcw
} from 'lucide-react';
import StatusBadge from '../../components/common/StatusBadge';
import { DEMO_TASKS } from '../../data/demoData';
import { useToast } from '../../context/ToastContext';

export default function TaskDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const task = DEMO_TASKS.find((t) => t.id === id) || DEMO_TASKS[0];

  // Interactive stops state for driver simulation
  const [stops, setStops] = useState([
    { id: 'STP-1', binId: 'BIN-101', name: 'Metro Station West Gate', address: 'MG Road Metro Pillar 42', fillLevel: 88, status: 'Completed' },
    { id: 'STP-2', binId: 'BIN-103', name: 'Green Market Arcade', address: 'Commercial St Gate 2', fillLevel: 94, status: 'In Progress' },
    { id: 'STP-3', binId: 'BIN-105', name: 'Hospital Zone East', address: 'Victoria Hospital Rear Gate', fillLevel: 62, status: 'Pending' },
    { id: 'STP-4', binId: 'BIN-102', name: 'City Council Plaza', address: 'Town Hall Circle', fillLevel: 45, status: 'Pending' }
  ]);

  const toggleStopStatus = (stopId) => {
    setStops((prev) =>
      prev.map((stop) => {
        if (stop.id === stopId) {
          const nextStatus = stop.status === 'Completed' ? 'Pending' : 'Completed';
          addToast(`Checkpoint ${stop.binId} updated to ${nextStatus}`, 'success');
          return { ...stop, status: nextStatus };
        }
        return stop;
      })
    );
  };

  const completedCount = stops.filter((s) => s.status === 'Completed').length;
  const progressPercent = Math.round((completedCount / stops.length) * 100);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          aria-label="Go back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-bold text-teal-400">{task.id}</span>
            <StatusBadge status={task.status} size="sm" />
            <StatusBadge status={task.priority} size="sm" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {task.title}
          </h1>
        </div>
      </div>

      {/* Progress Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xs space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-300">Route Clearance Completion</span>
          <span className="font-mono font-bold text-teal-400">{completedCount} of {stops.length} Checkpoints Cleared ({progressPercent}%)</span>
        </div>
        <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Grid: Stops and Info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Stops List */}
        <div className="lg:col-span-2 space-y-3">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">
            Sequential Route Checkpoints
          </h3>

          <div className="space-y-3">
            {stops.map((stop, idx) => (
              <div
                key={stop.id}
                className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${stop.status === 'Completed'
                    ? 'bg-slate-900/40 border-slate-800/80 opacity-75'
                    : 'bg-slate-900 border-slate-700/80 shadow-md'
                  }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-slate-800 text-slate-300 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-sm text-slate-100">{stop.name}</h4>
                      <span className="font-mono text-2xs text-slate-400">{stop.binId}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <MapPin className="w-3.5 h-3.5 text-slate-500" />
                      <span>{stop.address}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded ${stop.fillLevel >= 80
                        ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        : 'bg-slate-800 text-slate-300'
                      }`}
                  >
                    {stop.fillLevel}% Fill
                  </span>

                  <button
                    onClick={() => toggleStopStatus(stop.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${stop.status === 'Completed'
                        ? 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                        : 'bg-teal-600 hover:bg-teal-500 text-white shadow-xs'
                      }`}
                  >
                    {stop.status === 'Completed' ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reopen</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Mark Emptied</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Info Card */}
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Route Specifications
            </h4>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-400 block">Assigned Vehicle</span>
                <span className="font-semibold text-slate-200">{task.assignedTruck}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Zone Coverage</span>
                <span className="font-semibold text-slate-200">{task.zone}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Estimated Duration</span>
                <span className="font-semibold text-teal-400">{task.estimatedTime}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 text-xs text-slate-400 space-y-1">
              <span className="font-semibold text-slate-300 block">Driver Dispatch Notes:</span>
              <p className="leading-relaxed bg-slate-800/40 p-3 rounded-lg border border-slate-800">
                {task.notes}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
