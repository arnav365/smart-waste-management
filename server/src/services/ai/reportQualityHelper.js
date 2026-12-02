import { CATEGORY_DEFINITIONS } from './categoryMapper.js';

export const VALID_DB_CATEGORIES = new Set(CATEGORY_DEFINITIONS.map((c) => c.dbValue));

const VAGUE_PATTERNS = [
  /^(garbage|trash|waste|rubbish|litter|dirt|dirty|mess|dump|pile)\b/i,
  /\b(near road|on road|outside|here|some garbage|bad smell)\b/i
];

export const REPORT_QUALITY_PROMPT = `You are a municipal waste grievance writing assistant for SmartWaste.
Evaluate the resident's draft waste report and help improve its clarity and completeness.

STRICT ANTI-FABRICATION RULES:
1. NEVER invent, guess, or add facts, street names, landmarks, waste types, quantities, hazards, or durations that are NOT explicitly stated in the resident's inputs or directly visible in the attached image (if provided).
2. If the resident gave minimal info (for example "Garbage near road." with no image), ONLY rephrase/clarify what they actually provided and mention that additional details would help municipal crews.
3. Keep improvedTitle concise (4 to 12 words) and improvedDescription clear, polite, and factual (1 to 3 sentences).

Respond ONLY with a valid JSON object matching this exact schema (no markdown, no backticks):
{
  "qualityScore": <integer 0 to 100>,
  "clarityScore": <integer 0 to 100>,
  "completenessScore": <integer 0 to 100>,
  "summary": "<1-sentence assessment of the draft report>",
  "missingInformation": ["<short specific missing item>"],
  "improvementSuggestions": ["<short actionable suggestion for the resident>"],
  "improvedTitle": "<clear improved title grounded strictly in provided info/image>",
  "improvedDescription": "<clear improved description grounded strictly in provided info/image>"
}`;

function clampScore(value, fallback = 50) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function getWordCount(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Computes deterministic, server-authoritative signals for report completeness & clarity.
 * Never trusts any client-supplied quality score.
 */
export function evaluateReportSignals({
  title = '',
  description = '',
  category = '',
  locationAddress = '',
  ward = '',
  hasImage = false
}) {
  const cleanTitle = String(title || '').trim();
  const cleanDesc = String(description || '').trim();
  const cleanLoc = String(locationAddress || '').trim();
  const cleanWard = String(ward || '').trim();
  const cleanCat = String(category || '').trim();

  const descWords = getWordCount(cleanDesc);
  const titleWords = getWordCount(cleanTitle);

  const hasTitle = cleanTitle.length >= 3;
  const hasDescription = cleanDesc.length > 0;
  const isVeryShortDescription = hasDescription && (cleanDesc.length < 15 || descWords < 3);
  const isVagueDescription =
    hasDescription &&
    !isVeryShortDescription &&
    descWords <= 9 &&
    VAGUE_PATTERNS.some((re) => re.test(cleanDesc));
  const isVagueOrShort = !hasDescription || isVeryShortDescription || (descWords <= 6 && VAGUE_PATTERNS.some((re) => re.test(cleanDesc)));
  const hasLocation = cleanLoc.length >= 3;
  const hasValidCategory = VALID_DB_CATEGORIES.has(cleanCat);

  let descriptionStatus = 'clear';
  if (!hasDescription) descriptionStatus = 'empty';
  else if (isVeryShortDescription) descriptionStatus = 'too_short';
  else if (isVagueDescription || isVagueOrShort) descriptionStatus = 'vague';

  const warnings = [];
  if (!hasDescription) {
    warnings.push('Description is empty. Add details about the waste type, amount, or obstruction.');
  } else if (isVeryShortDescription) {
    warnings.push('Description is very short. A few more details will help collection crews prepare.');
  } else if (descriptionStatus === 'vague') {
    warnings.push('Description is vague. Mention specific materials, volume, or exact roadside placement.');
  }

  if (!hasLocation) {
    warnings.push('Location address or landmark is missing. Add a street name or drop a map pin.');
  }

  if (!hasImage) {
    warnings.push('No waste photo attached. Adding photographic evidence helps crews verify and prioritize dispatch.');
  }

  const checklist = [
    {
      key: 'title',
      label: 'Clear issue title',
      satisfied: hasTitle && titleWords >= 2,
      detail: hasTitle ? 'Title provided.' : 'Provide a concise 4–10 word title.'
    },
    {
      key: 'description',
      label: 'Descriptive problem details',
      satisfied: descriptionStatus === 'clear',
      detail:
        descriptionStatus === 'clear'
          ? 'Description provides helpful context.'
          : descriptionStatus === 'empty'
          ? 'Description is currently empty.'
          : 'Expand description with material type, scale, or impact.'
    },
    {
      key: 'category',
      label: 'Valid waste category',
      satisfied: hasValidCategory,
      detail: hasValidCategory ? `Selected: ${cleanCat}` : 'Select one of the 10 municipal categories.'
    },
    {
      key: 'location',
      label: 'Location / street landmark',
      satisfied: hasLocation,
      detail: hasLocation ? 'Location landmark provided.' : 'Enter an address or nearby landmark.'
    },
    {
      key: 'image',
      label: 'Photographic evidence',
      satisfied: Boolean(hasImage),
      detail: hasImage ? 'Waste photo attached.' : 'Optional, but strongly improves triage speed.'
    }
  ];

  // Calculate strict upper bounds so missing/empty fields cannot receive artificially high scores
  let maxScore = 100;
  if (!hasDescription) maxScore -= 45;
  else if (isVeryShortDescription) maxScore -= 30;
  else if (descriptionStatus === 'vague') maxScore -= 20;
  if (!hasTitle) maxScore -= 15;
  if (!hasLocation) maxScore -= 20;
  if (!hasImage) maxScore -= 12;

  const satisfiedCount = checklist.filter((item) => item.satisfied).length;
  const deterministicCompleteness = Math.round((satisfiedCount / checklist.length) * 100);

  return {
    cleanTitle,
    cleanDesc,
    cleanLoc,
    cleanWard,
    cleanCat,
    hasTitle,
    hasDescription,
    hasLocation,
    hasImage: Boolean(hasImage),
    hasValidCategory,
    descriptionStatus,
    warnings,
    checklist,
    maxScore: Math.max(10, maxScore),
    deterministicCompleteness
  };
}

/**
 * Formats the text prompt context passed to the multimodal LLM.
 */
export function buildReportReviewUserMessage({
  title,
  description,
  category,
  locationAddress,
  ward,
  hasImage
}) {
  return [
    'Review this SmartWaste resident draft report:',
    `- Title: ${title ? `"${title}"` : '(empty)'}`,
    `- Selected Category: ${category || '(not selected)'}`,
    `- Location / Landmark: ${locationAddress ? `"${locationAddress}"` : '(missing)'}`,
    `- Municipal Ward: ${ward || '(not specified)'}`,
    `- Description: ${description ? `"${description}"` : '(empty)'}`,
    `- Waste Image Attached: ${hasImage ? 'Yes (analyze the attached image alongside text without inventing unseen facts)' : 'No'}`
  ].join('\n');
}

function getScoreBand(score) {
  if (score >= 85) return 'Strong';
  if (score >= 65) return 'Good';
  if (score >= 40) return 'Needs Improvement';
  return 'Incomplete';
}

function getClarityLabel(score, status) {
  if (status === 'empty') return 'Missing';
  if (score >= 80 && status === 'clear') return 'Clear';
  if (score >= 55) return 'Moderate';
  return 'Needs Detail';
}

function getCompletenessLabel(score) {
  if (score >= 85) return 'Complete';
  if (score >= 55) return 'Partial';
  return 'Incomplete';
}

/**
 * Parses LLM JSON output and merges it with server-side validation & anti-inflation bounds.
 */
export function buildReportQualityAssessment(rawText, signals, { provider, model }) {
  let parsed;
  try {
    const cleaned = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(`Failed to parse ${provider === 'openai' ? 'OpenAI' : 'Gemini AI'} report quality JSON response.`);
  }

  const rawClarity = clampScore(parsed.clarityScore, signals.descriptionStatus === 'clear' ? 75 : 35);
  const clarityCap =
    signals.descriptionStatus === 'empty'
      ? 10
      : signals.descriptionStatus === 'too_short'
      ? 45
      : signals.descriptionStatus === 'vague'
      ? 60
      : 100;
  const clarityScore = Math.min(rawClarity, clarityCap);

  const rawCompleteness = clampScore(parsed.completenessScore, signals.deterministicCompleteness);
  const completenessScore = Math.min(rawCompleteness, Math.min(100, signals.deterministicCompleteness + 10));

  const rawOverall = clampScore(
    parsed.qualityScore,
    Math.round((clarityScore + completenessScore) / 2)
  );
  const qualityScore = Math.min(rawOverall, signals.maxScore);

  const aiMissing = Array.isArray(parsed.missingInformation)
    ? parsed.missingInformation.filter((item) => typeof item === 'string' && item.trim())
    : [];
  const serverMissing = signals.checklist
    .filter((item) => !item.satisfied)
    .map((item) => item.detail);

  const missingSummary = Array.from(new Set([...serverMissing, ...aiMissing])).slice(0, 6);

  const aiSuggestions = Array.isArray(parsed.improvementSuggestions)
    ? parsed.improvementSuggestions.filter((item) => typeof item === 'string' && item.trim())
    : [];
  const improvementSuggestions = Array.from(new Set([...signals.warnings, ...aiSuggestions])).slice(0, 6);

  const suggestedTitle =
    typeof parsed.improvedTitle === 'string' && parsed.improvedTitle.trim().length >= 3
      ? parsed.improvedTitle.trim()
      : signals.cleanTitle || `${signals.cleanCat || 'Waste'} issue reported`;

  const suggestedDescription =
    typeof parsed.improvedDescription === 'string' && parsed.improvedDescription.trim().length >= 5
      ? parsed.improvedDescription.trim()
      : signals.cleanDesc;

  return {
    qualityScore,
    qualityBand: getScoreBand(qualityScore),
    summary:
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim()
        : `Report quality scored ${qualityScore}/100 (${getScoreBand(qualityScore)}).`,
    clarity: {
      score: clarityScore,
      label: getClarityLabel(clarityScore, signals.descriptionStatus),
      status: signals.descriptionStatus
    },
    completeness: {
      score: completenessScore,
      label: getCompletenessLabel(completenessScore)
    },
    warnings: signals.warnings,
    missingInformation: signals.checklist,
    missingSummary,
    improvementSuggestions,
    suggestedTitle,
    suggestedDescription,
    originalTitle: signals.cleanTitle,
    originalDescription: signals.cleanDesc,
    usedImage: signals.hasImage,
    aiEnhanced: true,
    provider,
    model
  };
}

/**
 * Deterministic fallback assessment when Gemini is unavailable or quota-limited.
 */
export function buildDeterministicReportQualityFallback(signals) {
  const clarityScore =
    signals.descriptionStatus === 'empty'
      ? 10
      : signals.descriptionStatus === 'too_short'
      ? 35
      : signals.descriptionStatus === 'vague'
      ? 55
      : 85;
  const completenessScore = signals.deterministicCompleteness;
  const qualityScore = Math.min(
    signals.maxScore,
    Math.round((clarityScore + completenessScore) / 2)
  );
  const missingSummary = signals.checklist
    .filter((item) => !item.satisfied)
    .map((item) => item.detail);

  const suggestedTitle =
    signals.cleanTitle && signals.cleanTitle.length >= 6
      ? signals.cleanTitle
      : `${signals.cleanCat || 'Waste'} issue${signals.cleanLoc ? ` near ${signals.cleanLoc}` : ''}`;

  let suggestedDescription = signals.cleanDesc;
  if (signals.descriptionStatus === 'vague' || signals.descriptionStatus === 'too_short') {
    const locSuffix = signals.cleanLoc ? ` near ${signals.cleanLoc}` : '';
    suggestedDescription = `${signals.cleanCat || 'Waste'} accumulation reported${locSuffix} based on resident input (${signals.cleanDesc}). Please add exact volume or obstruction details if applicable.`;
  }

  return {
    qualityScore,
    qualityBand: getScoreBand(qualityScore),
    summary: `Deterministic draft check scored ${qualityScore}/100 (${getScoreBand(qualityScore)}).`,
    clarity: {
      score: clarityScore,
      label: getClarityLabel(clarityScore, signals.descriptionStatus),
      status: signals.descriptionStatus
    },
    completeness: {
      score: completenessScore,
      label: getCompletenessLabel(completenessScore)
    },
    warnings: signals.warnings,
    missingInformation: signals.checklist,
    missingSummary,
    improvementSuggestions: [...signals.warnings],
    suggestedTitle,
    suggestedDescription,
    originalTitle: signals.cleanTitle,
    originalDescription: signals.cleanDesc,
    usedImage: signals.hasImage,
    aiEnhanced: false,
    provider: 'deterministic',
    model: null
  };
}
