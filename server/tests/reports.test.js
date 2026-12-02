import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import * as supabaseLib from '../src/lib/supabase.js';
import {
  createReport,
  updateReportStatus,
  getReportById,
  assignReport,
  VALID_CATEGORIES,
  VALID_STATUSES
} from '../src/controllers/reportController.js';

describe('Waste Reports API Endpoints & Controller Validation', () => {
  describe('Authentication Guards (Integration)', () => {
    it('POST /api/reports should return 401 when Authorization header is omitted', async () => {
      const res = await request(app).post('/api/reports').send({
        title: 'Illegal dump',
        waste_category: 'Plastic'
      });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('GET /api/reports/my should return 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/reports/my');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('GET /api/reports should return 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/reports');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('PATCH /api/reports/123/status should return 401 when unauthenticated', async () => {
      const res = await request(app).patch('/api/reports/123/status').send({
        status: 'in_progress'
      });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('GET /api/reports/workers should return 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/reports/workers');

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('PATCH /api/reports/123/assign should return 401 when unauthenticated', async () => {
      const res = await request(app).patch('/api/reports/123/assign').send({
        worker_id: 'worker-uuid-1'
      });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });
  });

  describe('createReport Controller Input Validation', () => {
    it('should reject reports with title shorter than 3 characters', async () => {
      const req = {
        user: { id: 'user-123', role: 'resident' },
        body: {
          title: 'Hi',
          description: 'Valid description here',
          waste_category: 'Plastic',
          latitude: 12.9716,
          longitude: 77.5946,
          location_address: 'MG Road',
          ward: 'Ward 12'
        }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await createReport(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Validation Error',
          details: expect.arrayContaining([expect.stringContaining('Title must be at least 3 characters')])
        })
      );
    });

    it('should reject reports with invalid waste category', async () => {
      const req = {
        user: { id: 'user-123', role: 'resident' },
        body: {
          title: 'Plastic Bottle Dump',
          description: 'Valid description here',
          waste_category: 'Radioactive Waste', // Invalid
          latitude: 12.9716,
          longitude: 77.5946,
          location_address: 'MG Road',
          ward: 'Ward 12'
        }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await createReport(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Validation Error',
          details: expect.arrayContaining([expect.stringContaining('Waste category must be one of')])
        })
      );
    });

    it('should reject reports with invalid latitude or longitude', async () => {
      const req = {
        user: { id: 'user-123', role: 'resident' },
        body: {
          title: 'Plastic Bottle Dump',
          description: 'Valid description here',
          waste_category: 'Plastic',
          latitude: 120.0, // Invalid lat (>90)
          longitude: 'invalid-coord',
          location_address: 'MG Road',
          ward: 'Ward 12'
        }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await createReport(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Validation Error',
          details: expect.arrayContaining([
            expect.stringContaining('Valid latitude between -90 and 90'),
            expect.stringContaining('Valid longitude between -180 and 180')
          ])
        })
      );
    });

    it('should validate all standard waste categories list', () => {
      expect(VALID_CATEGORIES).toContain('General Waste');
      expect(VALID_CATEGORIES).toContain('Plastic');
      expect(VALID_CATEGORIES).toContain('Organic Waste');
      expect(VALID_CATEGORIES).toContain('Hazardous Waste');
      expect(VALID_CATEGORIES).toContain('Construction Waste');
      expect(VALID_CATEGORIES).toContain('Other');
    });
  });

  describe('updateReportStatus Controller Validation', () => {
    it('should reject invalid lifecycle status values', async () => {
      const req = {
        user: { id: 'admin-1', role: 'admin' },
        params: { id: 'rep-1' },
        body: { status: 'destroyed' } // Invalid status
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await updateReportStatus(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Validation Error',
          message: expect.stringContaining('Status must be one of')
        })
      );
    });

    it('should forbid workers from setting status to rejected', async () => {
      const req = {
        user: { id: 'worker-1', role: 'worker' },
        params: { id: 'rep-1' },
        body: { status: 'rejected' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await updateReportStatus(req, res);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Forbidden',
          message: expect.stringContaining('Workers are permitted to update status to')
        })
      );
    });

    it('should validate all supported report statuses', () => {
      expect(VALID_STATUSES).toEqual([
        'submitted',
        'acknowledged',
        'assigned',
        'in_progress',
        'resolved',
        'rejected'
      ]);
    });
  });

  describe('getReportById Ownership Guard', () => {
    it('should reject resident attempting to view another resident report', async () => {
      const mockReport = {
        id: 'report-abc',
        user_id: 'user-999',
        title: 'Private report'
      };

      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue({
        from: vi.fn(() => ({
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({ data: mockReport, error: null })
            }))
          }))
        }))
      });

      const req = {
        user: { id: 'user-123', role: 'resident' }, // Different user
        params: { id: 'report-abc' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await getReportById(req, res);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Forbidden',
          message: 'Access denied: You do not own this report.'
        })
      );
    });
  });

  describe('RLS & Identity Enforcement in createReport', () => {
    it('should pass req.token to getSupabaseClient and override any forged user_id in body', async () => {
      let passedPayload = null;
      const mockInsert = vi.fn((payload) => {
        passedPayload = payload;
        return {
          select: vi.fn(() => ({
            single: vi.fn().mockResolvedValue({
              data: { id: 'rep-success', ...payload },
              error: null
            })
          }))
        };
      });

      const getClientSpy = vi.spyOn(supabaseLib, 'getSupabaseClient').mockImplementation((token) => {
        expect(token).toBe('mock-jwt-token-xyz');
        return {
          from: vi.fn(() => ({
            insert: mockInsert
          }))
        };
      });

      const req = {
        user: { id: 'authenticated-resident-uuid', role: 'resident' },
        token: 'mock-jwt-token-xyz',
        body: {
          user_id: 'malicious-attacker-forged-uuid', // Attempted forgery
          status: 'resolved', // Attempted premature resolution
          title: 'Illegal Plastic Dump',
          description: 'Large pile of plastic bottles near the storm drain',
          waste_category: 'Plastic',
          latitude: 19.0760,
          longitude: 72.8777,
          location_address: '42 Marine Drive',
          ward: 'Ward 1'
        }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await createReport(req, res);

      expect(getClientSpy).toHaveBeenCalledWith('mock-jwt-token-xyz');
      expect(mockInsert).toHaveBeenCalled();
      // Crucial security verification:
      expect(passedPayload.user_id).toBe('authenticated-resident-uuid');
      expect(passedPayload.user_id).not.toBe('malicious-attacker-forged-uuid');
      expect(passedPayload.status).toBe('submitted');
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Waste report submitted successfully.'
        })
      );
    });

    it('should return 500 when Supabase returns an RLS violation error', async () => {
      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue({
        from: vi.fn(() => ({
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({
                data: null,
                error: {
                  code: '42501',
                  message: 'new row violates row-level security policy for table "waste_reports"'
                }
              })
            }))
          }))
        }))
      });

      const req = {
        user: { id: 'user-123', role: 'resident' },
        token: 'invalid-or-unauthorized-token',
        body: {
          title: 'Overflowing Bin',
          description: 'Garbage spilling onto the pavement',
          waste_category: 'General Waste',
          latitude: 19.0760,
          longitude: 72.8777,
          location_address: 'Central Avenue',
          ward: 'Ward 2'
        }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await createReport(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Database Error',
          message: expect.stringContaining('new row violates row-level security policy')
        })
      );
    });
  });

  describe('assignReport Worker Assignment Validation', () => {
    it('should reject assignment when worker_id is missing', async () => {
      const req = {
        user: { id: 'admin-uuid', role: 'admin' },
        token: 'admin-token',
        params: { id: 'rep-1' },
        body: {}
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await assignReport(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Validation Error',
          message: expect.stringContaining('valid worker UUID is required')
        })
      );
    });

    it('should reject assignment if selected account is not a worker', async () => {
      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue({
        from: vi.fn((table) => {
          if (table === 'waste_reports') {
            return {
              select: vi.fn(() => ({
                eq: vi.fn(() => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: 'rep-1', title: 'Plastic dump' },
                    error: null
                  })
                }))
              }))
            };
          }
          if (table === 'profiles') {
            return {
              select: vi.fn(() => ({
                eq: vi.fn(() => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: 'resident-uuid', role: 'resident' }, // Not a worker!
                    error: null
                  })
                }))
              }))
            };
          }
        })
      });

      const req = {
        user: { id: 'admin-uuid', role: 'admin' },
        token: 'admin-token',
        params: { id: 'rep-1' },
        body: { worker_id: 'resident-uuid' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await assignReport(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Invalid Worker',
          message: expect.stringContaining('not a registered municipal collection worker')
        })
      );
    });

    it('should successfully assign report to a valid worker and set status to assigned', async () => {
      let updatePayload = null;
      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue({
        from: vi.fn((table) => {
          if (table === 'waste_reports') {
            return {
              select: vi.fn(() => ({
                eq: vi.fn(() => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: 'rep-1', title: 'Plastic dump', status: 'submitted' },
                    error: null
                  })
                }))
              })),
              update: vi.fn((payload) => {
                updatePayload = payload;
                return {
                  eq: vi.fn(() => ({
                    select: vi.fn(() => ({
                      single: vi.fn().mockResolvedValue({
                        data: { id: 'rep-1', ...payload },
                        error: null
                      })
                    }))
                  }))
                };
              })
            };
          }
          if (table === 'profiles') {
            return {
              select: vi.fn(() => ({
                eq: vi.fn(() => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: 'worker-uuid-1', role: 'worker', full_name: 'Rajesh Kumar', email: 'worker@smartwaste.demo' },
                    error: null
                  })
                }))
              }))
            };
          }
        })
      });

      const req = {
        user: { id: 'admin-uuid', role: 'admin' },
        token: 'admin-token',
        params: { id: 'rep-1' },
        body: {
          worker_id: 'worker-uuid-1',
          assignment_notes: 'High priority clean-up'
        }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await assignReport(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(updatePayload.assigned_to).toBe('worker-uuid-1');
      expect(updatePayload.status).toBe('assigned');
      expect(updatePayload.assignment_notes).toBe('High priority clean-up');
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: expect.stringContaining('Report assigned to worker Rajesh Kumar')
        })
      );
    });
  });

  describe('Worker Scoped Access & Task Completion', () => {
    it('should forbid worker from updating report assigned to another worker', async () => {
      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue({
        from: vi.fn(() => ({
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'rep-1', assigned_to: 'worker-B-uuid', status: 'assigned' },
                error: null
              })
            }))
          }))
        }))
      });

      const req = {
        user: { id: 'worker-A-uuid', role: 'worker' }, // Worker A trying to update Worker B's report
        token: 'worker-token',
        params: { id: 'rep-1' },
        body: { status: 'in_progress' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await updateReportStatus(req, res);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Forbidden',
          message: 'Access denied: You are not assigned to this report.'
        })
      );
    });

    it('should forbid worker from viewing report assigned to another worker', async () => {
      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue({
        from: vi.fn(() => ({
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'rep-1', user_id: 'citizen-1', assigned_to: 'worker-B-uuid' },
                error: null
              })
            }))
          }))
        }))
      });

      const req = {
        user: { id: 'worker-A-uuid', role: 'worker' },
        token: 'worker-token',
        params: { id: 'rep-1' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await getReportById(req, res);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Forbidden',
          message: 'Access denied: You are not assigned to this report.'
        })
      );
    });
  });
});
