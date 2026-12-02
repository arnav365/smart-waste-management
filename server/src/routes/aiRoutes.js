import express from 'express';
import multer from 'multer';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { validateImageUpload, validateOptionalImageUpload } from '../middleware/imageValidator.js';
import { aiRateLimiter } from '../middleware/rateLimiter.js';
import {
  classifyWaste,
  getAiStatus,
  reviewReport,
  checkDuplicates,
  getAdminDuplicatePairs,
  reviewDuplicatePair,
  getSmartAdminInsights
} from '../controllers/aiController.js';

const router = express.Router();

// Configure Multer for in-memory temporary storage (5 MB buffer limit)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024 // 5 MB
  }
});

// Multer error handling wrapper
const handleMulterUpload = (req, res, next) => {
  upload.single('image')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          error: 'Payload Too Large',
          message: 'Image size exceeds the 5 MB maximum allowed limit.'
        });
      }
      return res.status(400).json({
        error: 'Bad Request',
        message: `Upload error: ${err.message}`
      });
    } else if (err) {
      return res.status(400).json({
        error: 'Bad Request',
        message: err.message
      });
    }
    next();
  });
};

/**
 * Route: GET /api/ai/status
 * Public / authenticated status check for AI provider availability.
 */
router.get('/status', getAiStatus);

/**
 * Route: POST /api/ai/classify-waste
 * Guarded by authentication and resident role.
 */
router.post(
  '/classify-waste',
  authenticateToken,
  requireRole('resident'),
  aiRateLimiter,
  handleMulterUpload,
  validateImageUpload,
  classifyWaste
);

/**
 * Route: POST /api/ai/review-report
 * Resident-only AI report quality & writing assistant (Week 7.3).
 * Accepts JSON or multipart/form-data with an optional waste image.
 */
router.post(
  '/review-report',
  authenticateToken,
  requireRole('resident'),
  aiRateLimiter,
  handleMulterUpload,
  validateOptionalImageUpload,
  reviewReport
);

/**
 * Route: POST /api/ai/check-duplicates
 * Resident-only pre-submission duplicate waste report detection (Week 7.4).
 */
router.post(
  '/check-duplicates',
  authenticateToken,
  requireRole('resident'),
  aiRateLimiter,
  handleMulterUpload,
  validateOptionalImageUpload,
  checkDuplicates
);

/**
 * Route: GET /api/ai/duplicates
 * Admin-only listing of potential duplicate report pairs and review statuses (Week 7.4).
 */
router.get(
  '/duplicates',
  authenticateToken,
  requireRole('admin'),
  getAdminDuplicatePairs
);

/**
 * Route: POST /api/ai/duplicates/review
 * Admin-only endpoint to mark a pair as duplicate or not_duplicate (Week 7.4).
 */
router.post(
  '/duplicates/review',
  authenticateToken,
  requireRole('admin'),
  reviewDuplicatePair
);

/**
 * Route: GET /api/ai/admin-insights
 * Admin-only Smart Insights combining deterministic analytics & Gemini recommendations (Week 7.5).
 */
router.get(
  '/admin-insights',
  authenticateToken,
  requireRole('admin'),
  aiRateLimiter,
  getSmartAdminInsights
);

export default router;
