import React, { useState, useRef, useEffect } from 'react';
import {
  Bell,
  Check,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Truck,
  X,
  XCircle,
  ExternalLink,
  Sparkles,
  Inbox
} from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';

function formatRelativeTime(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now - date) / 1000);

  if (diffInSeconds < 60) return 'Just now';
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays === 1) return 'Yesterday';
  if (diffInDays < 7) return `${diffInDays}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function getNotificationVisual(type) {
  switch (type) {
    case 'report_submitted':
    case 'report_acknowledged':
      return {
        icon: Clock,
        bg: 'bg-amber-500/10 border-amber-500/20 text-amber-400'
      };
    case 'worker_assigned':
    case 'worker_reassigned':
    case 'report_assigned':
      return {
        icon: Truck,
        bg: 'bg-purple-500/10 border-purple-500/20 text-purple-400'
      };
    case 'report_in_progress':
      return {
        icon: AlertTriangle,
        bg: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400'
      };
    case 'report_resolved':
      return {
        icon: CheckCircle2,
        bg: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
      };
    case 'report_rejected':
      return {
        icon: XCircle,
        bg: 'bg-rose-500/10 border-rose-500/20 text-rose-400'
      };
    case 'admin_new_report':
      return {
        icon: Sparkles,
        bg: 'bg-amber-500/10 border-amber-500/20 text-amber-400'
      };
    default:
      return {
        icon: Bell,
        bg: 'bg-slate-800 border-slate-700 text-slate-300'
      };
  }
}

export default function NotificationPanel({ isOpen, onClose }) {
  const {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAllAsRead,
    removeNotification
  } = useNotifications();

  const { role } = useAuth();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');
  const panelRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target) && isOpen) {
        onClose?.();
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleNotificationClick = (item) => {
    if (!item.is_read) {
      markAsRead(item.id);
    }

    if (item.related_report_id) {
      onClose?.();
      if (role === 'admin') {
        navigate('/admin/complaints');
      } else if (role === 'worker') {
        navigate(`/worker/tasks/${item.related_report_id}`);
      } else {
        navigate(`/reports/${item.related_report_id}`);
      }
    }
  };

  const filtered = notifications.filter((n) => {
    if (filter === 'unread') return !n.is_read;
    return true;
  });

  return (
    <div
      ref={panelRef}
      className="absolute right-0 mt-2 w-80 sm:w-96 rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[540px]"
    >
      {/* Panel Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between shrink-0 bg-slate-950/40">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-emerald-400" />
          <h4 className="text-sm font-bold text-white tracking-tight">Notifications</h4>
          {unreadCount > 0 && (
            <span className="text-3xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              {unreadCount} New
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="text-2xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1 transition-colors cursor-pointer"
              title="Mark all as read"
            >
              <Check className="w-3 h-3" />
              <span>Mark all read</span>
            </button>
          )}
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close notifications"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center px-4 pt-2 border-b border-slate-800/80 gap-4 text-xs shrink-0 bg-slate-900">
        <button
          onClick={() => setFilter('all')}
          className={`pb-2 font-medium transition-colors cursor-pointer border-b-2 ${
            filter === 'all'
              ? 'border-emerald-500 text-emerald-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          onClick={() => setFilter('unread')}
          className={`pb-2 font-medium transition-colors cursor-pointer border-b-2 ${
            filter === 'unread'
              ? 'border-emerald-500 text-emerald-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {/* Notifications List (Scrollable) */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60 p-2 space-y-1">
        {loading ? (
          <div className="py-10 text-center space-y-2">
            <span className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin inline-block" />
            <p className="text-2xs text-slate-400">Loading alerts...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Inbox className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-xs font-semibold text-slate-400">No notifications found</p>
            <p className="text-3xs text-slate-500 max-w-[200px] mx-auto">
              {filter === 'unread'
                ? "You've read all your active notifications."
                : 'You have no alerts logged at this moment.'}
            </p>
          </div>
        ) : (
          filtered.map((n) => {
            const visual = getNotificationVisual(n.notification_type);
            const Icon = visual.icon;

            return (
              <div
                key={n.id}
                className={`p-3 rounded-2xl transition-all flex items-start justify-between gap-3 group relative cursor-pointer ${
                  n.is_read
                    ? 'hover:bg-slate-800/40 text-slate-300'
                    : 'bg-emerald-500/5 hover:bg-emerald-500/10 text-white border border-emerald-500/20'
                }`}
                onClick={() => handleNotificationClick(n)}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className={`p-2 rounded-xl border shrink-0 mt-0.5 ${visual.bg}`}>
                    <Icon className="w-4 h-4" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h5 className="text-xs font-bold truncate leading-tight">{n.title}</h5>
                      {!n.is_read && (
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-2xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                      {n.message}
                    </p>
                    <div className="flex items-center gap-2 mt-2 text-3xs text-slate-500">
                      <span>{formatRelativeTime(n.created_at)}</span>
                      {n.related_report_id && (
                        <span className="inline-flex items-center gap-0.5 text-emerald-400/90 font-medium hover:underline">
                          <span>View Report</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeNotification(n.id);
                    }}
                    className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 transition-colors cursor-pointer"
                    title="Dismiss"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Link */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/60 text-center shrink-0">
        <Link
          to="/notifications"
          onClick={onClose}
          className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors inline-flex items-center gap-1.5"
        >
          <span>Open Full Notifications Center</span>
          <ExternalLink className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}
