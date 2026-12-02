import { config } from '../../config/environment.js';
import { getSupabaseClient, getServiceRoleClient } from '../../lib/supabase.js';
import { getAiProvider } from './aiService.js';
import {
  isValidCoordinatePair,
  getGeoBoundingBox,
  scoreReportSimilarity,
  computeImageSha256,
  fetchStoredReportImageSafely,
  sanitizeCandidateForResident,
  buildDuplicatePairKey,
  formatDistanceLabel
} from './duplicateDetectionHelper.js';

const REPORT_PUBLIC_SAFE_COLUMNS =
  'id, title, description, waste_category, latitude, longitude, location_address, ward, status, image_path, created_at';

let activeDuplicateProviderForTesting = null;

export function setDuplicateProviderForTesting(provider) {
  activeDuplicateProviderForTesting = provider;
}

function isMissingTableError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('duplicate_reviews') && (msg.includes('does not exist') || msg.includes('schema cache'))
  );
}

/**
 * Checks recent active reports for potential duplicates before resident submission.
 * Never exposes private resident/worker identities.
 */
export async function findDuplicateCandidatesForDraft({
  token,
  draft,
  imageBuffer = null,
  imageMimeType = null,
  supabaseClientOverride = null
}) {
  const supabase = supabaseClientOverride || getServiceRoleClient() || getSupabaseClient(token);
  if (!supabase) {
    return {
      success: false,
      statusCode: 503,
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    };
  }

  const radiusMeters = config.ai.duplicateRadiusMeters || 250;
  const windowDays = config.ai.duplicateWindowDays || 14;
  const cutoffIso = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000).toISOString();

  let query = supabase
    .from('waste_reports')
    .select(REPORT_PUBLIC_SAFE_COLUMNS)
    .neq('status', 'rejected')
    .gte('created_at', cutoffIso)
    .order('created_at', { ascending: false })
    .limit(150);

  if (isValidCoordinatePair(draft.latitude, draft.longitude)) {
    const bbox = getGeoBoundingBox(draft.latitude, draft.longitude, radiusMeters);
    if (bbox) {
      query = query
        .gte('latitude', bbox.minLat)
        .lte('latitude', bbox.maxLat)
        .gte('longitude', bbox.minLng)
        .lte('longitude', bbox.maxLng);
    }
  } else if (draft.ward) {
    query = query.eq('ward', draft.ward);
  }

  const { data: recentReports, error } = await query;
  if (error) {
    console.error('[SmartWaste Duplicate] Database query failed:', error.message);
    return {
      success: false,
      statusCode: 500,
      error: 'Database Error',
      message: 'Unable to query recent reports for duplicate detection.'
    };
  }

  const scored = [];
  for (const existing of recentReports || []) {
    const match = scoreReportSimilarity(draft, existing, {
      radiusMeters,
      timeWindowDays: windowDays
    });
    if (match.isCandidate) {
      scored.push({ report: existing, match });
    }
  }

  scored.sort((a, b) => b.match.score - a.match.score);
  const topShortlist = scored.slice(0, 5);

  if (topShortlist.length === 0) {
    return {
      success: true,
      hasDuplicates: false,
      duplicates: [],
      searchRadiusMeters: radiusMeters,
      aiAssisted: false
    };
  }

  // Image hash + optional Gemini visual/semantic comparison
  const newImageSha256 = imageBuffer ? computeImageSha256(imageBuffer) : null;
  const candidateImages = [];

  if (newImageSha256) {
    const imageCandidates = topShortlist.filter((c) => Boolean(c.report.image_path)).slice(0, 2);
    for (const item of imageCandidates) {
      const fetched = await fetchStoredReportImageSafely(item.report.image_path, config.supabase.url);
      if (fetched) {
        if (fetched.sha256 === newImageSha256) {
          item.match.imageMatch = true;
          item.match.score = Math.min(1, Math.round((item.match.score + 0.25) * 100) / 100);
          item.match.reasons.push('Identical photographic evidence detected (content hash match).');
        }
        candidateImages.push({ id: item.report.id, buffer: fetched.buffer, mimeType: fetched.mimeType });
      }
    }
  }

  let aiAssisted = false;
  const aiProvider = activeDuplicateProviderForTesting || getAiProvider();
  if (aiProvider && aiProvider.isConfigured() && typeof aiProvider.compareDuplicateCandidates === 'function') {
    try {
      const aiResult = await aiProvider.compareDuplicateCandidates({
        draft,
        candidates: topShortlist,
        newImage: imageBuffer && imageMimeType ? { buffer: imageBuffer, mimeType: imageMimeType } : null,
        candidateImages,
        timeoutMs: Math.min(config.ai.timeoutMs || 15000, 15000)
      });

      const compMap = new Map(
        (aiResult?.comparisons || []).map((c) => [String(c.id), c])
      );

      for (const item of topShortlist) {
        const aiVerdict = compMap.get(String(item.report.id));
        if (!aiVerdict) continue;
        aiAssisted = true;
        if (aiVerdict.reason) {
          item.match.aiReason = String(aiVerdict.reason).trim();
        }
        if (aiVerdict.imageMatch) {
          item.match.imageMatch = true;
          if (!item.match.reasons.some((r) => /photo|image/i.test(r))) {
            item.match.reasons.push('Uploaded photo visually matches existing report evidence.');
          }
        }
        if (typeof aiVerdict.semanticScore === 'number' && Number.isFinite(aiVerdict.semanticScore)) {
          const clampedAi = Math.max(0, Math.min(1, aiVerdict.semanticScore));
          item.match.score = Math.round((item.match.score * 0.6 + clampedAi * 0.4) * 100) / 100;
        }
      }
    } catch (err) {
      console.warn('[SmartWaste Duplicate] AI comparison skipped (deterministic fallback used):', err.message);
    }
  }

  topShortlist.sort((a, b) => b.match.score - a.match.score);
  const duplicates = topShortlist.map((item) => sanitizeCandidateForResident(item.report, item.match));

  return {
    success: true,
    hasDuplicates: duplicates.length > 0,
    duplicates,
    searchRadiusMeters: radiusMeters,
    aiAssisted
  };
}

/**
 * Admin: Generates potential duplicate report pairs from recent reports and merges
 * existing review decisions from public.duplicate_reviews (or memory fallback).
 */
export async function listAdminDuplicatePairs({ token, statusFilter = 'all', supabaseClientOverride = null }) {
  const supabase = supabaseClientOverride || getSupabaseClient(token);
  if (!supabase) {
    return {
      success: false,
      statusCode: 503,
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    };
  }

  const radiusMeters = config.ai.duplicateRadiusMeters || 250;
  const windowDays = Math.max(config.ai.duplicateWindowDays || 14, 30);
  const cutoffIso = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000).toISOString();

  const { data: reports, error: reportsError } = await supabase
    .from('waste_reports')
    .select(REPORT_PUBLIC_SAFE_COLUMNS)
    .neq('status', 'rejected')
    .gte('created_at', cutoffIso)
    .order('created_at', { ascending: false })
    .limit(100);

  if (reportsError) {
    console.error('[SmartWaste Duplicate] Admin reports fetch error:', reportsError.message);
    return {
      success: false,
      statusCode: 500,
      error: 'Database Error',
      message: 'Failed to retrieve reports for duplicate analysis.'
    };
  }

  // Load persisted reviews
  let persistenceMode = 'database';
  let migrationRequired = false;
  const reviewMap = new Map();

  const { data: dbReviews, error: reviewsError } = await supabase
    .from('duplicate_reviews')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(200);

  if (reviewsError) {
    if (isMissingTableError(reviewsError)) {
      persistenceMode = 'migration_required';
      migrationRequired = true;
    } else {
      console.warn('[SmartWaste Duplicate] Warning loading duplicate_reviews:', reviewsError.message);
      persistenceMode = 'unavailable';
    }
  } else {
    for (const row of dbReviews || []) {
      const [id1, id2] = buildDuplicatePairKey(row.report_id_1, row.report_id_2);
      reviewMap.set(`${id1}::${id2}`, row);
    }
  }

  const list = reports || [];
  const pairs = [];

  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const rA = list[i];
      const rB = list[j];
      const match = scoreReportSimilarity(rA, rB, {
        radiusMeters,
        timeWindowDays: windowDays
      });

      if (!match.isCandidate) continue;

      const [id1, id2] = buildDuplicatePairKey(rA.id, rB.id);
      const firstReport = String(rA.id) === id1 ? rA : rB;
      const secondReport = String(rA.id) === id1 ? rB : rA;
      const existingReview = reviewMap.get(`${id1}::${id2}`) || null;

      const reviewStatus = existingReview?.review_status || 'pending';
      if (statusFilter && statusFilter !== 'all' && reviewStatus !== statusFilter) {
        continue;
      }

      pairs.push({
        pairKey: `${id1}::${id2}`,
        reportId1: id1,
        reportId2: id2,
        report1: firstReport,
        report2: secondReport,
        similarityScore: match.score,
        similarityPercent: Math.round(match.score * 100),
        distanceMeters: match.distanceMeters,
        distanceLabel: formatDistanceLabel(match.distanceMeters),
        matchReasons: match.reasons,
        reviewStatus,
        reviewedBy: existingReview?.reviewed_by || null,
        reviewedAt: existingReview?.reviewed_at || null,
        notes: existingReview?.notes || ''
      });
    }
  }

  pairs.sort((a, b) => {
    if (a.reviewStatus === 'pending' && b.reviewStatus !== 'pending') return -1;
    if (a.reviewStatus !== 'pending' && b.reviewStatus === 'pending') return 1;
    return b.similarityScore - a.similarityScore;
  });

  return {
    success: true,
    pairs: pairs.slice(0, 50),
    persistenceMode,
    migrationRequired,
    reviewPersistenceAvailable: persistenceMode === 'database'
  };
}

function normalizeSimilarityScore(similarityScore) {
  if (similarityScore === null || similarityScore === undefined || similarityScore === '') {
    return 0.5;
  }
  const numericScore = Number(similarityScore);
  if (!Number.isFinite(numericScore)) {
    return 0.5;
  }
  return Math.max(0, Math.min(1, numericScore));
}

/**
 * Admin: Records a 'duplicate' or 'not_duplicate' review decision in Supabase
 * without deleting or merging reports. Requires Migration 009 (public.duplicate_reviews).
 */
export async function recordAdminDuplicateReview({
  token,
  adminUserId,
  reportId1,
  reportId2,
  decision,
  notes = '',
  similarityScore = 0.5,
  distanceMeters = null,
  matchReasons = [],
  supabaseClientOverride = null
}) {
  const supabase = supabaseClientOverride || getSupabaseClient(token);
  if (!supabase) {
    return {
      success: false,
      statusCode: 503,
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    };
  }

  const [id1, id2] = buildDuplicatePairKey(reportId1, reportId2);
  const reviewedAt = new Date().toISOString();
  const payload = {
    report_id_1: id1,
    report_id_2: id2,
    similarity_score: normalizeSimilarityScore(similarityScore),
    distance_meters: distanceMeters !== null && distanceMeters !== undefined ? Number(distanceMeters) : null,
    match_reasons: Array.isArray(matchReasons) ? matchReasons : [],
    review_status: decision,
    reviewed_by: adminUserId,
    reviewed_at: reviewedAt,
    notes: notes ? String(notes).trim().slice(0, 500) : null
  };

  const { data, error } = await supabase
    .from('duplicate_reviews')
    .upsert(payload, { onConflict: 'report_id_1,report_id_2' })
    .select('*')
    .single();

  if (error) {
    if (isMissingTableError(error)) {
      return {
        success: false,
        statusCode: 503,
        code: 'DUPLICATE_MIGRATION_REQUIRED',
        error: 'Service Unavailable',
        migrationRequired: true,
        message: 'Duplicate review persistence requires database Migration 009 (server/migrations/009_duplicate_detection.sql) to be applied in Supabase.'
      };
    }

    console.error('[SmartWaste Duplicate] Error saving review decision:', error.message);
    return {
      success: false,
      statusCode: 500,
      error: 'Database Error',
      message: 'Failed to save duplicate review decision.'
    };
  }

  return {
    success: true,
    review: data,
    persistenceMode: 'database',
    migrationRequired: false
  };
}
