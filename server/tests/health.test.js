import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('Health API Endpoints', () => {
  it('GET /api/health should return 200 with service status and metadata', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/json/);
    expect(res.body).toHaveProperty('status', 'healthy');
    expect(res.body).toHaveProperty('service', 'smartwaste-api');
    expect(res.body).toHaveProperty('version');
    expect(res.body).toHaveProperty('uptimeSeconds');
    expect(typeof res.body.uptimeSeconds).toBe('number');
    expect(res.body).toHaveProperty('timestamp');
  });

  it('GET /api/health/db should handle unconfigured Supabase gracefully with 503', async () => {
    const res = await request(app).get('/api/health/db');

    // When credentials are not yet set or are default placeholders
    expect([200, 503]).toContain(res.status);
    expect(res.headers['content-type']).toMatch(/json/);

    if (res.status === 503) {
      expect(res.body).toHaveProperty('status');
      expect(['unconfigured', 'unhealthy']).toContain(res.body.status);
      expect(res.body).toHaveProperty('database');
    } else {
      expect(res.body).toHaveProperty('status', 'healthy');
      expect(res.body).toHaveProperty('database', 'connected');
    }
  }, 15000);

  it('GET /api/nonexistent-route should return standardized 404 error JSON', async () => {
    const res = await request(app).get('/api/nonexistent-route');

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('success', false);
    expect(res.body.error).toHaveProperty('status', 404);
    expect(res.body.error.message).toMatch(/Route not found/);
  });
});

describe('CORS Origin Enforcement', () => {
  const originalClientOrigin = process.env.CLIENT_ORIGIN;

  afterEach(() => {
    if (originalClientOrigin === undefined) {
      delete process.env.CLIENT_ORIGIN;
    } else {
      process.env.CLIENT_ORIGIN = originalClientOrigin;
    }
    vi.resetModules();
  });

  it('should allow default local development origins and requests without Origin header', async () => {
    const noOriginRes = await request(app).get('/api/health');
    expect(noOriginRes.status).toBe(200);

    const allowedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowedRes.headers['access-control-allow-credentials']).toBe('true');

    const preflightAllowedRes = await request(app)
      .options('/api/ai/status')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Authorization,Content-Type');
    expect(preflightAllowedRes.status).toBe(204);
    expect(preflightAllowedRes.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(preflightAllowedRes.headers['access-control-allow-credentials']).toBe('true');
    expect(preflightAllowedRes.headers['access-control-allow-methods']).toContain('POST');
    expect(preflightAllowedRes.headers['access-control-allow-headers']).toContain('Authorization');
  });

  it('should reject disallowed CORS origins with HTTP 403 Forbidden on GET and OPTIONS', async () => {
    const getRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://unauthorized.example.com');

    expect(getRes.status).toBe(403);
    expect(getRes.headers['access-control-allow-origin']).toBeUndefined();
    expect(getRes.body).toEqual(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          status: 403,
          message: 'CORS blocked request from origin: https://unauthorized.example.com'
        })
      })
    );

    const preflightRes = await request(app)
      .options('/api/ai/status')
      .set('Origin', 'https://unauthorized.example.com')
      .set('Access-Control-Request-Method', 'GET');

    expect(preflightRes.status).toBe(403);
    expect(preflightRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('should accept comma-separated CLIENT_ORIGIN values and normalize trailing slashes and hide stack in production', async () => {
    const originalNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    process.env.CLIENT_ORIGIN = 'https://smart-waste-management-delta-azure.vercel.app/, https://preview.smartwaste.example.com ';
    try {
      vi.resetModules();
      const { default: customOriginApp } = await import('../src/app.js');

      const firstRes = await request(customOriginApp)
        .get('/api/health')
        .set('Origin', 'https://smart-waste-management-delta-azure.vercel.app');
      expect(firstRes.status).toBe(200);
      expect(firstRes.headers['access-control-allow-origin']).toBe(
        'https://smart-waste-management-delta-azure.vercel.app'
      );

      const secondRes = await request(customOriginApp)
        .get('/api/health')
        .set('Origin', 'https://preview.smartwaste.example.com');
      expect(secondRes.status).toBe(200);
      expect(secondRes.headers['access-control-allow-origin']).toBe(
        'https://preview.smartwaste.example.com'
      );

      const blockedRes = await request(customOriginApp)
        .get('/api/health')
        .set('Origin', 'https://not-in-list.example.com');
      expect(blockedRes.status).toBe(403);
      expect(blockedRes.body.error.stack).toBeUndefined();
    } finally {
      if (originalNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = originalNodeEnv;
      }
    }
  });
});

