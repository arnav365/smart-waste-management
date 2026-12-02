import express from 'express';
import {
  createReport,
  getMyReports,
  getAllReports,
  getReportById,
  updateReportStatus,
  assignReport,
  getAvailableWorkers
} from '../controllers/reportController.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

/**
 * GET /api/reports/workers
 * Administrators retrieve roster of available municipal collection workers.
 */
router.get('/workers', authenticateToken, requireRole('admin'), getAvailableWorkers);

/**
 * POST /api/reports
 * Authenticated resident creates a new waste grievance report.
 * Strictly restricted to residents.
 */
router.post('/', authenticateToken, requireRole('resident'), createReport);

/**
 * GET /api/reports/my
 * Authenticated resident fetches their own submitted reports.
 * Strictly restricted to residents.
 */
router.get('/my', authenticateToken, requireRole('resident'), getMyReports);

/**
 * GET /api/reports
 * Workers and administrators fetch reports with filters (status, category, ward, search, assignment).
 */
router.get('/', authenticateToken, requireRole('worker', 'admin'), getAllReports);

/**
 * GET /api/reports/:id
 * Fetches a single report (residents can only fetch their own; assigned workers and admins can fetch).
 */
router.get('/:id', authenticateToken, getReportById);

/**
 * PATCH /api/reports/:id/assign
 * Administrators assign or reassign report to a municipal worker.
 */
router.patch('/:id/assign', authenticateToken, requireRole('admin'), assignReport);

/**
 * PATCH /api/reports/:id/status
 * Workers and administrators update report status.
 */
router.patch('/:id/status', authenticateToken, requireRole('worker', 'admin'), updateReportStatus);

export default router;
