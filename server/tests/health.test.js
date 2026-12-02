import { describe, it, expect } from 'vitest';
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

