import crypto from 'crypto';
import { VALID_DB_CATEGORIES } from './reportQualityHelper.js';
import { detectImageMimeType } from '../../middleware/imageValidator.js';

const EARTH_RADIUS_METERS = 6371000;

const TEXT_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'near', 'from', 'that', 'this', 'have', 'has',
  'been', 'are', 'was', 'were', 'into', 'onto', 'beside', 'along', 'around',
  'outside', 'road', 'street', 'lane', 'area', 'ward', 'sector', 'city',
  'waste', 'garbage', 'trash', 'rubbish', 'litter', 'refuse', 'pile', 'heap',
  'accumulated', 'accumulation', 'located', 'reported', 'requires', 'collection',
  'please', 'collect', 'cleaning', 'cleanup', 'municipal', 'issue', 'problem',
  'some', 'there', 'here', 'very', 'much', 'many', 'also', 'next'
]);

const ADDRESS_STOPWORDS = new Set([
  'road', 'rd', 'street', 'st', 'lane', 'ln', 'avenue', 'ave', 'boulevard', 'blvd',
  'near', 'opposite', 'opp', 'behind', 'front', 'gate', 'circle', 'plaza', 'ward', 'sector'
]);

export const DUPLICATE_COMPARISON_PROMPT = `You are a municipal waste duplicate-detection assistant for SmartWaste.
Compare a NEW draft waste report against existing nearby candidate reports and assess whether any candidate describes the SAME physical waste incident.

STRICT RULES:
1. Only mark isLikelyDuplicate=true if they appear to describe the same waste pile/incident at the same or immediately adjacent spot.
2. Different waste materials (e.g., E-Waste vs Organic food waste) or different distinct spots are NOT duplicates.
3. If images are provided, compare actual visual content (waste type, container, surroundings), NEVER filenames.
4. Keep "reason" concise (1 short sentence).

Respond ONLY with valid JSON (no markdown, no backticks):
{
  "comparisons": [
    {
      "id": "<candidate report id>",
      "isLikelyDuplicate": <boolean>,
      "semanticScore": <number 0.0 to 1.0>,
      "imageMatch": <boolean>,
      "reason": "<1-sentence explanation>"
    }
  ]
}`;

export function isValidCoordinatePair(lat, lng) {
  if (lat === null || lat === undefined || lng === null || lng === undefined || lat === '' || lng === '') {
    return false;
  }
  const nLat = Number(lat);
  const nLng = Number(lng);
  return (
    Number.isFinite(nLat) &&
    Number.isFinite(nLng) &&
    nLat >= -90 &&
    nLat <= 90 &&
    nLng >= -180 &&
    nLng <= 180
  );
}

/**
 * Calculates great-circle distance in meters using the Haversine formula.
 */
export function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
  if (!isValidCoordinatePair(lat1, lng1) || !isValidCoordinatePair(lat2, lng2)) {
    return null;
  }

  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLng = toRad(Number(lng2) - Number(lng1));
  const rLat1 = toRad(Number(lat1));
  const rLat2 = toRad(Number(lat2));

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(EARTH_RADIUS_METERS * c);
}

/**
 * Computes a bounding box around (lat, lng) for indexed SQL pre-filtering.
 */
export function getGeoBoundingBox(lat, lng, radiusMeters = 250) {
  if (!isValidCoordinatePair(lat, lng)) return null;
  const nLat = Number(lat);
  const nLng = Number(lng);
  const latDelta = radiusMeters / 111320;
  const cosLat = Math.max(0.1, Math.cos((nLat * Math.PI) / 180));
  const lngDelta = radiusMeters / (111320 * cosLat);

  return {
    minLat: nLat - latDelta,
    maxLat: nLat + latDelta,
    minLng: nLng - lngDelta,
    maxLng: nLng + lngDelta
  };
}

export function tokenizeMeaningfulText(text, stopwords = TEXT_STOPWORDS) {
  if (!text || typeof text !== 'string') return new Set();
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 3 && !stopwords.has(tok));
  return new Set(tokens);
}

export function computeTokenJaccard(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

export function computeImageSha256(buffer) {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) return null;
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function formatDistanceLabel(distanceMeters) {
  if (distanceMeters === null || distanceMeters === undefined) {
    return 'Approximate distance unavailable';
  }
  if (distanceMeters < 20) return 'Same spot (< 20m away)';
  if (distanceMeters < 1000) return `~${distanceMeters}m away`;
  return `~${(distanceMeters / 1000).toFixed(1)} km away`;
}

function getCategoryCompatibility(catA, catB) {
  if (!catA || !catB) return { compatible: false, exact: false, score: 0 };
  if (catA === catB) return { compatible: true, exact: true, score: 1 };

  const generic = new Set(['General Waste', 'Other']);
  if (generic.has(catA) || generic.has(catB)) {
    return { compatible: true, exact: false, score: 0.45 };
  }

  return { compatible: false, exact: false, score: 0 };
}

/**
 * Evaluates deterministic spatial, category, address, recency, and text similarity
 * between a draft/report A and an existing report B.
 * Enforces strict false-positive safeguards.
 */
export function scoreReportSimilarity(draft, existing, options = {}) {
  const radiusMeters = options.radiusMeters || 250;
  const maxAgeDays = options.timeWindowDays || 14;

  // Exclude rejected reports from duplicate warnings
  if (existing.status === 'rejected') {
    return { isCandidate: false, score: 0 };
  }

  // 1. Temporal check
  const nowMs = options.nowMs || Date.now();
  const existingMs = existing.created_at ? new Date(existing.created_at).getTime() : nowMs;
  const draftMs = draft.created_at ? new Date(draft.created_at).getTime() : nowMs;
  const ageDiffHours = Math.abs(draftMs - existingMs) / (1000 * 60 * 60);
  if (ageDiffHours > maxAgeDays * 24) {
    return { isCandidate: false, score: 0 };
  }

  // 2. Geographic / location gate
  const hasDraftCoords = isValidCoordinatePair(draft.latitude, draft.longitude);
  const hasExistingCoords = isValidCoordinatePair(existing.latitude, existing.longitude);
  const distanceMeters =
    hasDraftCoords && hasExistingCoords
      ? haversineDistanceMeters(draft.latitude, draft.longitude, existing.latitude, existing.longitude)
      : null;

  if (distanceMeters !== null && distanceMeters > radiusMeters) {
    // Safeguard: never treat reports from different locations as duplicates merely for matching text
    return { isCandidate: false, score: 0, distanceMeters };
  }

  const draftWard = String(draft.ward || '').trim().toLowerCase();
  const existingWard = String(existing.ward || '').trim().toLowerCase();
  const sameWard = Boolean(draftWard && existingWard && draftWard === existingWard);

  const addrTokensA = tokenizeMeaningfulText(draft.locationAddress || draft.location_address || '', ADDRESS_STOPWORDS);
  const addrTokensB = tokenizeMeaningfulText(existing.location_address || '', ADDRESS_STOPWORDS);
  const addrSimilarity = computeTokenJaccard(addrTokensA, addrTokensB);

  // Missing coordinates fallback gate: require same ward OR strong address overlap
  if (distanceMeters === null) {
    if (!sameWard && addrSimilarity < 0.35) {
      return { isCandidate: false, score: 0, distanceMeters: null };
    }
    if (sameWard && addrTokensA.size > 0 && addrTokensB.size > 0 && addrSimilarity < 0.2) {
      // Same broad ward but clearly different street addresses
      return { isCandidate: false, score: 0, distanceMeters: null };
    }
  }

  // 3. Category compatibility gate
  const draftCat = draft.category || draft.waste_category || '';
  const existingCat = existing.waste_category || '';
  const catCompat = getCategoryCompatibility(draftCat, existingCat);

  const textA = tokenizeMeaningfulText(`${draft.title || ''} ${draft.description || ''}`);
  const textB = tokenizeMeaningfulText(`${existing.title || ''} ${existing.description || ''}`);
  const textSimilarity = computeTokenJaccard(textA, textB);

  // Safeguard: incompatible specific categories at same location are not duplicates unless text strongly overlaps
  if (!catCompat.compatible && textSimilarity < 0.7) {
    return { isCandidate: false, score: 0, distanceMeters };
  }

  // 4. Composite deterministic score
  let geoScore = 0;
  if (distanceMeters !== null) {
    geoScore = Math.max(0, 1 - distanceMeters / radiusMeters);
  } else {
    geoScore = sameWard ? 0.45 + addrSimilarity * 0.4 : addrSimilarity * 0.7;
  }

  const recencyScore = ageDiffHours <= 48 ? 1 : Math.max(0.2, 1 - ageDiffHours / (maxAgeDays * 24));
  const score =
    geoScore * 0.42 +
    catCompat.score * 0.28 +
    textSimilarity * 0.22 +
    recencyScore * 0.08;

  const reasons = [];
  if (distanceMeters !== null) {
    if (distanceMeters <= 50) {
      reasons.push(`Reported at virtually the same location (${formatDistanceLabel(distanceMeters)}).`);
    } else {
      reasons.push(`Reported nearby (${formatDistanceLabel(distanceMeters)}).`);
    }
  } else if (sameWard) {
    reasons.push(`Same municipal ward (${existing.ward})${addrSimilarity >= 0.3 ? ' with matching landmark terms' : ''}.`);
  }

  if (catCompat.exact) {
    reasons.push(`Matching waste category (${existingCat}).`);
  } else if (catCompat.compatible) {
    reasons.push(`Related waste category (${existingCat}).`);
  }

  if (textSimilarity >= 0.25) {
    reasons.push('Similar incident description keywords.');
  }

  if (ageDiffHours <= 24) {
    reasons.push('Submitted within the last 24 hours.');
  }

  // Threshold requires meaningful combined signal (prevents weak ward-only noise)
  const threshold = distanceMeters !== null ? 0.45 : 0.5;
  const isCandidate = score >= threshold && (catCompat.exact || textSimilarity >= 0.2 || (distanceMeters !== null && distanceMeters <= 60));

  return {
    isCandidate,
    score: Math.round(score * 100) / 100,
    distanceMeters,
    textSimilarity: Math.round(textSimilarity * 100) / 100,
    catExact: catCompat.exact,
    reasons
  };
}

/**
 * Safely fetches a stored report image ONLY from the configured Supabase Storage bucket.
 * Prevents SSRF and verifies binary magic bytes before returning.
 */
export async function fetchStoredReportImageSafely(imagePath, supabaseUrl, fetchImpl = fetch) {
  if (!imagePath || !supabaseUrl || typeof imagePath !== 'string') return null;
  if (/^https?:\/\//i.test(imagePath)) return null; // Reject arbitrary external URLs

  const safePath = imagePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const baseUrl = supabaseUrl.replace(/\/+$/, '');
  const storageUrl = `${baseUrl}/storage/v1/object/public/waste-reports/${safePath}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  try {
    const res = await fetchImpl(storageUrl, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) return null;

    const arrayBuf = await res.arrayBuffer();
    if (arrayBuf.byteLength > 5 * 1024 * 1024) return null;
    const buffer = Buffer.from(arrayBuf);
    const mimeType = detectImageMimeType(buffer);
    if (!mimeType) return null;

    return { buffer, mimeType, sha256: computeImageSha256(buffer) };
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}

/**
 * Strips all private reporter/worker identifiers before returning candidate reports to residents.
 */
export function sanitizeCandidateForResident(report, matchMeta) {
  return {
    id: report.id,
    referenceCode: `#${String(report.id).slice(0, 8).toUpperCase()}`,
    title: report.title,
    wasteCategory: report.waste_category,
    locationAddress: report.location_address,
    ward: report.ward,
    status: report.status,
    createdAt: report.created_at,
    distanceMeters: matchMeta.distanceMeters,
    distanceLabel: formatDistanceLabel(matchMeta.distanceMeters),
    similarityScore: matchMeta.score,
    similarityPercent: Math.round(matchMeta.score * 100),
    matchReasons: matchMeta.reasons || [],
    explanation:
      matchMeta.aiReason ||
      (matchMeta.reasons && matchMeta.reasons.length > 0
        ? matchMeta.reasons.join(' ')
        : 'Similar location and waste category reported recently.'),
    imageMatched: Boolean(matchMeta.imageMatch)
  };
}

export function buildDuplicatePairKey(idA, idB) {
  const sA = String(idA);
  const sB = String(idB);
  return sA < sB ? [sA, sB] : [sB, sA];
}

export function validateCategoryIfPresent(category) {
  if (!category) return true;
  return VALID_DB_CATEGORIES.has(category);
}

export function buildAiDuplicatePromptPayload(draft, candidates) {
  const lines = [
    'NEW DRAFT REPORT:',
    `- Title: ${draft.title || '(none)'}`,
    `- Category: ${draft.category || '(none)'}`,
    `- Location: ${draft.locationAddress || '(none)'}`,
    `- Ward: ${draft.ward || '(none)'}`,
    `- Description: ${draft.description || '(none)'}`,
    '',
    'EXISTING CANDIDATE REPORTS:'
  ];

  for (const c of candidates) {
    lines.push(
      `[ID: ${c.report.id}] Title: "${c.report.title}" | Category: ${c.report.waste_category} | Location: "${c.report.location_address}" | Distance: ${formatDistanceLabel(c.match.distanceMeters)} | Status: ${c.report.status} | Description: "${String(c.report.description || '').slice(0, 300)}"`
    );
  }

  return lines.join('\n');
}

export function parseAiDuplicateComparisons(rawText) {
  try {
    const cleaned = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    if (!Array.isArray(parsed?.comparisons)) return [];
    return parsed.comparisons;
  } catch {
    return [];
  }
}
