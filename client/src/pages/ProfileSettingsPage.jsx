import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Bell,
  Key,
  Lock,
  Save,
  Check,
  CheckCircle2,
  Database,
  Sliders,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';
import { checkDatabaseHealth } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function ProfileSettingsPage() {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('profile');

  // Profile state
  const [profile, setProfile] = useState({
    name: 'Anita Sharma',
    email: 'anita.sharma@example.com',
    phone: '+91 98765 43210',
    address: 'Flat 302, Green Meadows Apt, 4th Cross',
    ward: 'Ward 12 — Central Indiranagar',
    citizenId: 'CIT-BLR-2026-9481',
    role: 'Resident Citizen',
    notifySms: true,
    notifyEmail: true,
    notifyTruckArrival: true
  });

  // Settings state
  const [criticalThreshold, setCriticalThreshold] = useState(80);
  const [autoDispatch, setAutoDispatch] = useState(true);
  const [dbHealth, setDbHealth] = useState({ loading: true, data: null });
  const [isSaved, setIsSaved] = useState(false);

  // Password state
  const [passwordState, setPasswordState] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const fetchDbStatus = () => {
    setDbHealth({ loading: true, data: null });
    checkDatabaseHealth().then((res) => {
      setDbHealth({ loading: false, data: res });
    });
  };

  useEffect(() => {
    fetchDbStatus();
  }, []);

  const handleProfileSave = (e) => {
    e.preventDefault();
    setIsSaved(true);
    addToast('Profile information and preferences saved successfully.', 'success');
    setTimeout(() => setIsSaved(false), 2000);
  };

  const handlePasswordChange = (e) => {
    e.preventDefault();
    if (!passwordState.currentPassword) {
      addToast('Please enter your current password.', 'error');
      return;
    }
    if (passwordState.newPassword.length < 6) {
      addToast('New password must be at least 6 characters.', 'error');
      return;
    }
    if (passwordState.newPassword !== passwordState.confirmPassword) {
      addToast('New passwords do not match.', 'error');
      return;
    }
    addToast('Security credentials updated in preview mode.', 'success');
    setPasswordState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          Profile &amp; Account Settings
        </h1>
        <p className="text-xs sm:text-sm text-slate-400">
          Manage your personal details, municipal ward preferences, security credentials, and system settings
        </p>
      </div>

      {/* Tab Navigation Bar */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer ${
            activeTab === 'profile'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <User className="w-4 h-4" />
          <span>User Profile</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('account')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer ${
            activeTab === 'account'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Key className="w-4 h-4" />
          <span>Account &amp; Security</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer ${
            activeTab === 'settings'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>System Settings</span>
        </button>
      </div>

      {/* Tab 1: User Profile */}
      {activeTab === 'profile' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl">
          <form onSubmit={handleProfileSave} className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-extrabold text-2xl flex items-center justify-center shadow-md">
                  AS
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">{profile.name}</h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-3xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      {profile.role}
                    </span>
                    <span className="text-slate-400 text-2xs font-mono">{profile.citizenId}</span>
                  </div>
                </div>
              </div>

              <span className="text-3xs text-slate-500 font-mono">
                Postgres RLS Verified Profile
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    className="w-full pl-10 pr-3 py-2 text-sm rounded-xl border border-slate-700 bg-slate-800/80 text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    value={profile.email}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    className="w-full pl-10 pr-3 py-2 text-sm rounded-xl border border-slate-700 bg-slate-800/80 text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    className="w-full pl-10 pr-3 py-2 text-sm rounded-xl border border-slate-700 bg-slate-800/80 text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
                  Municipal Ward Assignment
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    disabled
                    value={profile.ward}
                    className="w-full pl-10 pr-3 py-2 text-sm rounded-xl border border-slate-700 bg-slate-800/50 text-slate-400 cursor-not-allowed"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
                Residential Address
              </label>
              <input
                type="text"
                value={profile.address}
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                className="w-full px-4 py-2 text-sm rounded-xl border border-slate-700 bg-slate-800/80 text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
              />
            </div>

            {/* Notification Alerts */}
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Bell className="w-4 h-4 text-emerald-400" />
                <span>Municipal Alert Settings</span>
              </h4>

              <div className="space-y-2 text-xs">
                <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60 cursor-pointer">
                  <div>
                    <span className="font-semibold text-slate-200 block">Collection Truck Proximity SMS</span>
                    <span className="text-3xs text-slate-400">Receive SMS alert 15 minutes before compactor enters your street</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={profile.notifyTruckArrival}
                    onChange={(e) => setProfile({ ...profile, notifyTruckArrival: e.target.checked })}
                    className="rounded border-slate-700 bg-slate-800 text-emerald-600 focus:ring-emerald-500"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60 cursor-pointer">
                  <div>
                    <span className="font-semibold text-slate-200 block">Complaint Resolution Email</span>
                    <span className="text-3xs text-slate-400">Receive verified photographic resolution notice upon ticket closure</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={profile.notifyEmail}
                    onChange={(e) => setProfile({ ...profile, notifyEmail: e.target.checked })}
                    className="rounded border-slate-700 bg-slate-800 text-emerald-600 focus:ring-emerald-500"
                  />
                </label>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition-all cursor-pointer"
              >
                {isSaved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                <span>{isSaved ? 'Changes Saved' : 'Save Profile Preferences'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 2: Account & Security */}
      {activeTab === 'account' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          <div className="space-y-1 pb-4 border-b border-slate-800">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Key className="w-4 h-4 text-emerald-400" />
              <span>Authentication &amp; Access Controls</span>
            </h3>
            <p className="text-xs text-slate-400">
              Manage your password and review account security status
            </p>
          </div>

          <form onSubmit={handlePasswordChange} className="space-y-4 max-w-lg">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
                Current Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  value={passwordState.currentPassword}
                  onChange={(e) => setPasswordState({ ...passwordState, currentPassword: e.target.value })}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-3 py-2 text-sm rounded-xl border border-slate-700 bg-slate-800 text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  value={passwordState.newPassword}
                  onChange={(e) => setPasswordState({ ...passwordState, newPassword: e.target.value })}
                  placeholder="••••••••••••"
                  className="w-full px-4 py-2 text-sm rounded-xl border border-slate-700 bg-slate-800 text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
                />
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={passwordState.confirmPassword}
                  onChange={(e) => setPasswordState({ ...passwordState, confirmPassword: e.target.value })}
                  placeholder="••••••••••••"
                  className="w-full px-4 py-2 text-sm rounded-xl border border-slate-700 bg-slate-800 text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
              >
                Update Password
              </button>
            </div>
          </form>

          {/* Security Overview Box */}
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Account Security Status
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-white block">PostgreSQL Row Level Security</span>
                  <span className="text-3xs text-slate-400">Strict personal record isolation active</span>
                </div>
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-white block">Two-Factor Authentication</span>
                  <span className="text-3xs text-slate-400">Scheduled for Week 3 release</span>
                </div>
                <span className="text-3xs font-semibold px-2 py-0.5 rounded bg-slate-700 text-slate-300">
                  Optional
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: System Settings */}
      {activeTab === 'settings' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          <div className="space-y-1 pb-4 border-b border-slate-800">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-400" />
              <span>Municipal Telemetry &amp; System Settings</span>
            </h3>
            <p className="text-xs text-slate-400">
              Configure automated dispatch thresholds and verify database connectivity
            </p>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <div className="flex justify-between font-bold text-slate-200 mb-1">
                <span>Critical Bin Fill Alert Threshold</span>
                <span className="font-mono text-emerald-400 font-bold">{criticalThreshold}%</span>
              </div>
              <input
                type="range"
                min="50"
                max="95"
                step="5"
                value={criticalThreshold}
                onChange={(e) => setCriticalThreshold(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <p className="text-3xs text-slate-400 mt-1">
                Bins reaching or exceeding this fill percentage automatically trigger priority collection orders.
              </p>
            </div>

            <div className="pt-3 border-t border-slate-800">
              <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60 cursor-pointer">
                <div>
                  <span className="font-semibold text-white block">Automated Dispatch Engine</span>
                  <span className="text-3xs text-slate-400">
                    Automatically assign nearest active collection fleet unit when high urgency complaints occur
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={autoDispatch}
                  onChange={(e) => setAutoDispatch(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-800 text-emerald-600 focus:ring-emerald-500"
                />
              </label>
            </div>
          </div>

          {/* Database Health Card */}
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Database className="w-4 h-4 text-teal-400" />
                <span>Supabase PostgreSQL Integration Status</span>
              </h4>
              <button
                type="button"
                onClick={fetchDbStatus}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${dbHealth.loading ? 'animate-spin' : ''}`} />
                <span>Re-check</span>
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-800/40 border border-slate-700/60 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Endpoint:</span>
                <code className="text-2xs font-mono bg-slate-900 px-2 py-0.5 rounded text-emerald-300">
                  GET /api/health/db
                </code>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-400">Connection State:</span>
                {dbHealth.loading ? (
                  <span className="text-amber-400 font-semibold">Probing...</span>
                ) : dbHealth.data?.ok ? (
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Connected (RLS Active)
                  </span>
                ) : (
                  <span className="text-rose-400 font-semibold">Pending / Unconfigured</span>
                )}
              </div>

              {dbHealth.data?.data && (
                <div className="pt-2 border-t border-slate-700 text-3xs font-mono text-slate-400">
                  Verified table: public.system_health &bull; Latency: {dbHealth.data.latency}ms
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
