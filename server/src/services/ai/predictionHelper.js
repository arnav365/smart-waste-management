import { mapAiCategory, suggestAlternativeCategories } from './categoryMapper.js';

export const WASTE_CLASSIFICATION_PROMPT = `You are a municipal waste management AI classifier for SmartWaste.
Analyze the photograph of waste/refuse and identify the primary waste material.
You MUST choose the primary "category" and any "alternatives" from these exact categories ONLY:
- General Waste
- Plastics & Packaging
- Paper & Cardboard
- Glass Bottles
- Metal & Scrap
- Organic Compost
- Electronic Waste
- Hazardous Waste
- Construction Waste
- Other

Respond ONLY with a valid JSON object matching this schema (no markdown, no backticks):
{
  "category": "one of the exact categories above",
  "confidence": <number between 0.0 and 1.0>,
  "title": "<concise municipal ticket title, 3 to 10 words>",
  "description": "<informative 1-2 sentence description of the observed waste>",
  "explanation": "<short 1-sentence reasoning for why this category was identified>",
  "alternatives": [
    {
      "category": "<secondary category from the list above when mixed, ambiguous, or multi-material waste is visible>",
      "reason": "<brief 1-sentence explanation of why this alternative may apply>"
    }
  ]
}
If the waste clearly belongs to a single category with high certainty, return "alternatives": [].`;

/**
 * Parses raw LLM JSON text and normalizes the result into a database-safe
 * SmartWaste waste prediction payload (Week 7.1 + Week 7.2).
 */
export function buildWastePrediction(rawText, { provider, model }) {
  let parsed;
  try {
    const cleaned = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(`Failed to parse ${provider === 'openai' ? 'OpenAI' : 'Gemini AI'} JSON response.`);
  }

  const hasConfidence =
    parsed.confidence !== null &&
    parsed.confidence !== undefined &&
    parsed.confidence !== '' &&
    Number.isFinite(Number(parsed.confidence));
  const rawConfidence = hasConfidence ? Number(parsed.confidence) : null;

  const contextText = `${parsed.explanation || ''} ${parsed.description || ''}`.trim();
  const mapping = mapAiCategory(
    parsed.category,
    contextText,
    rawConfidence !== null ? rawConfidence : 0.75
  );

  const normalizedConfidence =
    rawConfidence !== null
      ? Math.round(mapping.confidence * 100) / 100
      : null;

  const isAmbiguous =
    mapping.isAmbiguous ||
    mapping.dbCategory === 'Other' ||
    normalizedConfidence === null ||
    normalizedConfidence < 0.6;

  const alternatives = suggestAlternativeCategories({
    rawAlternatives: parsed.alternatives,
    primaryDbCategory: mapping.dbCategory,
    contextText,
    confidence: normalizedConfidence,
    isAmbiguous
  });

  return {
    category: mapping.label,
    dbCategory: mapping.dbCategory,
    confidence: normalizedConfidence,
    title: parsed.title || `${mapping.label} observed at location`,
    description: parsed.description || `Disposed ${mapping.label} requiring municipal collection.`,
    explanation: parsed.explanation || mapping.safetyNote || `Visual features indicate ${mapping.label}.`,
    alternatives,
    isAmbiguous,
    provider,
    model
  };
}
