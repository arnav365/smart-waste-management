import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Trash2,
  LayoutDashboard,
  AlertCircle,
  FileText,
  ListTodo,
  History,
  ShieldCheck,
  Users,
  MapPin,
  BarChart3,
  Settings,
  Activity,
  Bell,
  Layers,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

// Navigation links strictly scoped by role
const ROLE_NAV_CONFIG = {
  resident: [
    { to: '/dashboard', label: 'Resident Dashboard', icon: LayoutDashboard },
    { to: '/report', label: 'Report Waste', icon: AlertCircle },
    { to: '/my-reports', label: 'My Reports', icon: FileText },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/map', label: 'Live City Map', icon: MapPin },
    { to: '/profile-settings', label: 'Profile & Settings', icon: Settings }
  ],
  worker: [
    { to: '/worker', label: 'Shift Overview', icon: LayoutDashboard },
    { to: '/worker/tasks', label: 'Assigned Tasks', icon: ListTodo },
    { to: '/worker/history', label: 'Collection History', icon: History },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/map', label: 'Live GIS Map', icon: MapPin },
    { to: '/profile-settings', label: 'Profile & Settings', icon: Settings }
  ],
  admin: [
    { to: '/admin', label: 'Command Center', icon: LayoutDashboard },
    { to: '/admin/complaints', label: 'Complaint Dispatch', icon: FileText },
    { to: '/admin/teams', label: 'Crew & Fleet Teams', icon: Users },
    { to: '/admin/map', label: 'GIS Sensor Telemetry', icon: MapPin },
    { to: '/admin/analytics', label: 'Waste Analytics', icon: BarChart3 },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/profile-settings', label: 'System Settings', icon: Settings }
  ]
};

export default function Sidebar({ isOpen, onClose }) {
  const { role, isAuthenticated, profile, user } = useAuth();

  const userDisplayName = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Guest';
  const activeNavItems = ROLE_NAV_CONFIG[role] || ROLE_NAV_CONFIG.resident;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-slate-900 border-r border-slate-800 flex flex-col transition-transform duration-200 lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-slate-800 shrink-0">
          <NavLink to="/" className="flex items-center gap-2.5 text-white font-bold tracking-tight">
            <div className="p-2 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/40 text-emerald-400 shadow-xs">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-base leading-tight font-extrabold tracking-tight">SmartWaste</span>
              <span className="text-3xs font-semibold text-emerald-400 uppercase tracking-widest flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5" /> Municipal SaaS
              </span>
            </div>
          </NavLink>
        </div>

        {/* User Role Status Banner */}
        <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/40 shrink-0">
          <div className="flex items-center justify-between mb-1">
            <span className="text-3xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <Layers className="w-3 h-3 text-emerald-400" />
              Active Portal Clearance
            </span>
            <span className="text-3xs font-bold px-2 py-0.5 rounded-full uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              {isAuthenticated ? role : 'Public / Guest'}
            </span>
          </div>

          <div className="text-2xs text-slate-300 flex items-center gap-1.5 font-medium mt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              {role === 'admin'
                ? 'Municipal Administration Zone'
                : role === 'worker'
                  ? 'Sanitation Fleet Field Ops'
                  : 'Citizen Resident Services'}
            </span>
          </div>
        </div>

        {/* Navigation Items (Scrollable) */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
          <div>
            <span className="text-3xs font-bold uppercase tracking-wider text-slate-400 px-3 block mb-2">
              Authorized Features
            </span>
            <nav className="space-y-1">
              {activeNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${isActive
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-xs'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`
                    }
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </div>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Bottom Utility Links */}
        <div className="p-3 border-t border-slate-800 bg-slate-950/40 space-y-1 shrink-0">
          {isAuthenticated && (
            <div className="px-3 py-2 mb-1 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-2xs">
              <div className="truncate mr-2">
                <span className="text-slate-400 block text-3xs">Signed in as</span>
                <span className="font-semibold text-white truncate block">{userDisplayName}</span>
              </div>
              <span className="px-1.5 py-0.5 rounded uppercase font-mono text-3xs font-bold bg-emerald-500/20 text-emerald-300">
                {role}
              </span>
            </div>
          )}

          <NavLink
            to="/status"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${isActive
                ? 'bg-emerald-500/15 text-emerald-400'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`
            }
          >
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <span>Health Diagnostics</span>
            </div>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </NavLink>

          <NavLink
            to="/"
            onClick={onClose}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
          >
            <ShieldCheck className="w-4 h-4 text-teal-400" />
            <span>Public Home</span>
          </NavLink>
        </div>
      </aside>
    </>
  );
}
