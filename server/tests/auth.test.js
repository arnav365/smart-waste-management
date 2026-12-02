import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { requireRole } from '../src/middleware/auth.js';

describe('Auth & RBAC Middleware and Routes', () => {
  describe('GET /api/auth/me token authentication guards', () => {
    it('should return 401 when Authorization header is omitted', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
      expect(res.body.message).toMatch(/missing or malformed/i);
    });

    it('should return 401 when Authorization scheme is not Bearer', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Basic dXNlcjpwYXNz');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('should return 401 when Bearer token is empty', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer ');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('should return 401 when token is invalid or fraudulent', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.fake.token.signature');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
      expect(res.body.message).toMatch(/invalid, expired, or revoked/i);
    });
  });

  describe('requireRole middleware unit tests', () => {
    it('should return 401 if req.user is undefined', () => {
      const req = {};
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const next = vi.fn();

      const middleware = requireRole('admin');
      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: 'Unauthorized' })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should return 403 when user with resident role attempts admin access', () => {
      const req = {
        user: { id: 'u-1', email: 'resident@smartwaste.city', role: 'resident' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const next = vi.fn();

      const middleware = requireRole('admin');
      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Forbidden',
          message: expect.stringContaining("requires one of [admin]")
        })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should return 403 when user with worker role attempts admin access', () => {
      const req = {
        user: { id: 'u-2', email: 'worker@smartwaste.city', role: 'worker' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const next = vi.fn();

      const middleware = requireRole('admin');
      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(next).not.toHaveBeenCalled();
    });

    it('should call next() when user has the exact required role', () => {
      const req = {
        user: { id: 'u-3', email: 'admin@smartwaste.city', role: 'admin' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const next = vi.fn();

      const middleware = requireRole('admin');
      middleware(req, res, next);

      expect(res.status).not.toHaveBeenCalled();
      expect(next).toHaveBeenCalledTimes(1);
    });

    it('should allow worker when multiple allowed roles are configured', () => {
      const req = {
        user: { id: 'u-4', email: 'worker@smartwaste.city', role: 'worker' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const next = vi.fn();

      const middleware = requireRole('worker', 'admin');
      middleware(req, res, next);

      expect(res.status).not.toHaveBeenCalled();
      expect(next).toHaveBeenCalledTimes(1);
    });
    it('should return 403 when worker attempts to access resident-only endpoint', () => {
      const req = {
        user: { id: 'w-1', email: 'worker@smartwaste.city', role: 'worker' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const next = vi.fn();

      const middleware = requireRole('resident');
      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Forbidden',
          message: expect.stringContaining("requires one of [resident]")
        })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should return 403 when admin attempts to access resident-only endpoint', () => {
      const req = {
        user: { id: 'a-1', email: 'admin@smartwaste.city', role: 'admin' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const next = vi.fn();

      const middleware = requireRole('resident');
      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Forbidden',
          message: expect.stringContaining("requires one of [resident]")
        })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should return 403 when resident attempts to access worker-only endpoint', () => {
      const req = {
        user: { id: 'r-1', email: 'resident@smartwaste.city', role: 'resident' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const next = vi.fn();

      const middleware = requireRole('worker');
      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Forbidden',
          message: expect.stringContaining("requires one of [worker]")
        })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should allow resident when endpoint requires resident', () => {
      const req = {
        user: { id: 'r-2', email: 'resident@smartwaste.city', role: 'resident' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const next = vi.fn();

      const middleware = requireRole('resident');
      middleware(req, res, next);

      expect(res.status).not.toHaveBeenCalled();
      expect(next).toHaveBeenCalledTimes(1);
    });
  });
});

