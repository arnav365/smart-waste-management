import express from 'express';
import {
  getAdminAnalytics,
  getWorkerAnalytics,
  getResidentAnalytics
} from '../controllers/analyticsController.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

/**
 * GET /api/analytics/admin
 * Municipal administrator operational intelligence dashboard analytics.
 * Strictly restricted to administrators.
 * Supports query params: startDate, endDate, ward, category, status, period.
 */
router.get('/admin', authenticateToken, requireRole('admin'), getAdminAnalytics);

/**
 * GET /api/analytics/worker
 * Worker task execution statistics.
 * Strictly restricted to workers; scoped to authenticated worker's assigned reports.
 */
router.get('/worker', authenticateToken, requireRole('worker'), getWorkerAnalytics);

/**
 * GET /api/analytics/resident
 * Resident personal grievance statistics.
 * Strictly restricted to residents; scoped to authenticated resident's submitted reports.
 */
router.get('/resident', authenticateToken, requireRole('resident'), getResidentAnalytics);

export default router;
