import express from 'express';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

/**
 * GET /api/auth/me
 * Returns authenticated user profile and active RBAC permissions.
 */
router.get('/me', authenticateToken, (req, res) => {
  return res.status(200).json({
    success: true,
    user: {
      id: req.user.id,
      email: req.user.email,
      role: req.user.role,
      profile: req.user.profile,
      metadata: req.user.metadata
    }
  });
});

/**
 * GET /api/auth/admin-only
 * Privileged test endpoint restricted exclusively to the 'admin' role.
 */
router.get('/admin-only', authenticateToken, requireRole('admin'), (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Authorized: Welcome to the Municipal Admin privileged tier.',
    user: req.user
  });
});

/**
 * GET /api/auth/worker-or-admin
 * Privileged test endpoint accessible by 'worker' and 'admin' roles.
 */
router.get('/worker-or-admin', authenticateToken, requireRole('worker', 'admin'), (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Authorized: Welcome to Fleet Operations & Administrative tier.',
    user: req.user
  });
});

export default router;

