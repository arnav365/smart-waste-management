import express from 'express';
import {
  getMyNotifications,
  getUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification
} from '../controllers/notificationController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

/**
 * GET /api/notifications
 * Retrieve notifications for the authenticated resident, worker, or administrator.
 */
router.get('/', authenticateToken, getMyNotifications);

/**
 * GET /api/notifications/unread-count
 * Retrieve only the count of unread notifications for badge rendering.
 */
router.get('/unread-count', authenticateToken, getUnreadCount);

/**
 * PATCH /api/notifications/read-all
 * Mark all unread notifications belonging to the authenticated user as read.
 */
router.patch('/read-all', authenticateToken, markAllNotificationsAsRead);

/**
 * PATCH /api/notifications/:id/read
 * Mark a specific notification as read.
 */
router.patch('/:id/read', authenticateToken, markNotificationAsRead);

/**
 * DELETE /api/notifications/:id
 * Delete a specific notification belonging to the authenticated user.
 */
router.delete('/:id', authenticateToken, deleteNotification);

export default router;
