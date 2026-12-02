import { config } from '../../config/environment.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { getAiProvider } from './aiService.js';
import {
  computeDeterministicAdminInsights,
  buildDeterministicAiFallback,
  buildAggregatedPayloadForAi
} from './adminInsightsHelper.js';

const INSIGHTS_CACHE_TTL_MS = 30 * 1000;
const insightsCache = new Map();

let activeInsightsProviderForTesting = null;

export function setInsightsProviderForTesting(provider) {
  activeInsightsProviderForTesting = provider;
  insightsCache.clear();
}

export function clearAdminInsightsCache() {
  insightsCache.clear();
}

/**
 * Generates Admin-only Smart Insights from real database analytics + Gemini narrative synthesis.
 * Strictly separates deterministic measuredMetrics from advisory aiInsights.
 */
export async function generateSmartAdminInsights({
  token,
  filters,
  refresh = false,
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

  const cacheKey = JSON.stringify(filters);
  const canUseCache = !refresh && !activeInsightsProviderForTesting && !supabaseClientOverride;
  if (canUseCache && insightsCache.has(cacheKey)) {
    const cached = insightsCache.get(cacheKey);
    if (Date.now() - cached.cachedAt < INSIGHTS_CACHE_TTL_MS) {
      return { ...cached.payload, cached: true };
    }
    insightsCache.delete(cacheKey);
  }

  // Select only non-PII operational columns (no resident user_id or contact info)
  let query = supabase
    .from('waste_reports')
    .select('id, title, waste_category, status, ward, location_address, assigned_to, created_at, updated_at');

  if (filters.startDate) {
    query = query.gte('created_at', filters.startDate);
  }
  if (filters.endDate) {
    const endInclusive = filters.endDate.includes('T')
      ? filters.endDate
      : `${filters.endDate}T23:59:59.999Z`;
    query = query.lte('created_at', endInclusive);
  }
  if (filters.ward && filters.ward !== 'ALL') {
    query = query.eq('ward', filters.ward);
  }
  if (filters.category && filters.category !== 'ALL') {
    query = query.eq('waste_category', filters.category);
  }

  query = query.order('created_at', { ascending: true }).limit(1000);

  const [{ data: reports, error: reportsError }, { data: workers, error: workersError }] = await Promise.all([
    query,
    supabase
      .from('profiles')
      .select('id, full_name, email, ward')
      .eq('role', 'worker')
      .order('full_name', { ascending: true })
  ]);

  if (reportsError) {
    console.error('[SmartWaste Insights] Failed to query waste_reports:', reportsError.message);
    return {
      success: false,
      statusCode: 500,
      error: 'Database Error',
      message: 'Failed to retrieve operational reports for admin insights.'
    };
  }

  if (workersError) {
    console.warn('[SmartWaste Insights] Worker profiles query warning:', workersError.message);
  }

  const measuredMetrics = computeDeterministicAdminInsights(reports || [], workers || [], {
    overdueHours: filters.overdueHours
  });

  const fallbackInsights = buildDeterministicAiFallback(measuredMetrics);
  let aiInsights = fallbackInsights;
  let aiEnhanced = false;
  let aiStatus = measuredMetrics.kpis.totalReports === 0 ? 'skipped_no_data' : 'fallback';
  let activeModel = null;

  const provider = activeInsightsProviderForTesting || getAiProvider();

  if (
    measuredMetrics.kpis.totalReports > 0 &&
    provider &&
    provider.isConfigured() &&
    typeof provider.generateAdminInsights === 'function'
  ) {
    try {
      const aggregated = buildAggregatedPayloadForAi(measuredMetrics, filters);
      const aiResult = await provider.generateAdminInsights({
        aggregatedMetrics: aggregated,
        fallbackInsights,
        rawMetrics: measuredMetrics,
        timeoutMs: config.ai.timeoutMs || 18000
      });

      if (aiResult?.insights) {
        aiInsights = aiResult.insights;
        aiEnhanced = true;
        aiStatus = 'active';
        activeModel = aiResult.model || null;
      }
    } catch (err) {
      console.warn('[SmartWaste Insights] Gemini synthesis failed; serving deterministic fallback:', err.message);
      aiStatus = 'fallback';
    }
  }

  const responsePayload = {
    success: true,
    analyzedAt: new Date().toISOString(),
    filters,
    aiEnhanced,
    aiStatus,
    provider: aiEnhanced ? provider.name : 'deterministic',
    model: activeModel,
    measuredMetrics,
    aiInsights
  };

  if (!activeInsightsProviderForTesting && !supabaseClientOverride && aiStatus !== 'fallback') {
    if (insightsCache.size >= 20) {
      const oldestKey = insightsCache.keys().next().value;
      insightsCache.delete(oldestKey);
    }
    insightsCache.set(cacheKey, { cachedAt: Date.now(), payload: responsePayload });
  }

  return responsePayload;
}
