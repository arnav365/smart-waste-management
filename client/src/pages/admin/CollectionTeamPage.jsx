import React, { useState } from 'react';
import { Users, Truck, Clock, MapPin, Plus } from 'lucide-react';
import StatusBadge from '../../components/common/StatusBadge';
import Modal from '../../components/common/Modal';
import { DEMO_TEAMS } from '../../data/demoData';
import { useToast } from '../../context/ToastContext';

export default function CollectionTeamPage() {
  const [teams, setTeams] = useState(DEMO_TEAMS);
  const [reassignModalOpen, setReassignModalOpen] = useState(false);
  const [activeTeam, setActiveTeam] = useState(null);
  const [newZone, setNewZone] = useState('Sector 1 & 2');

  const { addToast } = useToast();

  const handleOpenReassign = (team) => {
    setActiveTeam(team);
    setNewZone(team.currentZone);
    setReassignModalOpen(true);
  };

  const handleSaveReassign = (e) => {
    e.preventDefault();
    if (!activeTeam) return;

    setTeams((prev) =>
      prev.map((t) => (t.id === activeTeam.id ? { ...t, currentZone: newZone } : t))
    );

    addToast(`${activeTeam.name} reassigned to ${newZone}`, 'success');
    setReassignModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Fleet &amp; Collection Team Roster
          </h1>
          <p className="text-xs text-slate-400">
            Monitor active sanitation crews, vehicle telemetry assignments, and designated operational sectors
          </p>
        </div>

        <button
          onClick={() => addToast('Fleet crew provisioning module scheduled for Week 3.', 'info')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Register New Crew Unit</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {teams.map((team) => (
          <div
            key={team.id}
            className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xs space-y-4 hover:border-slate-700 transition-colors"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-2xs font-bold text-emerald-400">{team.id}</span>
                <h3 className="text-lg font-bold text-white leading-snug">{team.name}</h3>
                <span className="text-xs text-slate-400">Team Lead: <strong>{team.lead}</strong></span>
              </div>
              <StatusBadge status={team.status} size="sm" />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-800">
              <div className="flex items-center gap-2 text-slate-300">
                <Truck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{team.activeVehicle}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <Users className="w-4 h-4 text-teal-400 shrink-0" />
                <span>{team.crewSize} Crew Members</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <MapPin className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>{team.currentZone}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{team.shift}</span>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-800/80">
              <button
                onClick={() => handleOpenReassign(team)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
              >
                Reassign Zone
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal
        isOpen={reassignModalOpen}
        onClose={() => setReassignModalOpen(false)}
        title="Reassign Crew Operational Sector"
      >
        {activeTeam && (
          <form onSubmit={handleSaveReassign} className="space-y-4">
            <p className="text-xs text-slate-300">
              Reassigning active sector for <strong>{activeTeam.name}</strong>:
            </p>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Target Sector / District
              </label>
              <select
                value={newZone}
                onChange={(e) => setNewZone(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-700 bg-slate-800 text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
              >
                <option value="Sector 1 & 2 — Central Core">Sector 1 & 2 — Central Core</option>
                <option value="Sector 4 — Commercial South">Sector 4 — Commercial South</option>
                <option value="Sector 7 — Residential North">Sector 7 — Residential North</option>
                <option value="Medical District — Specialist">Medical District — Specialist</option>
                <option value="Sector 9 — Industrial East">Sector 9 — Industrial East</option>
              </select>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setReassignModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                Save Sector Assignment
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
