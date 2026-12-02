import React, { useState, useEffect } from 'react';
import { Menu, Bell, User, CheckCircle2, AlertTriangle, Shield, LogOut, LogIn, UserPlus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { checkBackendHealth } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useNotifications } from '../../context/NotificationContext';
import SearchBar from '../common/SearchBar';
import NotificationPanel from '../common/NotificationPanel';

export default function Navbar({ onMenuToggle, title = 'Municipal Portal' }) {
  const [apiOnline, setApiOnline] = useState(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const { user, profile, role, isAuthenticated, signOut } = useAuth();
  const { unreadCount } = useNotifications();
  const { addToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;
    checkBackendHealth().then((res) => {
      if (isMounted) {
        setApiOnline(res.ok);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSearchSubmit = (e) => {
    if (e.key === 'Enter' && globalSearch.trim()) {
      const q = encodeURIComponent(globalSearch.trim());
      if (role === 'admin') {
        navigate(`/admin/complaints?search=${q}`);
      } else if (role === 'worker') {
        navigate(`/worker?search=${q}`);
      } else {
        navigate(`/my-reports?search=${q}`);
      }
    }
  };

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    try {
      await signOut();
      addToast('Signed out of SmartWaste successfully.', 'info');
      navigate('/login');
    } catch (err) {
      console.error('Sign out error:', err);
      navigate('/login');
    }
  };

  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Guest User';
  const displayEmail = profile?.email || user?.email || '';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('') || 'SW';

  const roleLabel =
    role === 'admin'
      ? 'System Administrator'
      : role === 'worker'
      ? 'Collection Specialist'
      : 'Citizen Resident';

  return (
    <header className="sticky top-0 z-30 h-16 bg-slate-900/85 backdrop-blur-md border-b border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
      {/* Left section: Mobile Hamburger + Page Title */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          onClick={onMenuToggle}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 lg:hidden transition-colors cursor-pointer"
          aria-label="Toggle navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div>
          <h2 className="text-base font-bold text-white tracking-tight leading-tight">
            {title}
          </h2>
          <span className="text-2xs text-slate-400 hidden sm:inline font-medium">
            SmartWaste Municipal Management System
          </span>
        </div>
      </div>

      {/* Middle section: Global SearchBar */}
      <div className="hidden md:flex flex-1 max-w-md mx-2">
        <div onKeyDown={handleSearchSubmit} className="w-full">
          <SearchBar
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            onClear={() => setGlobalSearch('')}
            placeholder="Search bins, reports, crew units... (Press Enter)"
          />
        </div>
      </div>

      {/* Right section: System Health + Notifications + User Menu */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        {/* Backend Connectivity Status Indicator */}
        <Link
          to="/status"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-800/80 text-slate-300 border border-slate-700/80 hover:border-emerald-500/50 hover:bg-slate-800 transition-all shadow-xs"
          title="Click to view system health diagnostics"
        >
          {apiOnline === true ? (
            <>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">API Online</span>
            </>
          ) : apiOnline === false ? (
            <>
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              <span className="hidden sm:inline">API Offline</span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-slate-400 animate-ping" />
              <span className="hidden sm:inline">Connecting</span>
            </>
          )}
        </Link>

        {/* Notifications Popover Toggle */}
        <div className="relative">
          <button
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 relative transition-colors cursor-pointer"
            aria-label="View notifications"
            title={unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}` : 'Notifications'}
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 ? (
              <span className="absolute -top-1 -right-1 px-1.5 min-w-[18px] h-[18px] rounded-full text-3xs font-extrabold bg-emerald-500 text-slate-950 flex items-center justify-center shadow-md animate-pulse">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            ) : null}
          </button>

          <NotificationPanel
            isOpen={notificationsOpen}
            onClose={() => setNotificationsOpen(false)}
          />
        </div>

        {/* User Profile Menu or Guest Sign In */}
        {isAuthenticated ? (
          <div className="relative">
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="User account menu"
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                {initials}
              </div>
              <div className="hidden xl:block text-left text-xs">
                <div className="font-semibold text-white leading-tight">{displayName}</div>
                <div className="text-emerald-400 text-3xs font-medium uppercase font-mono">{role}</div>
              </div>
            </button>

            {userMenuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-2 z-50 text-xs space-y-1 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-3 py-2 border-b border-slate-800 text-slate-400">
                  <span className="block font-bold text-white text-sm truncate">{displayName}</span>
                  <span className="text-3xs text-emerald-400 font-mono truncate block">{displayEmail}</span>
                  <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-3xs font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    {roleLabel}
                  </span>
                </div>

                <Link
                  to="/profile-settings"
                  onClick={() => setUserMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                >
                  <User className="w-4 h-4 text-emerald-400" />
                  <span>Profile &amp; Settings</span>
                </Link>

                {role === 'admin' && (
                  <Link
                    to="/admin/settings"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                  >
                    <Shield className="w-4 h-4 text-teal-400" />
                    <span>Admin Settings</span>
                  </Link>
                )}

                <div className="pt-1 border-t border-slate-800">
                  <button
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-rose-400 hover:bg-rose-950/40 hover:text-rose-300 transition-colors cursor-pointer text-left font-medium"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </Link>
            <Link
              to="/register"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Register</span>
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
