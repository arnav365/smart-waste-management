import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabase, isSupabaseClientConfigured } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import {
  getMyNotifications,
  getUnreadNotificationCount,
  markNotificationRead as apiMarkNotificationRead,
  markAllNotificationsRead as apiMarkAllNotificationsRead,
  deleteNotification as apiDeleteNotification
} from '../services/api';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const { addToast } = useToast();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const channelRef = useRef(null);

  // Fetch initial notifications and unread count from backend
  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated || !user?.id) {
      setNotifications([]);
      setUnreadCount(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [listRes, countRes] = await Promise.all([
        getMyNotifications({ limit: 50 }),
        getUnreadNotificationCount()
      ]);

      if (listRes.ok && listRes.data?.notifications) {
        setNotifications(listRes.data.notifications);
        setUnreadCount(listRes.data.unreadCount ?? countRes.data?.count ?? 0);
      } else if (listRes.status === 404 || listRes.status === 503) {
        // Table or migration not yet executed in Supabase, fallback gracefully
        setNotifications([]);
        setUnreadCount(0);
      } else {
        throw new Error(listRes.error || 'Failed to fetch notifications');
      }
    } catch (err) {
      console.warn('Notifications fetch warning:', err.message);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Real-Time Subscription with Supabase Realtime
  useEffect(() => {
    if (!isAuthenticated || !user?.id || !isSupabaseClientConfigured()) {
      return;
    }

    const userId = user.id;
    const channelName = `realtime:notifications:${userId}`;

    // Clean up any existing channel before subscribing
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newNotif = payload.new;
            setNotifications((prev) => [newNotif, ...prev.filter((n) => n.id !== newNotif.id)]);
            if (!newNotif.is_read) {
              setUnreadCount((c) => c + 1);
              // Trigger non-intrusive live toast
              addToast(newNotif.title, 'info');
            }
          } else if (payload.eventType === 'UPDATE') {
            const updatedNotif = payload.new;
            setNotifications((prev) =>
              prev.map((n) => (n.id === updatedNotif.id ? updatedNotif : n))
            );
            // Recalculate unread count
            setNotifications((current) => {
              const unread = current.filter((n) => !n.is_read).length;
              setUnreadCount(unread);
              return current;
            });
          } else if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id;
            setNotifications((prev) => prev.filter((n) => n.id !== deletedId));
            setNotifications((current) => {
              const unread = current.filter((n) => !n.is_read).length;
              setUnreadCount(unread);
              return current;
            });
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          // Connected cleanly to real-time events
        }
      });

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [isAuthenticated, user?.id, addToast]);

  // Mark single notification as read
  const markAsRead = async (id) => {
    // Optimistic UI update
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true, read_at: new Date().toISOString() } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));

    try {
      const res = await apiMarkNotificationRead(id);
      if (!res.ok) {
        // Rollback if failed
        fetchNotifications();
      }
    } catch {
      fetchNotifications();
    }
  };

  // Mark all notifications as read
  const markAllAsRead = async () => {
    // Optimistic UI update
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, is_read: true, read_at: new Date().toISOString() }))
    );
    setUnreadCount(0);

    try {
      const res = await apiMarkAllNotificationsRead();
      if (!res.ok) {
        fetchNotifications();
      } else {
        addToast('All notifications marked as read.', 'success');
      }
    } catch {
      fetchNotifications();
    }
  };

  // Remove a notification
  const removeNotification = async (id) => {
    const toRemove = notifications.find((n) => n.id === id);
    const wasUnread = toRemove && !toRemove.is_read;

    // Optimistic UI update
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (wasUnread) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }

    try {
      const res = await apiDeleteNotification(id);
      if (!res.ok) {
        fetchNotifications();
        addToast('Failed to delete notification', 'error');
      } else {
        addToast('Notification dismissed.', 'info');
      }
    } catch {
      fetchNotifications();
    }
  };

  const value = {
    notifications,
    unreadCount,
    loading,
    error,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    removeNotification
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}
