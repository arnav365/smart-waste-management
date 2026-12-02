import {
  classifyWasteImage,
  checkAiConfiguration,
  reviewReportQuality
} from '../services/ai/aiService.js';
import { VALID_DB_CATEGORIES } from '../services/ai/reportQualityHelper.js';
import {
  findDuplicateCandidatesForDraft,
  listAdminDuplicatePairs,
  recordAdminDuplicateReview
} from '../services/ai/duplicateService.js';
import { isValidCoordinatePair } from '../services/ai/duplicateDetectionHelper.js';
import { validateInsightsQueryParams } from '../services/ai/adminInsightsHelper.js';
import { generateSmartAdminInsights } from '../services/ai/adminInsightsService.js';

/**
 * Controller: GET /api/ai/status
 * Returns whether AI classification capabilities are configured and active.
 */
export const getAiStatus = async (req, res) => {
  const status = checkAiConfiguration();
  return res.json({
    status: 'ok',
    aiAvailable: status.configured,
    activeProvider: status.provider
  });
};

/**
 * Controller: POST /api/ai/classify-waste
 * Accepts an uploaded waste photograph and returns AI predicted category,
 * confidence, suggested title, description, and visual reasoning.
 */
export const classifyWaste = async (req, res) => {
  try {
    const { configured } = checkAiConfiguration();
    if (!configured) {
      return res.status(503).json({
        success: false,
        error: 'AI_PROVIDER_UNAVAILABLE',
        message: 'AI waste classification is not configured on the server. Please configure GEMINI_API_KEY in server/.env.'
      });
    }

    const { buffer, originalname } = req.file;
    const mimeType = req.detectedMimeType;

    const result = await classifyWasteImage({
      buffer,
      mimeType,
      filename: originalname
    });

    if (!result.success) {
      const isTimeout = (result.message || '').toLowerCase().includes('timed out');
      const statusCode = isTimeout ? 504 : 502;

      return res.status(statusCode).json({
        success: false,
        error: result.error || 'AI_CLASSIFICATION_FAILED',
        message: result.message || 'AI service was unable to analyze this image.'
      });
    }

    return res.json({
      success: true,
      prediction: result.prediction
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected error occurred during image classification.'
    });
  }
};

function sanitizeBoundedString(val, maxLen) {
  if (val === undefined || val === null) return '';
  if (typeof val !== 'string') return null;
  return val.trim().slice(0, maxLen);
}

/**
 * Controller: POST /api/ai/review-report
 * Evaluates draft waste report clarity/completeness and returns grounded writing suggestions (Week 7.3).
 * Never trusts client-provided quality scores.
 */
export const reviewReport = async (req, res) => {
  try {
    const { configured } = checkAiConfiguration();
    if (!configured) {
      return res.status(503).json({
        success: false,
        error: 'AI_PROVIDER_UNAVAILABLE',
        message: 'AI report assistant is not configured on the server. Please configure GEMINI_API_KEY in server/.env.'
      });
    }

    const body = req.body || {};
    const title = sanitizeBoundedString(body.title, 200);
    const description = sanitizeBoundedString(body.description, 2000);
    const category = sanitizeBoundedString(body.category, 80);
    const locationAddress = sanitizeBoundedString(body.locationAddress ?? body.location_address, 300);
    const ward = sanitizeBoundedString(body.ward, 100);

    if ([title, description, category, locationAddress, ward].some((v) => v === null)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Report fields (title, description, category, locationAddress, ward) must be text strings.'
      });
    }

    if (category && !VALID_DB_CATEGORIES.has(category)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Invalid waste category supplied for quality review.'
      });
    }

    const result = await reviewReportQuality({
      title,
      description,
      category,
      locationAddress,
      ward,
      buffer: req.file?.buffer || null,
      mimeType: req.detectedMimeType || null
    });

    if (!result.success) {
      const isTimeout = (result.message || '').toLowerCase().includes('timed out');
      const statusCode = isTimeout ? 504 : 502;

      return res.status(statusCode).json({
        success: false,
        error: result.error || 'AI_REVIEW_FAILED',
        message: result.message || 'AI service was unable to review this report.'
      });
    }

    return res.json({
      success: true,
      assessment: result.assessment
    });
  } catch (err) {
    console.error('[SmartWaste AI] Unexpected error in reviewReport:', err.message);
    return res.status(500).json({
      success: false,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred during report quality review.'
    });
  }
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Controller: POST /api/ai/check-duplicates
 * Checks recent active reports for potential duplicates before resident submission (Week 7.4).
 */
export const checkDuplicates = async (req, res) => {
  try {
    const body = req.body || {};
    const title = sanitizeBoundedString(body.title, 200);
    const description = sanitizeBoundedString(body.description, 2000);
    const category = sanitizeBoundedString(body.category ?? body.waste_category, 80);
    const locationAddress = sanitizeBoundedString(body.locationAddress ?? body.location_address, 300);
    const ward = sanitizeBoundedString(body.ward, 100);

    if ([title, description, category, locationAddress, ward].some((v) => v === null)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Report fields must be valid text strings.'
      });
    }

    if (category && !VALID_DB_CATEGORIES.has(category)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Invalid waste category supplied for duplicate check.'
      });
    }

    const rawLat = body.latitude;
    const rawLng = body.longitude;
    const hasLat = rawLat !== undefined && rawLat !== null && rawLat !== '';
    const hasLng = rawLng !== undefined && rawLng !== null && rawLng !== '';

    if ((hasLat || hasLng) && !isValidCoordinatePair(rawLat, rawLng)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Invalid coordinates. Latitude must be [-90, 90] and longitude must be [-180, 180].'
      });
    }

    const result = await findDuplicateCandidatesForDraft({
      token: req.token,
      draft: {
        title,
        description,
        category,
        locationAddress,
        ward,
        latitude: hasLat ? Number(rawLat) : null,
        longitude: hasLng ? Number(rawLng) : null
      },
      imageBuffer: req.file?.buffer || null,
      imageMimeType: req.detectedMimeType || null
    });

    if (!result.success) {
      return res.status(result.statusCode || 500).json({
        success: false,
        error: result.error || 'DUPLICATE_CHECK_FAILED',
        message: result.message || 'Unable to check for duplicate reports.'
      });
    }

    return res.json(result);
  } catch (err) {
    console.error('[SmartWaste Duplicate] Unexpected error in checkDuplicates:', err.message);
    return res.status(500).json({
      success: false,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred during duplicate detection.'
    });
  }
};

/**
 * Controller: GET /api/ai/duplicates
 * Admin-only endpoint returning potential duplicate pairs for manual review (Week 7.4).
 */
export const getAdminDuplicatePairs = async (req, res) => {
  try {
    const statusFilter = String(req.query?.status || 'all').toLowerCase();
    if (!['all', 'pending', 'duplicate', 'not_duplicate'].includes(statusFilter)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Invalid status filter. Must be all, pending, duplicate, or not_duplicate.'
      });
    }

    const result = await listAdminDuplicatePairs({
      token: req.token,
      statusFilter
    });

    if (!result.success) {
      return res.status(result.statusCode || 500).json({
        success: false,
        error: result.error || 'DUPLICATE_FETCH_FAILED',
        message: result.message || 'Unable to load duplicate pairs.'
      });
    }

    return res.json(result);
  } catch (err) {
    console.error('[SmartWaste Duplicate] Unexpected error in getAdminDuplicatePairs:', err.message);
    return res.status(500).json({
      success: false,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to retrieve duplicate pairs.'
    });
  }
};

/**
 * Controller: POST /api/ai/duplicates/review
 * Admin-only endpoint to mark a report pair as 'duplicate' or 'not_duplicate' (Week 7.4).
 */
export const reviewDuplicatePair = async (req, res) => {
  try {
    const {
      reportId1,
      reportId2,
      decision,
      notes,
      similarityScore,
      distanceMeters,
      matchReasons
    } = req.body || {};

    if (!reportId1 || !reportId2 || !UUID_REGEX.test(String(reportId1)) || !UUID_REGEX.test(String(reportId2))) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Valid reportId1 and reportId2 UUIDs are required.'
      });
    }

    if (String(reportId1) === String(reportId2)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Cannot mark a single report as a duplicate of itself.'
      });
    }

    if (!['duplicate', 'not_duplicate'].includes(decision)) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: 'Decision must be either "duplicate" or "not_duplicate".'
      });
    }

    const result = await recordAdminDuplicateReview({
      token: req.token,
      adminUserId: req.user.id,
      reportId1: String(reportId1),
      reportId2: String(reportId2),
      decision,
      notes,
      similarityScore,
      distanceMeters,
      matchReasons
    });

    if (!result.success) {
      return res.status(result.statusCode || 500).json({
        success: false,
        ...(result.code ? { code: result.code } : {}),
        ...(typeof result.migrationRequired === 'boolean'
          ? { migrationRequired: result.migrationRequired }
          : {}),
        error: result.error || 'REVIEW_SAVE_FAILED',
        message: result.message || 'Unable to save duplicate review decision.'
      });
    }

    return res.json(result);
  } catch (err) {
    console.error('[SmartWaste Duplicate] Unexpected error in reviewDuplicatePair:', err.message);
    return res.status(500).json({
      success: false,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'Failed to record duplicate review decision.'
    });
  }
};

/**
 * Controller: GET /api/ai/admin-insights
 * Admin-only Smart Insights combining deterministic operational metrics with Gemini synthesis (Week 7.5).
 */
export const getSmartAdminInsights = async (req, res) => {
  try {
    const validation = validateInsightsQueryParams(req.query || {});
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        error: 'Bad Request',
        message: validation.message
      });
    }

    const result = await generateSmartAdminInsights({
      token: req.token,
      filters: validation.filters,
      refresh: req.query?.refresh === 'true'
    });

    if (!result.success) {
      return res.status(result.statusCode || 500).json({
        success: false,
        error: result.error || 'ADMIN_INSIGHTS_FAILED',
        message: result.message || 'Unable to generate smart admin insights.'
      });
    }

    return res.json(result);
  } catch (err) {
    console.error('[SmartWaste Insights] Unexpected error in getSmartAdminInsights:', err.message);
    return res.status(500).json({
      success: false,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred while generating smart admin insights.'
    });
  }
};
