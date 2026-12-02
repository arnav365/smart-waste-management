import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Truck,
  XCircle,
  ExternalLink,
  Sparkles,
  Inbox,
  RefreshCw,
  Search
} from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/common/LoadingSpinner';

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
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

function getNotificationVisual(type) {
  switch (type) {
    case 'report_submitted':
    case 'report_acknowledged':
      return {
        icon: Clock,
        bg: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
        badge: 'Intake'
      };
    case 'worker_assigned':
    case 'worker_reassigned':
    case 'report_assigned':
      return {
        icon: Truck,
        bg: 'bg-purple-500/10 border-purple-500/20 text-purple-400',
        badge: 'Assigned'
      };
    case 'report_in_progress':
      return {
        icon: AlertTriangle,
        bg: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400',
        badge: 'In Progress'
      };
    case 'report_resolved':
      return {
        icon: CheckCircle2,
        bg: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
        badge: 'Resolved'
      };
    case 'report_rejected':
      return {
        icon: XCircle,
        bg: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
        badge: 'Rejected'
      };
    case 'admin_new_report':
      return {
        icon: Sparkles,
        bg: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
        badge: 'Admin Alert'
      };
    default:
      return {
        icon: Bell,
        bg: 'bg-slate-800 border-slate-700 text-slate-300',
        badge: 'Notice'
      };
  }
}

export default function NotificationsPage() {
  const {
    notifications,
    unreadCount,
    loading,
    error,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    removeNotification
  } = useNotifications();

  const { role } = useAuth();
  const navigate = useNavigate();

  const [filterTab, setFilterTab] = useState('all'); // 'all', 'unread', 'read'
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchNotifications();
    setRefreshing(false);
  };

  const handleItemClick = (n) => {
    if (!n.is_read) {
      markAsRead(n.id);
    }
    if (n.related_report_id) {
      if (role === 'admin') {
        navigate('/admin/complaints');
      } else if (role === 'worker') {
        navigate(`/worker/tasks/${n.related_report_id}`);
      } else {
        navigate(`/reports/${n.related_report_id}`);
      }
    }
  };

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      // Tab Filter
      if (filterTab === 'unread' && n.is_read) return false;
      if (filterTab === 'read' && !n.is_read) return false;

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = n.title?.toLowerCase().includes(q);
        const matchesMessage = n.message?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesMessage) return false;
      }

      return true;
    });
  }, [notifications, filterTab, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-3xs font-bold uppercase tracking-widest text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
              Real-Time Alert Feed
            </span>
            {unreadCount > 0 && (
              <span className="text-3xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {unreadCount} Unread
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Notifications Center
          </h1>
          <p className="text-xs text-slate-400">
            Real-time grievance lifecycle milestones, crew dispatches, and administrative updates
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleRefresh}
            disabled={refreshing || loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-emerald-400' : 'text-slate-400'}`} />
            <span>Refresh</span>
          </button>

          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Mark All as Read</span>
            </button>
          )}
        </div>
      </div>

      {/* Control Bar: Filter Tabs + Search */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Tabs */}
        <div className="flex items-center gap-1 rounded-xl bg-slate-950 p-1 border border-slate-800 self-start sm:self-auto">
          <button
            onClick={() => setFilterTab('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              filterTab === 'all'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            onClick={() => setFilterTab('unread')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              filterTab === 'unread'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Unread ({unreadCount})
          </button>
          <button
            onClick={() => setFilterTab('read')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              filterTab === 'read'
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Read ({Math.max(0, notifications.length - unreadCount)})
          </button>
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search alerts..."
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="py-16 text-center space-y-3">
          <LoadingSpinner size="lg" />
          <p className="text-xs font-medium text-slate-400 animate-pulse">
            Syncing notifications from real-time database...
          </p>
        </div>
      )}

      {/* Error Banner */}
      {error && !loading && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            <span>{error}</span>
          </div>
          <button
            onClick={handleRefresh}
            className="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Notifications List */}
      {!loading && !error && (
        <div className="space-y-3">
          {filteredNotifications.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-3">
              <Inbox className="w-10 h-10 text-slate-600 mx-auto" />
              <h3 className="text-sm font-bold text-white">No notifications to display</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                {searchQuery
                  ? `No alerts matching "${searchQuery}". Try a different keyword.`
                  : filterTab === 'unread'
                  ? 'All caught up! You have zero unread notifications.'
                  : 'You have no recorded alerts in your notification stream yet.'}
              </p>
            </div>
          ) : (
            filteredNotifications.map((n) => {
              const visual = getNotificationVisual(n.notification_type);
              const Icon = visual.icon;

              return (
                <div
                  key={n.id}
                  onClick={() => handleItemClick(n)}
                  className={`rounded-3xl p-5 border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer group ${
                    n.is_read
                      ? 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300'
                      : 'bg-slate-900 border-emerald-500/30 hover:border-emerald-500/50 shadow-md shadow-emerald-950/20 text-white'
                  }`}
                >
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <div className={`p-3 rounded-2xl border shrink-0 ${visual.bg}`}>
                      <Icon className="w-5 h-5" />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-3xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                          {visual.badge}
                        </span>
                        {!n.is_read && (
                          <span className="w-2 h-2 rounded-full bg-emerald-400" />
                        )}
                        <span className="text-3xs text-slate-500 font-mono">
                          {formatRelativeTime(n.created_at)}
                        </span>
                      </div>

                      <h3 className="text-sm font-bold text-white leading-tight">
                        {n.title}
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {n.message}
                      </p>
                    </div>
                  </div>

                  {/* Actions on Item */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {n.related_report_id && (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 transition-colors">
                        <span>Open Report</span>
                        <ExternalLink className="w-3 h-3" />
                      </span>
                    )}

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeNotification(n.id);
                      }}
                      className="p-2 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 border border-transparent hover:border-rose-900/40 transition-colors cursor-pointer"
                      title="Dismiss notification"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
