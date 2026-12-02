import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { mapAiCategory, suggestAlternativeCategories } from '../src/services/ai/categoryMapper.js';
import { buildWastePrediction } from '../src/services/ai/predictionHelper.js';
import {
  evaluateReportSignals,
  buildReportQualityAssessment
} from '../src/services/ai/reportQualityHelper.js';
import {
  haversineDistanceMeters,
  scoreReportSimilarity,
  computeImageSha256,
  fetchStoredReportImageSafely
} from '../src/services/ai/duplicateDetectionHelper.js';
import {
  setDuplicateProviderForTesting
} from '../src/services/ai/duplicateService.js';
import {
  validateInsightsQueryParams,
  computeDeterministicAdminInsights,
  buildAggregatedPayloadForAi,
  buildDeterministicAiFallback,
  parseAdminInsightsAiResponse
} from '../src/services/ai/adminInsightsHelper.js';
import {
  setInsightsProviderForTesting
} from '../src/services/ai/adminInsightsService.js';
import { detectImageMimeType } from '../src/middleware/imageValidator.js';
import {
  setActiveProviderForTesting
} from '../src/services/ai/aiService.js';
import { GeminiProvider, resetGeminiModelCooldowns } from '../src/services/ai/geminiProvider.js';
import { resetAiRateLimits } from '../src/middleware/rateLimiter.js';

// Sample valid image header buffers
const VALID_JPEG_BUFFER = Buffer.concat([
  Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01]),
  Buffer.alloc(200, 0xAA)
]);

const VALID_PNG_BUFFER = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D]),
  Buffer.alloc(200, 0xBB)
]);

const VALID_WEBP_BUFFER = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.alloc(4, 0x00),
  Buffer.from('WEBP', 'ascii'),
  Buffer.alloc(200, 0xCC)
]);

const FAKE_SPOOFED_BUFFER = Buffer.from('this is just plain text posing as an image', 'utf8');

// Mock tokens for auth testing
const RESIDENT_TOKEN = 'mock-resident-token-valid';
const WORKER_TOKEN = 'mock-worker-token-valid';
const ADMIN_TOKEN = 'mock-admin-token-valid';

const mockDbState = vi.hoisted(() => ({
  wasteReports: [],
  workerProfiles: [],
  duplicateReviews: [],
  simulateMissingReviewsTable: false,
  simulateReviewWriteError: false
}));

// Mock Supabase getUser, profile lookups, and Week 7.4 duplicate tables
vi.mock('../src/lib/supabase.js', () => {
  const buildChain = (table) => {
    if (table === 'waste_reports') {
      const state = { filters: [] };
      const chain = {
        select: () => chain,
        neq: (col, val) => {
          state.filters.push((r) => r[col] !== val);
          return chain;
        },
        eq: (col, val) => {
          state.filters.push((r) => r[col] === val);
          return chain;
        },
        gte: (col, val) => {
          state.filters.push((r) => {
            if (col === 'created_at') return new Date(r[col]).getTime() >= new Date(val).getTime();
            return Number(r[col]) >= Number(val);
          });
          return chain;
        },
        lte: (col, val) => {
          state.filters.push((r) => Number(r[col]) <= Number(val));
          return chain;
        },
        order: () => chain,
        limit: () => chain,
        then: (resolve) => {
          const rows = mockDbState.wasteReports.filter((r) => state.filters.every((fn) => fn(r)));
          return Promise.resolve({ data: rows, error: null }).then(resolve);
        }
      };
      return chain;
    }

    if (table === 'duplicate_reviews') {
      const chain = {
        select: () => chain,
        order: () => chain,
        limit: () => chain,
        upsert: (payload) => ({
          select: () => ({
            single: async () => {
              if (mockDbState.simulateMissingReviewsTable) {
                return { data: null, error: { code: '42P01', message: 'relation "duplicate_reviews" does not exist' } };
              }
              if (mockDbState.simulateReviewWriteError) {
                return { data: null, error: { code: '42501', message: 'new row violates row-level security policy' } };
              }
              const idx = mockDbState.duplicateReviews.findIndex(
                (r) => r.report_id_1 === payload.report_id_1 && r.report_id_2 === payload.report_id_2
              );
              const saved = { id: `rev-${mockDbState.duplicateReviews.length + 1}`, ...payload, updated_at: payload.reviewed_at };
              if (idx >= 0) mockDbState.duplicateReviews[idx] = saved;
              else mockDbState.duplicateReviews.push(saved);
              return { data: saved, error: null };
            }
          })
        }),
        then: (resolve) => {
          if (mockDbState.simulateMissingReviewsTable) {
            return Promise.resolve({
              data: null,
              error: { code: '42P01', message: 'relation "duplicate_reviews" does not exist' }
            }).then(resolve);
          }
          return Promise.resolve({ data: mockDbState.duplicateReviews, error: null }).then(resolve);
        }
      };
      return chain;
    }

    if (table === 'profiles') {
      const chain = {
        select: () => chain,
        eq: () => chain,
        order: () => chain,
        maybeSingle: vi.fn().mockImplementation(async () => ({ data: null, error: null })),
        then: (resolve) => Promise.resolve({ data: mockDbState.workerProfiles, error: null }).then(resolve)
      };
      return chain;
    }

    return {
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockImplementation(async () => ({ data: null, error: null }))
        })
      })
    };
  };

  return {
    getSupabaseClient: (token) => {
      return {
        auth: {
          getUser: vi.fn().mockImplementation(async (providedToken) => {
            const tok = token || providedToken;
            if (tok === RESIDENT_TOKEN) {
              return {
                data: {
                  user: {
                    id: 'res-uuid-1',
                    email: 'resident@smartwaste.city',
                    user_metadata: { role: 'resident' }
                  }
                },
                error: null
              };
            }
            if (tok === WORKER_TOKEN) {
              return {
                data: {
                  user: {
                    id: 'worker-uuid-1',
                    email: 'worker@smartwaste.city',
                    user_metadata: { role: 'worker' }
                  }
                },
                error: null
              };
            }
            if (tok === ADMIN_TOKEN) {
              return {
                data: {
                  user: {
                    id: 'admin-uuid-1',
                    email: 'admin@smartwaste.city',
                    user_metadata: { role: 'admin' }
                  }
                },
                error: null
              };
            }
            return { data: { user: null }, error: { message: 'Invalid token' } };
          })
        },
        from: vi.fn().mockImplementation((table) => buildChain(table))
      };
    },
    getServiceRoleClient: () => ({
      from: vi.fn().mockImplementation((table) => buildChain(table))
    })
  };
});

describe('AI Waste Image Classification (Week 7.1)', () => {
  beforeEach(() => {
    setActiveProviderForTesting(null);
    resetAiRateLimits();
    resetGeminiModelCooldowns();
  });

  afterEach(() => {
    setActiveProviderForTesting(null);
    resetAiRateLimits();
    resetGeminiModelCooldowns();
  });

  describe('Category Mapping Layer (categoryMapper.js)', () => {
    it('should map plastic terms to "Plastic" dbCategory and "Plastics & Packaging" label', () => {
      const res1 = mapAiCategory('Plastics & Packaging', 'Plastic water bottles and wrapping', 0.95);
      expect(res1.dbCategory).toBe('Plastic');
      expect(res1.label).toBe('Plastics & Packaging');
      expect(res1.confidence).toBe(0.95);
      expect(res1.isAmbiguous).toBe(false);

      const res2 = mapAiCategory('polybag and pet bottle debris', '', 0.88);
      expect(res2.dbCategory).toBe('Plastic');
    });

    it('should map organic compost and food scraps correctly', () => {
      const res = mapAiCategory('Organic Compost', 'Decomposing vegetable skins and kitchen refuse', 0.92);
      expect(res.dbCategory).toBe('Organic Waste');
      expect(res.label).toBe('Organic Compost');
    });

    it('should map glass bottles, metal cans, and construction debris', () => {
      expect(mapAiCategory('Glass Bottles').dbCategory).toBe('Glass');
      expect(mapAiCategory('Metal & Scrap').dbCategory).toBe('Metal');
      expect(mapAiCategory('Construction rubble and concrete pieces').dbCategory).toBe('Construction Waste');
      expect(mapAiCategory('Discarded battery cells and electrical cables').dbCategory).toBe('Electronic Waste');
    });

    it('should safely elevate hazardous signals and never classify toxic items as safe general waste', () => {
      const hazardousRes = mapAiCategory(
        'General Waste',
        'Hospital syringe needles and toxic industrial chemical containers spilled on sidewalk',
        0.80
      );
      expect(hazardousRes.dbCategory).toBe('Hazardous Waste');
      expect(hazardousRes.label).toBe('Hazardous Waste');
      expect(hazardousRes.safetyNote).toMatch(/hazardous/i);
    });

    it('should map unrecognized categories to "Other" with isAmbiguous set to true', () => {
      const unknownRes = mapAiCategory('Unidentifiable flying space matter', 'Strange unearthly material', 0.40);
      expect(unknownRes.dbCategory).toBe('Other');
      expect(unknownRes.isAmbiguous).toBe(true);
      expect(unknownRes.safetyNote).toMatch(/manual selection recommended/i);
    });

    it('should flag low confidence predictions as ambiguous even if matched', () => {
      const lowConfRes = mapAiCategory('Plastic', 'Blurry item', 0.45);
      expect(lowConfRes.dbCategory).toBe('Plastic');
      expect(lowConfRes.isAmbiguous).toBe(true);
    });
  });

  describe('Image Binary Magic Number Validation (imageValidator.js)', () => {
    it('should accurately detect JPEG from magic bytes', () => {
      expect(detectImageMimeType(VALID_JPEG_BUFFER)).toBe('image/jpeg');
    });

    it('should accurately detect PNG from magic bytes', () => {
      expect(detectImageMimeType(VALID_PNG_BUFFER)).toBe('image/png');
    });

    it('should accurately detect WebP from RIFF/WEBP magic bytes', () => {
      expect(detectImageMimeType(VALID_WEBP_BUFFER)).toBe('image/webp');
    });

    it('should return null for spoofed text or malformed files', () => {
      expect(detectImageMimeType(FAKE_SPOOFED_BUFFER)).toBeNull();
      expect(detectImageMimeType(Buffer.from([]))).toBeNull();
      expect(detectImageMimeType(Buffer.alloc(8, 0x00))).toBeNull();
    });
  });

  describe('GET /api/ai/status', () => {
    it('should return service operational status and availability', async () => {
      const res = await request(app).get('/api/ai/status');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('status', 'ok');
      expect(res.body).toHaveProperty('aiAvailable');
      expect(res.body).toHaveProperty('activeProvider');
    });
  });

  describe('POST /api/ai/classify-waste Endpoint Security & Guards', () => {
    it('should reject unauthenticated requests with 401 Unauthorized', async () => {
      const res = await request(app)
        .post('/api/ai/classify-waste')
        .attach('image', VALID_JPEG_BUFFER, 'evidence.jpg');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('should reject invalid or forged Bearer tokens with 401', async () => {
      const res = await request(app)
        .post('/api/ai/classify-waste')
        .set('Authorization', 'Bearer forged-bad-token')
        .attach('image', VALID_JPEG_BUFFER, 'evidence.jpg');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('should reject worker role requests with 403 Forbidden (Resident only)', async () => {
      const res = await request(app)
        .post('/api/ai/classify-waste')
        .set('Authorization', `Bearer ${WORKER_TOKEN}`)
        .attach('image', VALID_JPEG_BUFFER, 'evidence.jpg');

      expect(res.status).toBe(403);
      expect(res.body).toHaveProperty('error', 'Forbidden');
      expect(res.body.message).toMatch(/requires one of \[resident\]/i);
    });

    it('should reject admin role requests with 403 Forbidden (Resident only)', async () => {
      const res = await request(app)
        .post('/api/ai/classify-waste')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .attach('image', VALID_JPEG_BUFFER, 'evidence.jpg');

      expect(res.status).toBe(403);
      expect(res.body).toHaveProperty('error', 'Forbidden');
    });
  });

  describe('File Validation & Error Handling in classify-waste', () => {
    it('should return 400 Bad Request when no file is uploaded under field "image"', async () => {
      const res = await request(app)
        .post('/api/ai/classify-waste')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`);

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/no image file uploaded/i);
    });

    it('should return 400 Unsupported Media Type when file has spoofed MIME type or invalid binary signature', async () => {
      const res = await request(app)
        .post('/api/ai/classify-waste')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
        .attach('image', FAKE_SPOOFED_BUFFER, {
          filename: 'fake-photo.jpg',
          contentType: 'image/jpeg'
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/invalid, malformed, or unsupported image/i);
    });

    it('should reject oversized image files exceeding 5 MB limit', async () => {
      // 5.2 MB buffer
      const oversizedBuffer = Buffer.concat([
        Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]),
        Buffer.alloc(5.2 * 1024 * 1024, 0xEE)
      ]);

      const res = await request(app)
        .post('/api/ai/classify-waste')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
        .attach('image', oversizedBuffer, 'oversized.jpg');

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/exceeds the 5 MB maximum/i);
    });
  });

  describe('Provider Availability, Mock Classification & Timeouts', () => {
    it('should return 503 Service Unavailable when AI provider is not configured with an API key', async () => {
      const unconfiguredProvider = {
        name: 'gemini',
        isConfigured: () => false,
        classifyImage: vi.fn()
      };
      setActiveProviderForTesting(unconfiguredProvider);

      const res = await request(app)
        .post('/api/ai/classify-waste')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
        .attach('image', VALID_JPEG_BUFFER, 'waste.jpg');

      expect(res.status).toBe(503);
      expect(res.body).toHaveProperty('success', false);
      expect(res.body.error).toBe('AI_PROVIDER_UNAVAILABLE');
    });

    it('should return 504 Gateway Timeout when AI provider model analysis times out', async () => {
      const timeoutProvider = {
        name: 'gemini',
        isConfigured: () => true,
        classifyImage: vi.fn().mockRejectedValue(new Error('AI analysis timed out. The model took too long to respond.'))
      };
      setActiveProviderForTesting(timeoutProvider);

      const res = await request(app)
        .post('/api/ai/classify-waste')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
        .attach('image', VALID_JPEG_BUFFER, 'waste.jpg');

      expect(res.status).toBe(504);
      expect(res.body).toHaveProperty('success', false);
      expect(res.body.message).toMatch(/timed out/i);
    });

    it('should return 200 with structured JSON on successful image classification', async () => {
      const mockSuccessProvider = {
        name: 'gemini',
        isConfigured: () => true,
        classifyImage: vi.fn().mockResolvedValue({
          category: 'Plastics & Packaging',
          dbCategory: 'Plastic',
          confidence: 0.94,
          title: 'Plastic bottle accumulation near bus stop',
          description: 'A heap of clear plastic bottles and snack wrappers scattered on the curb.',
          explanation: 'Clear beverage PET bottles and low-density packaging film observed.',
          isAmbiguous: false,
          provider: 'gemini'
        })
      };
      setActiveProviderForTesting(mockSuccessProvider);

      const res = await request(app)
        .post('/api/ai/classify-waste')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
        .attach('image', VALID_PNG_BUFFER, 'waste.png');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.prediction).toEqual(
        expect.objectContaining({
          category: 'Plastics & Packaging',
          dbCategory: 'Plastic',
          confidence: 0.94,
          title: 'Plastic bottle accumulation near bus stop',
          isAmbiguous: false
        })
      );
    });
  });

  describe('Rate Limiter Protection (rateLimiter.js)', () => {
    it('should return 429 Too Many Requests when resident exceeds max allowed requests', async () => {
      const mockSuccessProvider = {
        name: 'gemini',
        isConfigured: () => true,
        classifyImage: vi.fn().mockResolvedValue({
          category: 'General Waste',
          dbCategory: 'General Waste',
          confidence: 0.8,
          title: 'Trash pile',
          description: 'Refuse pile',
          explanation: 'Mixed trash',
          isAmbiguous: false
        })
      };
      setActiveProviderForTesting(mockSuccessProvider);

      // Perform 15 allowed requests
      for (let i = 0; i < 15; i++) {
        const res = await request(app)
          .post('/api/ai/classify-waste')
          .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
          .attach('image', VALID_JPEG_BUFFER, 'waste.jpg');
        expect(res.status).toBe(200);
      }

      // 16th request must trigger rate limit
      const rateLimitedRes = await request(app)
        .post('/api/ai/classify-waste')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
        .attach('image', VALID_JPEG_BUFFER, 'waste.jpg');

      expect(rateLimitedRes.status).toBe(429);
      expect(rateLimitedRes.body.error).toBe('Too Many Requests');
      expect(rateLimitedRes.headers).toHaveProperty('retry-after');
    });
  });

  describe('GeminiProvider Request & Model Fallback Behavior', () => {
    let originalFetch;

    beforeEach(() => {
      originalFetch = globalThis.fetch;
    });

    afterEach(() => {
      globalThis.fetch = originalFetch;
      vi.restoreAllMocks();
    });

    it('should strip "models/" prefix, pass API key in x-goog-api-key header, and parse structured prediction', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      category: 'Plastics & Packaging',
                      confidence: 0.91,
                      title: 'Plastic bottles piled near curb',
                      description: 'Several discarded PET bottles accumulated along the sidewalk.',
                      explanation: 'Clear PET beverage bottles are visible in the frame.'
                    })
                  }
                ]
              }
            }
          ]
        })
      });
      globalThis.fetch = fetchMock;

      const provider = new GeminiProvider('test-gemini-api-key-12345', 'models/gemini-3-flash-preview');
      const result = await provider.classifyImage({
        buffer: VALID_PNG_BUFFER,
        mimeType: 'image/png',
        timeoutMs: 5000
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [calledUrl, calledInit] = fetchMock.mock.calls[0];
      expect(calledUrl).toBe(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent'
      );
      expect(calledUrl).not.toContain('key=');
      expect(calledInit.headers['x-goog-api-key']).toBe('test-gemini-api-key-12345');
      expect(result).toEqual(
        expect.objectContaining({
          category: 'Plastics & Packaging',
          dbCategory: 'Plastic',
          confidence: 0.91,
          title: 'Plastic bottles piled near curb',
          provider: 'gemini',
          model: 'gemini-3-flash-preview'
        })
      );
    });

    it('should fall back to a supported Flash model when primary model returns 404 or 503', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 404,
          text: async () => JSON.stringify({ error: { code: 404, message: 'Model not found' } })
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        category: 'Organic Compost',
                        confidence: 0.87,
                        title: 'Organic food scraps beside bin',
                        description: 'Vegetable peels and organic waste spilled next to the street bin.',
                        explanation: 'Organic kitchen waste and leaf matter detected.'
                      })
                    }
                  ]
                }
              }
            ]
          })
        });
      globalThis.fetch = fetchMock;

      const provider = new GeminiProvider('test-gemini-api-key-12345', 'gemini-3-flash-preview');
      const result = await provider.classifyImage({
        buffer: VALID_JPEG_BUFFER,
        mimeType: 'image/jpeg',
        timeoutMs: 5000
      });

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(result.dbCategory).toBe('Organic Waste');
      expect(result.model).toBe('gemini-flash-latest');
    });

    it('should fail fast without retrying fallback models or leaking API key on HTTP 400 location error', async () => {
      const secretKey = 'test-gemini-secret-key-99999';
      const fetchMock = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        text: async () => JSON.stringify({
          error: { code: 400, message: 'User location is not supported for the API use.', status: 'FAILED_PRECONDITION' }
        })
      });
      globalThis.fetch = fetchMock;

      const provider = new GeminiProvider(secretKey, 'gemini-3-flash-preview');
      await expect(
        provider.classifyImage({
          buffer: VALID_JPEG_BUFFER,
          mimeType: 'image/jpeg',
          timeoutMs: 5000
        })
      ).rejects.toThrow(/User location is not supported for the API use/);

      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('Week 7.2 Smart Category Suggestions & Alternatives', () => {
    it('should classify recyclable plastic waste cleanly with empty alternatives on high confidence', () => {
      const prediction = buildWastePrediction(
        JSON.stringify({
          category: 'Plastics & Packaging',
          confidence: 0.94,
          title: 'Discarded plastic bottles by curb',
          description: 'Clear PET beverage bottles stacked near the sidewalk.',
          explanation: 'Visible PET bottles and plastic caps.',
          alternatives: []
        }),
        { provider: 'gemini', model: 'gemini-3-flash-preview' }
      );

      expect(prediction.dbCategory).toBe('Plastic');
      expect(prediction.category).toBe('Plastics & Packaging');
      expect(prediction.isAmbiguous).toBe(false);
      expect(prediction.alternatives).toEqual([]);
    });

    it('should classify organic waste and support valid secondary alternatives when mixed', () => {
      const prediction = buildWastePrediction(
        JSON.stringify({
          category: 'Organic Compost',
          confidence: 0.72,
          title: 'Organic food scraps and cardboard',
          description: 'Decomposing vegetable peels mixed with wet paper cartons.',
          explanation: 'Food waste is primary alongside soaked paper packaging.',
          alternatives: [{ category: 'Paper & Cardboard', reason: 'Wet cardboard boxes visible.' }]
        }),
        { provider: 'gemini', model: 'gemini-3-flash-preview' }
      );

      expect(prediction.dbCategory).toBe('Organic Waste');
      expect(prediction.alternatives.length).toBeGreaterThanOrEqual(1);
      expect(prediction.alternatives[0]).toEqual(
        expect.objectContaining({
          dbCategory: 'Paper',
          category: 'Paper & Cardboard'
        })
      );
    });

    it('should elevate hazardous indicators and never suggest General Waste as an alternative', () => {
      const alts = suggestAlternativeCategories({
        rawAlternatives: ['General Waste', 'Metal & Scrap'],
        primaryDbCategory: 'Hazardous Waste',
        contextText: 'Leaking paint cans and toxic solvent drums',
        confidence: 0.86,
        isAmbiguous: false
      });

      expect(alts.some((a) => a.dbCategory === 'General Waste')).toBe(false);
      expect(alts.some((a) => a.dbCategory === 'Metal')).toBe(true);
    });

    it('should handle missing confidence and ambiguous mixed waste with helpful alternatives', () => {
      const prediction = buildWastePrediction(
        JSON.stringify({
          category: 'Other',
          confidence: null,
          title: 'Mixed refuse heap',
          description: 'Mixed plastic bags, glass jars, and household litter.',
          explanation: 'Multiple waste types combined in a single pile.'
        }),
        { provider: 'gemini', model: 'gemini-3-flash-preview' }
      );

      expect(prediction.dbCategory).toBe('Other');
      expect(prediction.confidence).toBeNull();
      expect(prediction.isAmbiguous).toBe(true);
      expect(prediction.alternatives.length).toBeGreaterThanOrEqual(1);
      expect(prediction.alternatives.some((a) => a.dbCategory === 'Plastic' || a.dbCategory === 'Glass')).toBe(true);
    });
  });

  describe('Week 7.3 AI Report Quality Assistant', () => {
    it('should flag empty description, missing location, and missing image with capped scores', () => {
      const signals = evaluateReportSignals({
        title: '',
        description: '',
        category: 'Plastic',
        locationAddress: '',
        hasImage: false
      });

      expect(signals.descriptionStatus).toBe('empty');
      expect(signals.warnings.some((w) => /empty/i.test(w))).toBe(true);
      expect(signals.warnings.some((w) => /location/i.test(w))).toBe(true);
      expect(signals.warnings.some((w) => /photo/i.test(w))).toBe(true);

      // Even if LLM returns an inflated score, server caps it strictly
      const assessment = buildReportQualityAssessment(
        JSON.stringify({
          qualityScore: 95,
          clarityScore: 95,
          completenessScore: 95,
          summary: 'Draft reviewed.',
          missingInformation: [],
          improvementSuggestions: [],
          improvedTitle: 'Plastic waste issue reported',
          improvedDescription: ''
        }),
        signals,
        { provider: 'gemini', model: 'gemini-3-flash-preview' }
      );

      expect(assessment.qualityScore).toBeLessThanOrEqual(signals.maxScore);
      expect(assessment.clarity.score).toBeLessThanOrEqual(10);
      expect(assessment.clarity.label).toBe('Missing');
      expect(assessment.missingInformation.some((m) => m.key === 'description' && !m.satisfied)).toBe(true);
      expect(assessment.missingInformation.some((m) => m.key === 'location' && !m.satisfied)).toBe(true);
    });

    it('should detect very short and vague descriptions without fabricating details', () => {
      const shortSignals = evaluateReportSignals({
        title: 'Trash',
        description: 'Trash here',
        category: 'General Waste',
        locationAddress: 'MG Road',
        hasImage: false
      });
      expect(shortSignals.descriptionStatus).toBe('too_short');

      const vagueSignals = evaluateReportSignals({
        title: 'Garbage near road',
        description: 'Garbage near road.',
        category: 'General Waste',
        locationAddress: 'MG Road',
        hasImage: false
      });
      expect(vagueSignals.descriptionStatus).toBe('vague');
      expect(vagueSignals.warnings.some((w) => /vague/i.test(w))).toBe(true);
    });

    it('should score clear and complete reports with image and location highly', () => {
      const signals = evaluateReportSignals({
        title: 'Overflowing plastic bottles blocking MG Road sidewalk',
        description:
          'Approximately three bags of crushed PET water bottles and food wrappers are spilling across the pedestrian walkway near Metro Gate 2 since this morning.',
        category: 'Plastic',
        locationAddress: 'Metro Station West Gate, MG Road',
        ward: 'Ward 12 — Central',
        hasImage: true
      });

      expect(signals.descriptionStatus).toBe('clear');
      expect(signals.warnings).toEqual([]);
      expect(signals.maxScore).toBe(100);
      expect(signals.deterministicCompleteness).toBe(100);
    });

    it('should enforce resident authentication and RBAC on POST /api/ai/review-report', async () => {
      const unauth = await request(app)
        .post('/api/ai/review-report')
        .send({ title: 'Test', description: 'Test description' });
      expect(unauth.status).toBe(401);

      const worker = await request(app)
        .post('/api/ai/review-report')
        .set('Authorization', `Bearer ${WORKER_TOKEN}`)
        .send({ title: 'Test', description: 'Test description' });
      expect(worker.status).toBe(403);

      const admin = await request(app)
        .post('/api/ai/review-report')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({ title: 'Test', description: 'Test description' });
      expect(admin.status).toBe(403);
    });

    it('should reject invalid category or spoofed image on POST /api/ai/review-report', async () => {
      const badCategory = await request(app)
        .post('/api/ai/review-report')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
        .send({ title: 'Trash', description: 'Trash on street', category: 'InvalidCategoryXYZ' });
      expect(badCategory.status).toBe(400);

      const spoofedImg = await request(app)
        .post('/api/ai/review-report')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
        .field('title', 'Trash')
        .field('description', 'Trash on street')
        .field('category', 'Plastic')
        .attach('image', FAKE_SPOOFED_BUFFER, {
          filename: 'spoof.jpg',
          contentType: 'image/jpeg'
        });
      expect(spoofedImg.status).toBe(400);
    });

    it('should review draft report without image and ignore client-supplied qualityScore', async () => {
      const mockProvider = {
        name: 'gemini',
        isConfigured: () => true,
        reviewReportQuality: vi.fn().mockImplementation(async ({ signals }) =>
          buildReportQualityAssessment(
            JSON.stringify({
              qualityScore: 55,
              clarityScore: 50,
              completenessScore: 60,
              summary: 'Report identifies waste near road but lacks material and quantity details.',
              missingInformation: ['Specify the type and approximate volume of waste.'],
              improvementSuggestions: ['Describe whether waste blocks pedestrian access.'],
              improvedTitle: 'Waste accumulation reported near provided roadside location',
              improvedDescription:
                'Waste has accumulated beside the roadside near the provided location and requires municipal collection.'
            }),
            signals,
            { provider: 'gemini', model: 'gemini-3-flash-preview' }
          )
        )
      };
      setActiveProviderForTesting(mockProvider);

      const res = await request(app)
        .post('/api/ai/review-report')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
        .send({
          title: 'Garbage',
          description: 'Garbage near road.',
          category: 'General Waste',
          locationAddress: 'Oak Street',
          qualityScore: 99
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.assessment.usedImage).toBe(false);
      expect(res.body.assessment.qualityScore).toBeLessThan(99);
      expect(res.body.assessment.suggestedTitle).toContain('Waste accumulation');
    });

    it('should review draft report with optional valid image attached', async () => {
      const mockProvider = {
        name: 'gemini',
        isConfigured: () => true,
        reviewReportQuality: vi.fn().mockImplementation(async ({ signals, buffer, mimeType }) => {
          expect(buffer).toBeInstanceOf(Buffer);
          expect(mimeType).toBe('image/jpeg');
          return buildReportQualityAssessment(
            JSON.stringify({
              qualityScore: 92,
              clarityScore: 90,
              completenessScore: 95,
              summary: 'Strong, actionable waste report with photo evidence.',
              missingInformation: [],
              improvementSuggestions: [],
              improvedTitle: 'Plastic bottle pile blocking sidewalk on MG Road',
              improvedDescription:
                'A pile of plastic bottles is blocking the sidewalk near MG Road Metro Gate and requires collection.'
            }),
            signals,
            { provider: 'gemini', model: 'gemini-3-flash-preview' }
          );
        })
      };
      setActiveProviderForTesting(mockProvider);

      const res = await request(app)
        .post('/api/ai/review-report')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
        .field('title', 'Plastic bottles blocking MG Road sidewalk')
        .field('description', 'Several plastic bottles are piled along the pedestrian sidewalk near MG Road Metro Gate.')
        .field('category', 'Plastic')
        .field('locationAddress', 'MG Road Metro Gate')
        .attach('image', VALID_JPEG_BUFFER, 'bottles.jpg');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.assessment.usedImage).toBe(true);
      expect(res.body.assessment.qualityScore).toBe(92);
    });

    it('should gracefully fall back to deterministic assessment when Gemini is unavailable on POST /api/ai/review-report', async () => {
      setActiveProviderForTesting({
        name: 'gemini',
        isConfigured: () => true,
        reviewReportQuality: vi.fn().mockRejectedValue(new Error('Gemini rate limit 429'))
      });

      const res = await request(app)
        .post('/api/ai/review-report')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
        .send({
          title: 'Garbage',
          description: 'Garbage near road.',
          category: 'General Waste',
          locationAddress: 'MG Road'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.assessment.provider).toBe('deterministic');
      expect(res.body.assessment.aiEnhanced).toBe(false);
      expect(res.body.assessment.clarity.status).toBe('vague');
      expect(res.body.assessment.warnings.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Week 7.4 AI Duplicate Waste Report Detection', () => {
    const NOW_ISO = new Date().toISOString();
    const REPORT_UUID_1 = '11111111-1111-4111-8111-111111111111';
    const REPORT_UUID_2 = '22222222-2222-4222-8222-222222222222';
    const REPORT_UUID_3 = '33333333-3333-4333-8333-333333333333';
    const REPORT_UUID_4 = '44444444-4444-4444-8444-444444444444';

    beforeEach(() => {
      mockDbState.wasteReports = [
        {
          id: REPORT_UUID_1,
          user_id: 'other-resident-secret-uuid',
          title: 'Overflowing PET plastic bottles outside Metro West Gate',
          description: 'Crushed PET beverage bottles and plastic wrappers piled near Metro West Gate.',
          waste_category: 'Plastic',
          latitude: 12.9716,
          longitude: 77.5946,
          location_address: 'Metro Station West Gate, MG Road',
          ward: 'Ward 12 — Central',
          status: 'submitted',
          image_path: null,
          created_at: NOW_ISO
        },
        {
          id: REPORT_UUID_2,
          user_id: 'another-resident-secret-uuid',
          title: 'Plastic water bottles near Metro West Gate',
          description: 'Plastic beverage bottles scattered beside Metro West Gate sidewalk.',
          waste_category: 'Plastic',
          latitude: 12.9721,
          longitude: 77.5950,
          location_address: 'MG Road Metro West Exit',
          ward: 'Ward 12 — Central',
          status: 'acknowledged',
          image_path: null,
          created_at: NOW_ISO
        },
        {
          id: REPORT_UUID_3,
          user_id: 'third-resident-secret-uuid',
          title: 'Organic fruit peels at Metro West Gate',
          description: 'Decomposing banana peels and kitchen vegetable waste at Metro West Gate.',
          waste_category: 'Organic Waste',
          latitude: 12.9716,
          longitude: 77.5946,
          location_address: 'Metro Station West Gate, MG Road',
          ward: 'Ward 12 — Central',
          status: 'submitted',
          image_path: null,
          created_at: NOW_ISO
        },
        {
          id: REPORT_UUID_4,
          user_id: 'far-resident-secret-uuid',
          title: 'Overflowing PET plastic bottles in Whitefield',
          description: 'Crushed PET beverage bottles and plastic wrappers piled near Tech Park.',
          waste_category: 'Plastic',
          latitude: 12.9950,
          longitude: 77.6500,
          location_address: 'Whitefield Tech Park Gate',
          ward: 'Ward 18 — Whitefield',
          status: 'submitted',
          image_path: null,
          created_at: NOW_ISO
        }
      ];
      mockDbState.duplicateReviews = [];
      mockDbState.simulateMissingReviewsTable = false;
      mockDbState.simulateReviewWriteError = false;
      setDuplicateProviderForTesting({
        name: 'gemini',
        isConfigured: () => false
      });
    });

    afterEach(() => {
      mockDbState.wasteReports = [];
      mockDbState.duplicateReviews = [];
      mockDbState.simulateMissingReviewsTable = false;
      mockDbState.simulateReviewWriteError = false;
      setDuplicateProviderForTesting(null);
    });

    it('should accurately calculate Haversine distance and flag same-location & nearby-location matches', () => {
      const distSame = haversineDistanceMeters(12.9716, 77.5946, 12.9716, 77.5946);
      expect(distSame).toBe(0);

      const distNearby = haversineDistanceMeters(12.9716, 77.5946, 12.9721, 77.5950);
      expect(distNearby).toBeGreaterThan(40);
      expect(distNearby).toBeLessThan(120);

      const match = scoreReportSimilarity(
        {
          title: 'Plastic bottles scattered at Metro Gate',
          description: 'Crushed PET beverage bottles piled at Metro West Gate.',
          category: 'Plastic',
          latitude: 12.9721,
          longitude: 77.5950,
          locationAddress: 'Metro West Gate',
          ward: 'Ward 12 — Central'
        },
        mockDbState.wasteReports[0],
        { radiusMeters: 250 }
      );

      expect(match.isCandidate).toBe(true);
      expect(match.distanceMeters).toBe(distNearby);
      expect(match.score).toBeGreaterThanOrEqual(0.5);
    });

    it('should NOT treat identical descriptions at different distant locations as duplicates', () => {
      const farMatch = scoreReportSimilarity(
        {
          title: 'Overflowing PET plastic bottles',
          description: 'Crushed PET beverage bottles and plastic wrappers piled near Tech Park.',
          category: 'Plastic',
          latitude: 12.9716,
          longitude: 77.5946,
          locationAddress: 'MG Road',
          ward: 'Ward 12 — Central'
        },
        mockDbState.wasteReports[3], // Whitefield (> 6 km away)
        { radiusMeters: 250 }
      );

      expect(farMatch.isCandidate).toBe(false);
      expect(farMatch.distanceMeters).toBeGreaterThan(250);
    });

    it('should NOT flag different specific waste categories at the same location as duplicates', () => {
      const diffCategoryMatch = scoreReportSimilarity(
        {
          title: 'Plastic bottle accumulation',
          description: 'Discarded plastic packaging bottles left on sidewalk.',
          category: 'Plastic',
          latitude: 12.9716,
          longitude: 77.5946,
          locationAddress: 'Metro Station West Gate, MG Road',
          ward: 'Ward 12 — Central'
        },
        mockDbState.wasteReports[2], // Organic Waste at exact same spot
        { radiusMeters: 250 }
      );

      expect(diffCategoryMatch.isCandidate).toBe(false);
    });

    it('should handle missing GPS coordinates gracefully using ward and landmark overlap', () => {
      const missingCoordsMatch = scoreReportSimilarity(
        {
          title: 'Plastic bottles at Metro West Gate',
          description: 'PET beverage bottles piled near Metro West Gate.',
          category: 'Plastic',
          latitude: null,
          longitude: null,
          locationAddress: 'Metro Station West Gate',
          ward: 'Ward 12 — Central'
        },
        mockDbState.wasteReports[0],
        { radiusMeters: 250 }
      );

      expect(missingCoordsMatch.isCandidate).toBe(true);
      expect(missingCoordsMatch.distanceMeters).toBeNull();
    });

    it('should compute SHA-256 image digests and reject arbitrary external image URLs (SSRF safeguard)', async () => {
      const hash1 = computeImageSha256(VALID_JPEG_BUFFER);
      const hash2 = computeImageSha256(Buffer.from(VALID_JPEG_BUFFER));
      expect(hash1).toBe(hash2);
      expect(hash1).toHaveLength(64);

      const blocked = await fetchStoredReportImageSafely('https://evil.example.com/ssrf.jpg', 'https://proj.supabase.co');
      expect(blocked).toBeNull();
    });

    it('should return multiple sanitized duplicate matches on POST /api/ai/check-duplicates without private PII', async () => {
      const res = await request(app)
        .post('/api/ai/check-duplicates')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
        .send({
          title: 'Plastic bottles outside Metro West Gate',
          description: 'Crushed PET beverage bottles and plastic wrappers piled near Metro West Gate.',
          category: 'Plastic',
          locationAddress: 'Metro Station West Gate, MG Road',
          ward: 'Ward 12 — Central',
          latitude: 12.9717,
          longitude: 77.5947
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.hasDuplicates).toBe(true);
      expect(res.body.duplicates.length).toBeGreaterThanOrEqual(2);
      // Must exclude Whitefield report (REPORT_UUID_4) and Organic report (REPORT_UUID_3)
      const returnedIds = res.body.duplicates.map((d) => d.id);
      expect(returnedIds).not.toContain(REPORT_UUID_4);
      expect(returnedIds).not.toContain(REPORT_UUID_3);
      // Privacy check: no user_id or private fields exposed
      expect(JSON.stringify(res.body.duplicates)).not.toContain('secret-uuid');
      expect(res.body.duplicates[0]).not.toHaveProperty('user_id');
    });

    it('should return hasDuplicates: false when no matching nearby report exists', async () => {
      const res = await request(app)
        .post('/api/ai/check-duplicates')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
        .send({
          title: 'Broken glass bottles in Koramangala',
          description: 'Shattered green glass bottles near Koramangala park.',
          category: 'Glass',
          locationAddress: 'Koramangala 4th Block',
          ward: 'Ward 14 — Koramangala',
          latitude: 12.9352,
          longitude: 77.6245
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.hasDuplicates).toBe(false);
      expect(res.body.duplicates).toEqual([]);
    });

    it('should enforce RBAC on duplicate-check (resident only) and admin duplicate review endpoints', async () => {
      const workerDupCheck = await request(app)
        .post('/api/ai/check-duplicates')
        .set('Authorization', `Bearer ${WORKER_TOKEN}`)
        .send({ title: 'Test', description: 'Test waste' });
      expect(workerDupCheck.status).toBe(403);

      const residentAdminList = await request(app)
        .get('/api/ai/duplicates')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`);
      expect(residentAdminList.status).toBe(403);

      const workerAdminList = await request(app)
        .get('/api/ai/duplicates')
        .set('Authorization', `Bearer ${WORKER_TOKEN}`);
      expect(workerAdminList.status).toBe(403);

      const residentReview = await request(app)
        .post('/api/ai/duplicates/review')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`)
        .send({ reportId1: REPORT_UUID_1, reportId2: REPORT_UUID_2, decision: 'duplicate' });
      expect(residentReview.status).toBe(403);
    });

    it('should allow admin to list matched pairs and mark pairs as duplicate or not_duplicate', async () => {
      const listRes = await request(app)
        .get('/api/ai/duplicates')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.success).toBe(true);
      expect(listRes.body.pairs.length).toBeGreaterThanOrEqual(1);
      expect(listRes.body.pairs[0].reviewStatus).toBe('pending');

      // Mark pair as duplicate
      const markDupRes = await request(app)
        .post('/api/ai/duplicates/review')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({
          reportId1: REPORT_UUID_1,
          reportId2: REPORT_UUID_2,
          decision: 'duplicate',
          similarityScore: listRes.body.pairs[0].similarityScore
        });

      expect(markDupRes.status).toBe(200);
      expect(markDupRes.body.persistenceMode).toBe('database');
      expect(markDupRes.body.migrationRequired).toBe(false);
      expect(markDupRes.body.review.review_status).toBe('duplicate');
      expect(markDupRes.body.review.reviewed_by).toBe('admin-uuid-1');
      expect(markDupRes.body.review.reviewed_at).toBeTruthy();

      // Mark pair as not_duplicate
      const markNotDupRes = await request(app)
        .post('/api/ai/duplicates/review')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({
          reportId1: REPORT_UUID_1,
          reportId2: REPORT_UUID_2,
          decision: 'not_duplicate'
        });

      expect(markNotDupRes.status).toBe(200);
      expect(markNotDupRes.body.review.review_status).toBe('not_duplicate');

      // Filter by not_duplicate
      const filteredRes = await request(app)
        .get('/api/ai/duplicates?status=not_duplicate')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
      expect(filteredRes.status).toBe(200);
      expect(filteredRes.body.persistenceMode).toBe('database');
      expect(filteredRes.body.reviewPersistenceAvailable).toBe(true);
      expect(filteredRes.body.pairs.length).toBe(1);
      expect(filteredRes.body.pairs[0].reviewStatus).toBe('not_duplicate');
      // Verify original reports remain intact
      expect(mockDbState.wasteReports).toHaveLength(4);
    });

    it('should return 503 DUPLICATE_MIGRATION_REQUIRED on review write and keep GET informative when migration 009 is missing', async () => {
      mockDbState.simulateMissingReviewsTable = true;

      const listRes = await request(app)
        .get('/api/ai/duplicates')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.migrationRequired).toBe(true);
      expect(listRes.body.persistenceMode).toBe('migration_required');
      expect(listRes.body.reviewPersistenceAvailable).toBe(false);
      expect(listRes.body.pairs.length).toBeGreaterThanOrEqual(1);

      const reviewRes = await request(app)
        .post('/api/ai/duplicates/review')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({
          reportId1: REPORT_UUID_1,
          reportId2: REPORT_UUID_2,
          decision: 'duplicate',
          similarityScore: 0.85
        });

      expect(reviewRes.status).toBe(503);
      expect(reviewRes.body.success).toBe(false);
      expect(reviewRes.body.code).toBe('DUPLICATE_MIGRATION_REQUIRED');
      expect(reviewRes.body.migrationRequired).toBe(true);
      expect(reviewRes.body.message).toMatch(/Migration 009/i);
    });

    it('should return 500 and never report success when Supabase review upsert fails', async () => {
      mockDbState.simulateReviewWriteError = true;

      const reviewRes = await request(app)
        .post('/api/ai/duplicates/review')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({
          reportId1: REPORT_UUID_1,
          reportId2: REPORT_UUID_2,
          decision: 'duplicate',
          similarityScore: 0.75
        });

      expect(reviewRes.status).toBe(500);
      expect(reviewRes.body.success).toBe(false);
      expect(reviewRes.body.error).toBe('Database Error');
    });

    it('should preserve explicit 0 similarityScore instead of replacing it with 0.5', async () => {
      const reviewRes = await request(app)
        .post('/api/ai/duplicates/review')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({
          reportId1: REPORT_UUID_2,
          reportId2: REPORT_UUID_1,
          decision: 'not_duplicate',
          similarityScore: 0
        });

      expect(reviewRes.status).toBe(200);
      expect(reviewRes.body.success).toBe(true);
      expect(reviewRes.body.review.similarity_score).toBe(0);
      // Canonical order enforced regardless of input order
      expect(reviewRes.body.review.report_id_1).toBe(REPORT_UUID_1);
      expect(reviewRes.body.review.report_id_2).toBe(REPORT_UUID_2);
    });
  });

  describe('Week 7.5 AI Smart Admin Insights', () => {
    beforeEach(() => {
      mockDbState.wasteReports = [];
      mockDbState.workerProfiles = [];
      setInsightsProviderForTesting(null);
    });

    afterEach(() => {
      mockDbState.wasteReports = [];
      mockDbState.workerProfiles = [];
      setInsightsProviderForTesting(null);
    });

    it('should enforce admin authorization and block resident/worker/unauthenticated access', async () => {
      const unauth = await request(app).get('/api/ai/admin-insights');
      expect(unauth.status).toBe(401);

      const resident = await request(app)
        .get('/api/ai/admin-insights')
        .set('Authorization', `Bearer ${RESIDENT_TOKEN}`);
      expect(resident.status).toBe(403);

      const worker = await request(app)
        .get('/api/ai/admin-insights')
        .set('Authorization', `Bearer ${WORKER_TOKEN}`);
      expect(worker.status).toBe(403);
    });

    it('should validate date filters, category, and overdueHours with 400 Bad Request', async () => {
      expect(validateInsightsQueryParams({ startDate: 'not-a-date' }).valid).toBe(false);
      expect(
        validateInsightsQueryParams({ startDate: '2026-12-10', endDate: '2026-12-01' }).valid
      ).toBe(false);

      const badDateRes = await request(app)
        .get('/api/ai/admin-insights?startDate=invalid-date')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
      expect(badDateRes.status).toBe(400);

      const invertedDateRes = await request(app)
        .get('/api/ai/admin-insights?startDate=2026-12-10&endDate=2026-12-01')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
      expect(invertedDateRes.status).toBe(400);

      const badCatRes = await request(app)
        .get('/api/ai/admin-insights?category=UnknownFakeCategory')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
      expect(badCatRes.status).toBe(400);
    });

    it('should handle empty analytics datasets safely without fabricating hotspots or statistics', async () => {
      const res = await request(app)
        .get('/api/ai/admin-insights')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.aiStatus).toBe('skipped_no_data');
      expect(res.body.measuredMetrics.insufficientData).toBe(true);
      expect(res.body.measuredMetrics.kpis.totalReports).toBe(0);
      expect(res.body.measuredMetrics.hotspots).toEqual([]);
      expect(res.body.measuredMetrics.unusualPatterns).toEqual([]);
      expect(res.body.aiInsights.recommendations).toEqual([]);
    });

    it('should compute hotspots, delays, worker workload, and unusual patterns deterministically', () => {
      const nowMs = new Date('2026-12-02T12:00:00Z').getTime();
      const hoursAgo = (h) => new Date(nowMs - h * 3600000).toISOString();

      const workers = [
        { id: 'w-1', full_name: 'Ravi Kumar', email: 'ravi@smartwaste.city', ward: 'Ward 12 — Central' },
        { id: 'w-2', full_name: 'Anita Rao', email: 'anita@smartwaste.city', ward: 'Ward 14 — Koramangala' }
      ];

      const reports = [
        // Ward 12 hotspot (5 reports, 4 unresolved, 3 at same address, overdue, hazardous spike, w-1 overloaded)
        { id: 'r1', title: 'Plastic pile 1', waste_category: 'Plastic', status: 'submitted', ward: 'Ward 12 — Central', location_address: 'Metro Gate', assigned_to: null, created_at: hoursAgo(80), updated_at: hoursAgo(80) },
        { id: 'r2', title: 'Plastic pile 2', waste_category: 'Plastic', status: 'assigned', ward: 'Ward 12 — Central', location_address: 'Metro Gate', assigned_to: 'w-1', created_at: hoursAgo(60), updated_at: hoursAgo(50) },
        { id: 'r3', title: 'Hazard drum 1', waste_category: 'Hazardous Waste', status: 'in_progress', ward: 'Ward 12 — Central', location_address: 'Metro Gate', assigned_to: 'w-1', created_at: hoursAgo(60), updated_at: hoursAgo(40) },
        { id: 'r4', title: 'Hazard drum 2', waste_category: 'Hazardous Waste', status: 'assigned', ward: 'Ward 12 — Central', location_address: 'Market Road', assigned_to: 'w-1', created_at: hoursAgo(12), updated_at: hoursAgo(10) },
        { id: 'r5', title: 'Paper resolved', waste_category: 'Paper', status: 'resolved', ward: 'Ward 12 — Central', location_address: 'Side Lane', assigned_to: 'w-1', created_at: hoursAgo(100), updated_at: hoursAgo(90) },
        // Ward 14 smaller resolved volume
        { id: 'r6', title: 'Organic resolved', waste_category: 'Organic Waste', status: 'resolved', ward: 'Ward 14 — Koramangala', location_address: 'Park Ave', assigned_to: 'w-2', created_at: hoursAgo(200), updated_at: hoursAgo(194) },
        { id: 'r7', title: 'Glass resolved', waste_category: 'Glass', status: 'resolved', ward: 'Ward 14 — Koramangala', location_address: '4th Block', assigned_to: 'w-2', created_at: hoursAgo(300), updated_at: hoursAgo(296) }
      ];

      const metrics = computeDeterministicAdminInsights(reports, workers, { overdueHours: 48, nowMs });

      expect(metrics.insufficientData).toBe(false);
      expect(metrics.kpis.totalReports).toBe(7);
      expect(metrics.kpis.resolvedCount).toBe(3);
      expect(metrics.kpis.avgResolutionHours).toBe(6.7);

      // Hotspot severity
      expect(metrics.hotspots[0].ward).toBe('Ward 12 — Central');
      expect(metrics.hotspots[0].severity).toBe('Critical');
      expect(metrics.hotspots[0].unresolvedCount).toBe(4);

      // Overdue reports (> 48h)
      expect(metrics.collectionDelays.overdueCount).toBe(3);
      expect(metrics.collectionDelays.pendingOverdueCount).toBe(1);
      expect(metrics.collectionDelays.assignedOverdueCount).toBe(2);

      // Worker workload imbalance (w-1 has 3 active pending vs w-2 has 0)
      expect(metrics.workerWorkload.hasImbalance).toBe(true);
      expect(metrics.workerWorkload.maxPendingLoad).toBe(3);
      expect(metrics.workerWorkload.minPendingLoad).toBe(0);

      // Unusual patterns (repeated location Metro Gate + elevated Hazardous Waste share)
      expect(metrics.unusualPatterns.some((p) => p.type === 'repeated_location')).toBe(true);
      expect(metrics.unusualPatterns.some((p) => p.type === 'category_anomaly')).toBe(true);

      // Ensure aggregated payload sent to AI contains zero PII (no user_id, no worker email)
      const safeAiPayload = buildAggregatedPayloadForAi(metrics, { ward: 'ALL' });
      expect(JSON.stringify(safeAiPayload)).not.toContain('ravi@smartwaste.city');
      expect(JSON.stringify(safeAiPayload)).not.toContain('user_id');
    });

    it('should fall back gracefully to deterministic insights when Gemini is unavailable', async () => {
      const nowIso = new Date().toISOString();
      const oldIso = new Date(Date.now() - 72 * 3600000).toISOString();
      mockDbState.wasteReports = [
        { id: 'a1', title: 'Pile 1', waste_category: 'Plastic', status: 'submitted', ward: 'Ward 12 — Central', location_address: 'Gate 1', assigned_to: null, created_at: oldIso, updated_at: oldIso },
        { id: 'a2', title: 'Pile 2', waste_category: 'Plastic', status: 'submitted', ward: 'Ward 12 — Central', location_address: 'Gate 1', assigned_to: null, created_at: oldIso, updated_at: oldIso },
        { id: 'a3', title: 'Pile 3', waste_category: 'Plastic', status: 'resolved', ward: 'Ward 12 — Central', location_address: 'Gate 2', assigned_to: 'w-1', created_at: oldIso, updated_at: nowIso }
      ];
      mockDbState.workerProfiles = [
        { id: 'w-1', full_name: 'Crew One', email: 'crew1@smartwaste.city', ward: 'Ward 12 — Central' }
      ];

      setInsightsProviderForTesting({
        name: 'gemini',
        isConfigured: () => true,
        generateAdminInsights: vi.fn().mockRejectedValue(new Error('Gemini service unavailable'))
      });

      const res = await request(app)
        .get('/api/ai/admin-insights')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.aiEnhanced).toBe(false);
      expect(res.body.aiStatus).toBe('fallback');
      expect(res.body.provider).toBe('deterministic');
      expect(res.body.measuredMetrics.kpis.totalReports).toBe(3);
      expect(res.body.aiInsights.recommendations.length).toBeGreaterThanOrEqual(1);
      expect(res.body.aiInsights.recommendations[0].metricEvidence).toBeTruthy();
    });

    it('should return Gemini-enhanced grounded insights when provider succeeds', async () => {
      const oldIso = new Date(Date.now() - 72 * 3600000).toISOString();
      mockDbState.wasteReports = [
        { id: 'b1', title: 'Pile 1', waste_category: 'Plastic', status: 'submitted', ward: 'Ward 12 — Central', location_address: 'Gate 1', assigned_to: null, created_at: oldIso, updated_at: oldIso },
        { id: 'b2', title: 'Pile 2', waste_category: 'Plastic', status: 'assigned', ward: 'Ward 12 — Central', location_address: 'Gate 1', assigned_to: 'w-1', created_at: oldIso, updated_at: oldIso },
        { id: 'b3', title: 'Pile 3', waste_category: 'Plastic', status: 'submitted', ward: 'Ward 12 — Central', location_address: 'Gate 1', assigned_to: null, created_at: oldIso, updated_at: oldIso }
      ];

      setInsightsProviderForTesting({
        name: 'gemini',
        isConfigured: () => true,
        generateAdminInsights: vi.fn().mockResolvedValue({
          model: 'gemini-3-flash-preview',
          insights: {
            executiveSummary: 'Ward 12 — Central accounts for all 3 active reports, all exceeding the 48h threshold.',
            hotspotInterpretation: 'Ward 12 — Central is flagged as High hotspot with 3 unresolved Plastic reports.',
            trendInterpretation: 'All 3 reports occurred in Ward 12 — Central.',
            delayInterpretation: '3 reports exceed 48h without resolution.',
            workloadInterpretation: '2 unassigned reports require dispatch.',
            anomalyInterpretation: 'Gate 1 recorded 3 repeated reports.',
            recommendations: [
              {
                priority: 'high',
                area: 'hotspots',
                title: 'Dispatch crew to Ward 12 — Central Gate 1',
                rationale: 'Prioritize overdue Plastic accumulation at Gate 1.',
                metricEvidence: '3 unresolved Plastic reports at Gate 1 (>72h old).'
              }
            ]
          }
        })
      });

      const res = await request(app)
        .get('/api/ai/admin-insights')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`);

      expect(res.status).toBe(200);
      expect(res.body.aiEnhanced).toBe(true);
      expect(res.body.aiStatus).toBe('active');
      expect(res.body.model).toBe('gemini-3-flash-preview');
      expect(res.body.measuredMetrics.kpis.totalReports).toBe(3);
      expect(res.body.aiInsights.recommendations[0].title).toContain('Ward 12');
    });

    it('should filter out unsupported or hallucinated AI recommendations and fall back to grounded metrics', () => {
      const nowIso = new Date().toISOString();
      const metrics = computeDeterministicAdminInsights(
        [
          { id: 'x1', title: 'Resolved 1', waste_category: 'Plastic', status: 'resolved', ward: 'Ward 12 — Central', location_address: 'A', assigned_to: 'w1', created_at: nowIso, updated_at: nowIso }
        ],
        [],
        { overdueHours: 48 }
      );
      const fallback = buildDeterministicAiFallback(metrics);

      const rawHallucinated = JSON.stringify({
        executiveSummary: '1 resolved report analyzed.',
        recommendations: [
          {
            priority: 'high',
            area: 'hotspots',
            title: 'Deploy trucks to Ward 99 immediately',
            rationale: 'Critical backlog in Ward 99.',
            metricEvidence: 'Ward 99 has 42 unresolved reports.'
          },
          {
            priority: 'medium',
            area: 'trends',
            title: 'Vague unbacked advice',
            rationale: 'Do better.',
            metricEvidence: ''
          }
        ]
      });

      const parsed = parseAdminInsightsAiResponse(rawHallucinated, fallback, metrics);
      expect(parsed.recommendations).toEqual(fallback.recommendations);
      expect(JSON.stringify(parsed.recommendations)).not.toContain('Ward 99');
    });
  });
});
