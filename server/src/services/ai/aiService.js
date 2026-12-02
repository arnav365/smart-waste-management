import { config } from '../../config/environment.js';
import { GeminiProvider } from './geminiProvider.js';
import { OpenAIProvider } from './openaiProvider.js';
import {
  evaluateReportSignals,
  buildDeterministicReportQualityFallback
} from './reportQualityHelper.js';

let activeProvider = null;

/**
 * Resolves the configured AI provider based on environment variables.
 * Supports hot configuration / test overrides.
 */
export function getAiProvider(forcedProvider = null) {
  if (forcedProvider) {
    return forcedProvider;
  }

  const providerType = (config.ai.provider || 'gemini').toLowerCase();

  if (providerType === 'openai') {
    return new OpenAIProvider(config.ai.openaiApiKey, config.ai.openaiModel);
  }

  // Default to Gemini
  return new GeminiProvider(config.ai.geminiApiKey, config.ai.geminiModel);
}

/**
 * Checks if any valid AI provider is currently configured with a non-placeholder API key.
 *
 * @returns {{ configured: boolean, provider: string }}
 */
export function checkAiConfiguration() {
  const provider = activeProvider || getAiProvider();
  return {
    configured: provider.isConfigured(),
    provider: provider.name
  };
}

/**
 * Main entry point for waste image classification.
 *
 * @param {Object} params
 * @param {Buffer} params.buffer - Image binary buffer
 * @param {string} params.mimeType - Detected MIME type ('image/jpeg', 'image/png', 'image/webp')
 * @param {string} [params.filename] - Original filename
 * @param {Object} [params.customProvider] - Optional provider override for unit testing
 * @returns {Promise<{ success: boolean, prediction?: Object, error?: string, message?: string }>}
 */
export async function classifyWasteImage({ buffer, mimeType, filename: _filename = null, customProvider = null }) {
  const provider = customProvider || activeProvider || getAiProvider();

  if (!provider.isConfigured()) {
    return {
      success: false,
      error: 'AI_PROVIDER_UNAVAILABLE',
      message: 'AI waste classification is not configured on the server. Please set GEMINI_API_KEY in server/.env.'
    };
  }

  try {
    const prediction = await provider.classifyImage({
      buffer,
      mimeType,
      timeoutMs: config.ai.timeoutMs
    });

    return {
      success: true,
      prediction
    };
  } catch (err) {
    return {
      success: false,
      error: 'AI_CLASSIFICATION_FAILED',
      message: err.message || 'An error occurred during AI image classification.'
    };
  }
}

/**
 * Reviews a resident's draft waste report and returns quality scores, missing items,
 * and grounded improvement suggestions (Week 7.3).
 */
export async function reviewReportQuality({
  title = '',
  description = '',
  category = '',
  locationAddress = '',
  ward = '',
  buffer = null,
  mimeType = null,
  customProvider = null
}) {
  const provider = customProvider || activeProvider || getAiProvider();

  if (!provider.isConfigured()) {
    return {
      success: false,
      error: 'AI_PROVIDER_UNAVAILABLE',
      message: 'AI report assistant is not configured on the server. Please configure GEMINI_API_KEY in server/.env.'
    };
  }

  const signals = evaluateReportSignals({
    title,
    description,
    category,
    locationAddress,
    ward,
    hasImage: Boolean(buffer && mimeType)
  });

  try {
    const assessment = await provider.reviewReportQuality({
      signals,
      buffer,
      mimeType,
      timeoutMs: config.ai.timeoutMs
    });

    return {
      success: true,
      assessment
    };
  } catch (err) {
    console.warn('[SmartWaste AI] Report quality AI unavailable; using deterministic fallback:', err.message);
    return {
      success: true,
      assessment: buildDeterministicReportQualityFallback(signals)
    };
  }
}

/**
 * Override active provider (used by unit tests to inject mocks without network requests).
 */
export function setActiveProviderForTesting(provider) {
  activeProvider = provider;
}
