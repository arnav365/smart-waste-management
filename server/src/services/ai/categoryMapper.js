/**
 * SmartWaste Category Mapping & Normalization Layer (Week 7.1)
 *
 * Maps AI model predictions to existing SmartWaste database categories
 * and resident UI display labels.
 *
 * Supported Database Categories (from 004_waste_reports.sql):
 * - 'General Waste'
 * - 'Plastic'
 * - 'Paper'
 * - 'Glass'
 * - 'Metal'
 * - 'Organic Waste'
 * - 'Electronic Waste'
 * - 'Hazardous Waste'
 * - 'Construction Waste'
 * - 'Other'
 */

export const CATEGORY_DEFINITIONS = [
  {
    dbValue: 'General Waste',
    label: 'General Waste',
    description: 'Mixed household trash, unsegregated municipal refuse',
    keywords: ['general', 'mixed', 'trash', 'garbage', 'refuse', 'household', 'litter', 'miscellaneous']
  },
  {
    dbValue: 'Plastic',
    label: 'Plastics & Packaging',
    description: 'Bottles, containers, polybags, LDPE film',
    keywords: ['plastic', 'plastics', 'packaging', 'polybag', 'polythene', 'pet bottle', 'pvc', 'wrapper', 'bag', 'container']
  },
  {
    dbValue: 'Paper',
    label: 'Paper & Cardboard',
    description: 'Cartons, office documents, packaging boxes',
    keywords: ['paper', 'cardboard', 'carton', 'box', 'newspaper', 'documents', 'magazines', 'corrugated']
  },
  {
    dbValue: 'Glass',
    label: 'Glass Bottles',
    description: 'Jars, broken glassware, non-hazardous bottles',
    keywords: ['glass', 'bottle', 'bottles', 'jar', 'jars', 'glassware', 'shards']
  },
  {
    dbValue: 'Metal',
    label: 'Metal & Scrap',
    description: 'Tin cans, aluminum wraps, discarded hardware',
    keywords: ['metal', 'scrap', 'can', 'cans', 'tin', 'aluminum', 'iron', 'steel', 'wire', 'hardware']
  },
  {
    dbValue: 'Organic Waste',
    label: 'Organic Compost',
    description: 'Food waste, vegetable peels, market perishables',
    keywords: ['organic', 'food', 'food waste', 'vegetable', 'fruit', 'perishable', 'compost', 'kitchen', 'leaves', 'garden']
  },
  {
    dbValue: 'Electronic Waste',
    label: 'Electronic Waste',
    description: 'Cables, lithium cells, discarded appliances',
    keywords: ['electronic', 'electronics', 'e-waste', 'ewaste', 'battery', 'batteries', 'cable', 'cables', 'computer', 'circuit', 'phone', 'appliance']
  },
  {
    dbValue: 'Hazardous Waste',
    label: 'Hazardous Waste',
    description: 'Chemicals, sanitizers, sharps, paint cans',
    keywords: ['hazardous', 'hazard', 'chemical', 'chemicals', 'toxic', 'biohazard', 'medical', 'hospital', 'syringe', 'sharps', 'paint', 'solvents', 'acid', 'pesticide', 'carcinogen']
  },
  {
    dbValue: 'Construction Waste',
    label: 'Construction Waste',
    description: 'Concrete rubble, tiles, illegal roadside dumping',
    keywords: ['construction', 'debris', 'rubble', 'concrete', 'cement', 'brick', 'bricks', 'tile', 'tiles', 'stone', 'drywall', 'demolition']
  },
  {
    dbValue: 'Other',
    label: 'Other',
    description: 'Special municipal cleanup requests',
    keywords: ['other', 'unclassified', 'unknown', 'ambiguous']
  }
];

// Critical safety check keywords: Never classify hazardous or biohazard items as harmless general waste
const HAZARDOUS_PATTERNS = [
  'chemical',
  'toxic',
  'biohazard',
  'medical',
  'syringe',
  'sharps',
  'poison',
  'carcinogen',
  'battery acid',
  'solvent',
  'flammable liquid'
];

/**
 * Normalizes an arbitrary category string from AI models to SmartWaste categories.
 *
 * @param {string} rawCategory - The category string returned by the AI provider
 * @param {string} [contextText=''] - Additional explanation or description text for safety checks
 * @param {number} [confidence=1.0] - Model confidence score (0.0 to 1.0)
 * @returns {{ dbCategory: string, label: string, confidence: number, isAmbiguous: boolean }}
 */
export function mapAiCategory(rawCategory = '', contextText = '', confidence = 0.8) {
  const normalizedRaw = (rawCategory || '').trim().toLowerCase();
  const normalizedContext = (contextText || '').trim().toLowerCase();

  // Safety Gate: Check if hazardous indicators are present in the AI explanation or category
  const hasHazardousSignals = HAZARDOUS_PATTERNS.some(
    pattern => normalizedRaw.includes(pattern) || normalizedContext.includes(pattern)
  );

  if (hasHazardousSignals) {
    const hazardousDef = CATEGORY_DEFINITIONS.find(c => c.dbValue === 'Hazardous Waste');
    return {
      dbCategory: hazardousDef.dbValue,
      label: hazardousDef.label,
      confidence: Math.max(confidence, 0.85),
      isAmbiguous: false,
      safetyNote: 'Classified under Hazardous Waste due to detected chemical, medical, or toxic indicators.'
    };
  }

  // Exact Match against known db values or labels
  for (const def of CATEGORY_DEFINITIONS) {
    if (
      normalizedRaw === def.dbValue.toLowerCase() ||
      normalizedRaw === def.label.toLowerCase()
    ) {
      return {
        dbCategory: def.dbValue,
        label: def.label,
        confidence: Math.min(Math.max(confidence, 0), 1),
        isAmbiguous: confidence < 0.55
      };
    }
  }

  // Keyword / Substring Match
  for (const def of CATEGORY_DEFINITIONS) {
    if (def.dbValue === 'Other') continue;
    for (const kw of def.keywords) {
      if (normalizedRaw.includes(kw)) {
        return {
          dbCategory: def.dbValue,
          label: def.label,
          confidence: Math.min(Math.max(confidence, 0), 1),
          isAmbiguous: confidence < 0.55
        };
      }
    }
  }

  // Ambiguous or unrecognized category: Map safely to 'Other'
  const otherDef = CATEGORY_DEFINITIONS.find(c => c.dbValue === 'Other');
  return {
    dbCategory: otherDef.dbValue,
    label: otherDef.label,
    confidence: Math.min(confidence, 0.4),
    isAmbiguous: true,
    safetyNote: 'Unable to conclusively categorize with high confidence. Manual selection recommended.'
  };
}

function containsWholeWord(text, keyword) {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

/**
 * Generates deduplicated, database-valid alternative category suggestions
 * when waste is mixed, ambiguous, or contains secondary material signals.
 *
 * @param {Object} params
 * @param {Array<string|{category?: string, reason?: string}>} [params.rawAlternatives=[]]
 * @param {string} params.primaryDbCategory
 * @param {string} [params.contextText='']
 * @param {number|null} [params.confidence=0.8]
 * @param {boolean} [params.isAmbiguous=false]
 * @returns {Array<{ category: string, dbCategory: string, reason: string }>}
 */
export function suggestAlternativeCategories({
  rawAlternatives = [],
  primaryDbCategory,
  contextText = '',
  confidence = 0.8,
  isAmbiguous = false
} = {}) {
  const alternatives = [];
  const seenDbValues = new Set([primaryDbCategory]);
  const isPrimaryHazardous = primaryDbCategory === 'Hazardous Waste';

  const addCandidate = (def, reason) => {
    if (!def || seenDbValues.has(def.dbValue)) return;
    // Never suggest General Waste as a safe fallback for hazardous waste
    if (isPrimaryHazardous && def.dbValue === 'General Waste') return;
    seenDbValues.add(def.dbValue);
    alternatives.push({
      category: def.label,
      dbCategory: def.dbValue,
      reason: reason || def.description
    });
  };

  if (Array.isArray(rawAlternatives)) {
    for (const item of rawAlternatives) {
      if (alternatives.length >= 3) break;
      const rawName = typeof item === 'string' ? item : item?.category;
      const rawReason = typeof item === 'object' && item !== null ? item.reason : '';
      if (!rawName || typeof rawName !== 'string') continue;

      const mapped = mapAiCategory(rawName, '', typeof confidence === 'number' ? confidence : 0.7);
      if (mapped.dbCategory === 'Other' && primaryDbCategory !== 'Other') continue;

      const def = CATEGORY_DEFINITIONS.find((c) => c.dbValue === mapped.dbCategory);
      addCandidate(def, rawReason?.trim());
    }
  }

  // Infer secondary alternatives from context when ambiguous, low-confidence, or explicitly mixed
  const normalizedContext = (contextText || '').toLowerCase();
  const hasMixedSignal =
    isAmbiguous ||
    (typeof confidence === 'number' && confidence < 0.8) ||
    /\b(mixed|combined|alongside|assorted|unclear|various waste)\b/.test(normalizedContext);

  if (hasMixedSignal && alternatives.length < 3) {
    for (const def of CATEGORY_DEFINITIONS) {
      if (alternatives.length >= 3) break;
      if (def.dbValue === 'Other' || seenDbValues.has(def.dbValue)) continue;
      // Avoid generic container words like "bottle"/"bag" causing false cross-material matches
      const specificKeywords = def.keywords.filter(
        (kw) => !['bottle', 'bottles', 'bag', 'container'].includes(kw)
      );
      const matchedKw = specificKeywords.find((kw) => containsWholeWord(normalizedContext, kw));
      if (matchedKw) {
        addCandidate(def, `Secondary visual/context indicator ("${matchedKw}") detected.`);
      }
    }
  }

  // If still ambiguous with no alternatives yet, offer General Waste (unless primary is hazardous/general)
  if (isAmbiguous && alternatives.length === 0 && primaryDbCategory !== 'General Waste' && !isPrimaryHazardous) {
    const generalDef = CATEGORY_DEFINITIONS.find((c) => c.dbValue === 'General Waste');
    addCandidate(generalDef, 'Fallback option when image contents are mixed or unclear.');
  }

  return alternatives.slice(0, 3);
}
