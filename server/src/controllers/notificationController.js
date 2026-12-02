/**
 * Notifications Controller for SmartWaste
 * Handles personal notification retrieval, unread count polling,
 * status changes (mark read, mark all read), and notification deletion.
 * Every query is strictly isolated to req.user.id.
 */

import { getSupabaseClient } from '../lib/supabase.js';

/**
 * Controller: GET /api/notifications
 * Retrieves notifications for the authenticated user with optional unread filter and pagination.
 */
export const getMyNotifications = async (req, res) => {
  const userId = req.user.id;
  const { limit = 50, offset = 0, unreadOnly } = req.query;

  const supabase = getSupabaseClient(req.token);
  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  try {
    let query = supabase
      .from('notifications')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(parseInt(offset, 10), parseInt(offset, 10) + parseInt(limit, 10) - 1);

    if (unreadOnly === 'true' || unreadOnly === true) {
      query = query.eq('is_read', false);
    }

    const { data, count, error } = await query;

    if (error) {
      console.error('Error fetching notifications:', error);
      return res.status(500).json({
        error: 'Database Error',
        message: error.message
      });
    }

    // Also get total unread count for badge synchronization
    const { count: unreadCount, error: unreadErr } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_read', false);

    if (unreadErr) {
      console.warn('Error fetching unread count:', unreadErr.message);
    }

    return res.status(200).json({
      success: true,
      count: count || data?.length || 0,
      unreadCount: unreadCount ?? 0,
      notifications: data || []
    });
  } catch (err) {
    console.error('Unhandled error in getMyNotifications:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve notifications.'
    });
  }
};

/**
 * Controller: GET /api/notifications/unread-count
 * Lightweight endpoint to fetch only unread notification count.
 */
export const getUnreadCount = async (req, res) => {
  const userId = req.user.id;

  const supabase = getSupabaseClient(req.token);
  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  try {
    const { count, error } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_read', false);

    if (error) {
      console.error('Error fetching unread notification count:', error);
      return res.status(500).json({
        error: 'Database Error',
        message: error.message
      });
    }

    return res.status(200).json({
      success: true,
      count: count || 0
    });
  } catch (err) {
    console.error('Unhandled error in getUnreadCount:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to count unread notifications.'
    });
  }
};

/**
 * Controller: PATCH /api/notifications/:id/read
 * Marks a single notification as read.
 */
export const markNotificationAsRead = async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;

  if (!id) {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Notification ID is required.'
    });
  }

  const supabase = getSupabaseClient(req.token);
  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  try {
    // Ensure the notification exists and belongs to the authenticated user
    const { data: existing, error: findErr } = await supabase
      .from('notifications')
      .select('id, user_id, is_read')
      .eq('id', id)
      .maybeSingle();

    if (findErr) {
      return res.status(500).json({
        error: 'Database Error',
        message: findErr.message
      });
    }

    if (!existing) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Notification not found.'
      });
    }

    if (existing.user_id !== userId) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Access denied: You do not own this notification.'
      });
    }

    const { data: updated, error: updateErr } = await supabase
      .from('notifications')
      .update({
        is_read: true,
        read_at: new Date().toISOString()
      })
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();

    if (updateErr) {
      return res.status(500).json({
        error: 'Database Error',
        message: updateErr.message
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Notification marked as read.',
      notification: updated
    });
  } catch (err) {
    console.error('Unhandled error in markNotificationAsRead:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to mark notification as read.'
    });
  }
};

/**
 * Controller: PATCH /api/notifications/read-all
 * Marks all unread notifications for the user as read.
 */
export const markAllNotificationsAsRead = async (req, res) => {
  const userId = req.user.id;

  const supabase = getSupabaseClient(req.token);
  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  try {
    const { error } = await supabase
      .from('notifications')
      .update({
        is_read: true,
        read_at: new Date().toISOString()
      })
      .eq('user_id', userId)
      .eq('is_read', false);

    if (error) {
      console.error('Error marking all notifications as read:', error);
      return res.status(500).json({
        error: 'Database Error',
        message: error.message
      });
    }

    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read.'
    });
  } catch (err) {
    console.error('Unhandled error in markAllNotificationsAsRead:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to mark notifications as read.'
    });
  }
};

/**
 * Controller: DELETE /api/notifications/:id
 * Permanently removes a notification belonging to the authenticated user.
 */
export const deleteNotification = async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;

  if (!id) {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Notification ID is required.'
    });
  }

  const supabase = getSupabaseClient(req.token);
  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  try {
    // Check ownership before deleting
    const { data: existing, error: findErr } = await supabase
      .from('notifications')
      .select('id, user_id')
      .eq('id', id)
      .maybeSingle();

    if (findErr) {
      return res.status(500).json({
        error: 'Database Error',
        message: findErr.message
      });
    }

    if (!existing) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Notification not found.'
      });
    }

    if (existing.user_id !== userId) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Access denied: You do not own this notification.'
      });
    }

    const { error: delErr } = await supabase
      .from('notifications')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (delErr) {
      return res.status(500).json({
        error: 'Database Error',
        message: delErr.message
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Notification deleted successfully.'
    });
  } catch (err) {
    console.error('Unhandled error in deleteNotification:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to delete notification.'
    });
  }
};
