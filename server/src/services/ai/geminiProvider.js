import { WASTE_CLASSIFICATION_PROMPT, buildWastePrediction } from './predictionHelper.js';
import {
  REPORT_QUALITY_PROMPT,
  buildReportReviewUserMessage,
  buildReportQualityAssessment
} from './reportQualityHelper.js';
import {
  DUPLICATE_COMPARISON_PROMPT,
  buildAiDuplicatePromptPayload,
  parseAiDuplicateComparisons
} from './duplicateDetectionHelper.js';
import {
  ADMIN_INSIGHTS_PROMPT,
  parseAdminInsightsAiResponse
} from './adminInsightsHelper.js';

const DEFAULT_GEMINI_MODEL = 'gemini-3-flash-preview';
const FALLBACK_FLASH_MODELS = [
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite'
];
const RETRYABLE_MODEL_STATUSES = new Set([404, 429, 503]);
const modelCooldownUntil = new Map();

export function resetGeminiModelCooldowns() {
  modelCooldownUntil.clear();
}

function normalizeModelName(model) {
  const cleaned = String(model || DEFAULT_GEMINI_MODEL).trim().replace(/^models\//, '');
  return cleaned || DEFAULT_GEMINI_MODEL;
}

function extractApiErrorMessage(errText) {
  if (!errText) return 'Unknown Gemini API error';
  try {
    const parsed = JSON.parse(errText);
    return parsed?.error?.message || errText.slice(0, 200);
  } catch {
    return errText.slice(0, 200);
  }
}

/**
 * Gemini Vision Provider implementation using Google Generative AI REST API.
 */
export class GeminiProvider {
  constructor(apiKey, model = DEFAULT_GEMINI_MODEL) {
    this.apiKey = apiKey;
    this.model = normalizeModelName(model);
    this.name = 'gemini';
  }

  isConfigured() {
    return Boolean(
      this.apiKey &&
      !this.apiKey.includes('placeholder') &&
      !this.apiKey.includes('your-') &&
      this.apiKey.trim().length > 10
    );
  }

  getCandidateModels() {
    const unique = Array.from(new Set([this.model, ...FALLBACK_FLASH_MODELS]));
    const now = Date.now();
    const active = unique.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);
    return active.length > 0 ? active : unique;
  }

  async #requestModelJson({ model, parts, temperature = 0.2, remainingTimeoutMs }) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), remainingTimeoutMs);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey
        },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            temperature,
            responseMimeType: 'application/json'
          }
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        const safeMessage = extractApiErrorMessage(errText);
        const error = new Error(`Gemini API returned status ${response.status}: ${safeMessage}`);
        error.status = response.status;
        throw error;
      }

      const result = await response.json();
      const rawText = result.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!rawText) {
        throw new Error('Gemini API returned an empty prediction.');
      }

      return rawText;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        throw new Error('AI analysis timed out. The model took too long to respond.');
      }
      throw err;
    }
  }

  async #executeWithFallback({ parts, temperature = 0.2, timeoutMs = 20000, formatResponse }) {
    if (!this.isConfigured()) {
      throw new Error('Gemini API key is unconfigured or invalid.');
    }

    const candidates = this.getCandidateModels();
    const deadline = Date.now() + timeoutMs;
    let lastError = null;

    for (let i = 0; i < candidates.length; i++) {
      const candidateModel = candidates[i];
      const remainingTimeoutMs = deadline - Date.now();
      if (remainingTimeoutMs <= 0) {
        throw new Error('AI analysis timed out. The model took too long to respond.');
      }

      const attemptTimeoutMs =
        i < candidates.length - 1 ? Math.min(remainingTimeoutMs, 8000) : remainingTimeoutMs;

      try {
        const rawText = await this.#requestModelJson({
          model: candidateModel,
          parts,
          temperature,
          remainingTimeoutMs: attemptTimeoutMs
        });
        modelCooldownUntil.delete(candidateModel);
        return formatResponse(rawText, candidateModel);
      } catch (err) {
        lastError = err;
        const isTimeout = (err.message || '').toLowerCase().includes('timed out');
        const canFallback =
          i < candidates.length - 1 &&
          (RETRYABLE_MODEL_STATUSES.has(err.status) || isTimeout);

        if (err.status === 429 || err.status === 404) {
          modelCooldownUntil.set(candidateModel, Date.now() + 5 * 60 * 1000);
        } else if (err.status === 503 || isTimeout) {
          modelCooldownUntil.set(candidateModel, Date.now() + 30 * 1000);
        }

        console.warn(
          `[SmartWaste AI] Gemini model "${candidateModel}" failed${err.status ? ` (HTTP ${err.status})` : ''}: ${err.message}${canFallback ? ' — trying fallback Flash model.' : ''}`
        );
        if (!canFallback) {
          throw err;
        }
      }
    }

    throw lastError || new Error('Gemini API request failed.');
  }

  async classifyImage({ buffer, mimeType, timeoutMs = 20000 }) {
    const base64Data = buffer.toString('base64');
    return this.#executeWithFallback({
      parts: [
        { text: WASTE_CLASSIFICATION_PROMPT },
        {
          inline_data: {
            mime_type: mimeType,
            data: base64Data
          }
        }
      ],
      temperature: 0.2,
      timeoutMs,
      formatResponse: (rawText, model) =>
        buildWastePrediction(rawText, { provider: 'gemini', model })
    });
  }

  async reviewReportQuality({ signals, buffer = null, mimeType = null, timeoutMs = 20000 }) {
    const userMessage = buildReportReviewUserMessage({
      title: signals.cleanTitle,
      description: signals.cleanDesc,
      category: signals.cleanCat,
      locationAddress: signals.cleanLoc,
      ward: signals.cleanWard,
      hasImage: Boolean(buffer && mimeType)
    });

    const parts = [
      { text: `${REPORT_QUALITY_PROMPT}\n\n${userMessage}` }
    ];

    if (buffer && mimeType) {
      parts.push({
        inline_data: {
          mime_type: mimeType,
          data: buffer.toString('base64')
        }
      });
    }

    return this.#executeWithFallback({
      parts,
      temperature: 0.25,
      timeoutMs,
      formatResponse: (rawText, model) =>
        buildReportQualityAssessment(rawText, signals, { provider: 'gemini', model })
    });
  }

  async compareDuplicateCandidates({ draft, candidates, newImage = null, candidateImages = [], timeoutMs = 15000 }) {
    const promptText = buildAiDuplicatePromptPayload(draft, candidates);
    const parts = [{ text: `${DUPLICATE_COMPARISON_PROMPT}\n\n${promptText}` }];

    if (newImage?.buffer && newImage?.mimeType) {
      parts.push({ text: 'Image for NEW DRAFT REPORT:' });
      parts.push({
        inline_data: {
          mime_type: newImage.mimeType,
          data: newImage.buffer.toString('base64')
        }
      });
    }

    for (const cImg of candidateImages) {
      if (cImg?.buffer && cImg?.mimeType) {
        parts.push({ text: `Image for EXISTING REPORT [ID: ${cImg.id}]:` });
        parts.push({
          inline_data: {
            mime_type: cImg.mimeType,
            data: cImg.buffer.toString('base64')
          }
        });
      }
    }

    return this.#executeWithFallback({
      parts,
      temperature: 0.1,
      timeoutMs,
      formatResponse: (rawText, model) => ({
        comparisons: parseAiDuplicateComparisons(rawText),
        model
      })
    });
  }

  async generateAdminInsights({ aggregatedMetrics, fallbackInsights, rawMetrics = null, timeoutMs = 18000 }) {
    const promptText = `${ADMIN_INSIGHTS_PROMPT}\n\nAGGREGATED_METRICS_JSON:\n${JSON.stringify(aggregatedMetrics)}`;
    return this.#executeWithFallback({
      parts: [{ text: promptText }],
      temperature: 0.2,
      timeoutMs,
      formatResponse: (rawText, model) => ({
        insights: parseAdminInsightsAiResponse(rawText, fallbackInsights, rawMetrics || aggregatedMetrics),
        model
      })
    });
  }
}
