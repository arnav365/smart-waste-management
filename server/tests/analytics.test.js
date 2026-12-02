import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import * as supabaseLib from '../src/lib/supabase.js';
import {
  getAdminAnalytics,
  getWorkerAnalytics,
  getResidentAnalytics
} from '../src/controllers/analyticsController.js';

describe('Analytics & Operational Intelligence API (Week 5)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Authentication & Role Guards (Integration)', () => {
    it('GET /api/analytics/admin should return 401 when Authorization header is omitted', async () => {
      const res = await request(app).get('/api/analytics/admin');
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('GET /api/analytics/worker should return 401 when Authorization header is omitted', async () => {
      const res = await request(app).get('/api/analytics/worker');
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('GET /api/analytics/resident should return 401 when Authorization header is omitted', async () => {
      const res = await request(app).get('/api/analytics/resident');
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });
  });

  describe('Role-Based Access Control on Analytics Endpoints', () => {
    it('should deny resident from accessing admin analytics (403 Forbidden)', async () => {
      const req = {
        user: { id: 'resident-uuid-1', role: 'resident', email: 'resident@smartwaste.city' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const next = vi.fn();

      const { requireRole } = await import('../src/middleware/auth.js');
      const guard = requireRole('admin');
      guard(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: 'Forbidden' })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should deny worker from accessing admin analytics (403 Forbidden)', async () => {
      const req = {
        user: { id: 'worker-uuid-1', role: 'worker', email: 'worker@smartwaste.city' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const next = vi.fn();

      const { requireRole } = await import('../src/middleware/auth.js');
      const guard = requireRole('admin');
      guard(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: 'Forbidden' })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should deny resident from accessing worker analytics (403 Forbidden)', async () => {
      const req = {
        user: { id: 'resident-uuid-1', role: 'resident', email: 'resident@smartwaste.city' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const next = vi.fn();

      const { requireRole } = await import('../src/middleware/auth.js');
      const guard = requireRole('worker');
      guard(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: 'Forbidden' })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('should deny worker from accessing resident analytics (403 Forbidden)', async () => {
      const req = {
        user: { id: 'worker-uuid-1', role: 'worker', email: 'worker@smartwaste.city' }
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };
      const next = vi.fn();

      const { requireRole } = await import('../src/middleware/auth.js');
      const guard = requireRole('resident');
      guard(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: 'Forbidden' })
      );
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('getAdminAnalytics Controller Calculations', () => {
    const mockReports = [
      {
        id: 'r-1',
        title: 'Dump in park',
        waste_category: 'Plastic',
        status: 'submitted',
        ward: 'Ward 1',
        assigned_to: null,
        created_at: '2026-11-20T10:00:00Z'
      },
      {
        id: 'r-2',
        title: 'Overflowing bin',
        waste_category: 'Organic Waste',
        status: 'assigned',
        ward: 'Ward 1',
        assigned_to: 'worker-1',
        created_at: '2026-11-21T11:00:00Z'
      },
      {
        id: 'r-3',
        title: 'Metal scrap',
        waste_category: 'Metal',
        status: 'in_progress',
        ward: 'Ward 2',
        assigned_to: 'worker-1',
        created_at: '2026-11-22T09:00:00Z'
      },
      {
        id: 'r-4',
        title: 'Glass bottles',
        waste_category: 'Glass',
        status: 'resolved',
        ward: 'Ward 2',
        assigned_to: 'worker-2',
        created_at: '2026-11-23T14:00:00Z'
      },
      {
        id: 'r-5',
        title: 'Spam report',
        waste_category: 'Other',
        status: 'rejected',
        ward: 'Ward 3',
        assigned_to: null,
        created_at: '2026-11-24T16:00:00Z'
      }
    ];

    const mockWorkers = [
      {
        id: 'worker-1',
        full_name: 'Rajesh Sharma',
        email: 'rajesh@smartwaste.city',
        phone: '9876543210',
        ward: 'Ward 1'
      },
      {
        id: 'worker-2',
        full_name: 'Sunita Rao',
        email: 'sunita@smartwaste.city',
        phone: '9876543211',
        ward: 'Ward 2'
      }
    ];

    function createMockSupabase(reportsData = mockReports, workersData = mockWorkers) {
      return {
        from: vi.fn((table) => {
          if (table === 'waste_reports') {
            const chain = {
              select: vi.fn(() => chain),
              gte: vi.fn(() => chain),
              lte: vi.fn(() => chain),
              eq: vi.fn(() => chain),
              order: vi.fn(() => Promise.resolve({ data: reportsData, error: null }))
            };
            return chain;
          }
          if (table === 'profiles') {
            const chain = {
              select: vi.fn(() => chain),
              eq: vi.fn(() => chain),
              order: vi.fn(() => Promise.resolve({ data: workersData, error: null }))
            };
            return chain;
          }
          return {};
        })
      };
    }

    it('should compute exact KPI metrics including resolution rate formula', async () => {
      const mockSupabase = createMockSupabase();
      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = {
        user: { id: 'admin-1', role: 'admin' },
        query: {},
        token: 'admin-jwt'
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await getAdminAnalytics(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      const jsonResponse = res.json.mock.calls[0][0];

      expect(jsonResponse.success).toBe(true);
      const { kpis } = jsonResponse;

      // 5 total reports
      expect(kpis.totalReports).toBe(5);
      expect(kpis.submittedReports).toBe(1);
      expect(kpis.assignedReports).toBe(1);
      expect(kpis.inProgressReports).toBe(1);
      expect(kpis.resolvedReports).toBe(1);
      expect(kpis.rejectedReports).toBe(1);

      // Unassigned: r-1 (submitted/null assigned), r-5 (null assigned)
      expect(kpis.unassignedReports).toBe(2);

      // Actionable = total (5) - rejected (1) = 4
      // Resolution rate = (1 / 4) * 100 = 25.0%
      expect(kpis.resolutionRate).toBe(25.0);
      // Overall resolution rate = (1 / 5) * 100 = 20.0%
      expect(kpis.overallResolutionRate).toBe(20.0);
    });

    it('should compute category breakdown and percentage distribution', async () => {
      const mockSupabase = createMockSupabase();
      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = { user: { id: 'admin-1', role: 'admin' }, query: {}, token: 'admin-jwt' };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await getAdminAnalytics(req, res);

      const { categoryBreakdown } = res.json.mock.calls[0][0];
      expect(Array.isArray(categoryBreakdown)).toBe(true);

      const plastic = categoryBreakdown.find((c) => c.category === 'Plastic');
      expect(plastic).toBeDefined();
      expect(plastic.count).toBe(1);
      expect(plastic.percentage).toBe(20.0);
    });

    it('should compute status lifecycle distribution', async () => {
      const mockSupabase = createMockSupabase();
      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = { user: { id: 'admin-1', role: 'admin' }, query: {}, token: 'admin-jwt' };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await getAdminAnalytics(req, res);

      const { statusBreakdown } = res.json.mock.calls[0][0];
      const resolved = statusBreakdown.find((s) => s.status === 'resolved');
      expect(resolved).toBeDefined();
      expect(resolved.count).toBe(1);
      expect(resolved.percentage).toBe(20.0);
    });

    it('should calculate ward aggregation and resolution rate per ward', async () => {
      const mockSupabase = createMockSupabase();
      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = { user: { id: 'admin-1', role: 'admin' }, query: {}, token: 'admin-jwt' };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await getAdminAnalytics(req, res);

      const { wardBreakdown } = res.json.mock.calls[0][0];
      expect(wardBreakdown.length).toBeGreaterThan(0);

      const ward2 = wardBreakdown.find((w) => w.ward === 'Ward 2');
      expect(ward2).toBeDefined();
      expect(ward2.total).toBe(2);
      expect(ward2.resolved).toBe(1);
      expect(ward2.unresolved).toBe(1);
      expect(ward2.resolutionRate).toBe(50.0);
    });

    it('should accurately calculate worker workload and completion rates', async () => {
      const mockSupabase = createMockSupabase();
      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = { user: { id: 'admin-1', role: 'admin' }, query: {}, token: 'admin-jwt' };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await getAdminAnalytics(req, res);

      const { workerPerformance } = res.json.mock.calls[0][0];
      expect(workerPerformance.length).toBe(2);

      const worker1 = workerPerformance.find((w) => w.workerId === 'worker-1');
      expect(worker1).toBeDefined();
      expect(worker1.workerName).toBe('Rajesh Sharma');
      expect(worker1.totalAssigned).toBe(2);
      expect(worker1.activeTasks).toBe(2); // assigned + in_progress
      expect(worker1.resolvedTasks).toBe(0);
      expect(worker1.completionRate).toBe(0.0);

      const worker2 = workerPerformance.find((w) => w.workerId === 'worker-2');
      expect(worker2).toBeDefined();
      expect(worker2.totalAssigned).toBe(1);
      expect(worker2.resolvedTasks).toBe(1);
      expect(worker2.completionRate).toBe(100.0);
    });

    it('should apply date filters and ward filter to database query', async () => {
      const gteSpy = vi.fn().mockReturnThis();
      const lteSpy = vi.fn().mockReturnThis();
      const eqSpy = vi.fn().mockReturnThis();

      const mockSupabase = {
        from: vi.fn(() => ({
          select: vi.fn().mockReturnThis(),
          gte: gteSpy,
          lte: lteSpy,
          eq: eqSpy,
          order: vi.fn().mockResolvedValue({ data: [], error: null })
        }))
      };

      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = {
        user: { id: 'admin-1', role: 'admin' },
        query: {
          startDate: '2026-11-01',
          endDate: '2026-11-30',
          ward: 'Ward 4',
          category: 'Plastic',
          status: 'in_progress'
        },
        token: 'admin-jwt'
      };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await getAdminAnalytics(req, res);

      expect(gteSpy).toHaveBeenCalledWith('created_at', '2026-11-01');
      expect(lteSpy).toHaveBeenCalledWith('created_at', expect.stringContaining('2026-11-30'));
      expect(eqSpy).toHaveBeenCalledWith('ward', 'Ward 4');
      expect(eqSpy).toHaveBeenCalledWith('waste_category', 'Plastic');
      expect(eqSpy).toHaveBeenCalledWith('status', 'in_progress');
    });

    it('should handle empty datasets without divide-by-zero or crashes', async () => {
      const mockSupabase = createMockSupabase([], []);
      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = { user: { id: 'admin-1', role: 'admin' }, query: {}, token: 'admin-jwt' };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await getAdminAnalytics(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      const { kpis, insights } = res.json.mock.calls[0][0];

      expect(kpis.totalReports).toBe(0);
      expect(kpis.resolutionRate).toBe(0);
      expect(kpis.overallResolutionRate).toBe(0);
      expect(insights.some((i) => i.id === 'no_data')).toBe(true);
    });

    it('should return 500 when Supabase query returns an error', async () => {
      const mockSupabase = {
        from: vi.fn(() => ({
          select: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: null, error: { message: 'Database connection failed' } })
        }))
      };

      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = { user: { id: 'admin-1', role: 'admin' }, query: {}, token: 'admin-jwt' };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await getAdminAnalytics(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: 'Database Error' })
      );
    });
  });

  describe('getWorkerAnalytics Scoping Guard', () => {
    it('should query strictly reports assigned to the requesting worker', async () => {
      const eqSpy = vi.fn().mockReturnThis();
      const mockWorkerReports = [
        { id: 'w-task-1', title: 'Task 1', waste_category: 'Plastic', status: 'assigned', assigned_to: 'worker-10' },
        { id: 'w-task-2', title: 'Task 2', waste_category: 'Plastic', status: 'in_progress', assigned_to: 'worker-10' },
        { id: 'w-task-3', title: 'Task 3', waste_category: 'Organic Waste', status: 'resolved', assigned_to: 'worker-10' }
      ];

      const mockSupabase = {
        from: vi.fn(() => ({
          select: vi.fn().mockReturnThis(),
          eq: eqSpy,
          order: vi.fn().mockResolvedValue({ data: mockWorkerReports, error: null })
        }))
      };

      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = {
        user: { id: 'worker-10', role: 'worker' },
        token: 'worker-jwt'
      };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await getWorkerAnalytics(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(eqSpy).toHaveBeenCalledWith('assigned_to', 'worker-10');

      const { metrics, workerId } = res.json.mock.calls[0][0];
      expect(workerId).toBe('worker-10');
      expect(metrics.totalAssigned).toBe(3);
      expect(metrics.pendingTasks).toBe(1);
      expect(metrics.inProgressTasks).toBe(1);
      expect(metrics.resolvedTasks).toBe(1);
      expect(metrics.completionRate).toBe(33.3);
    });
  });

  describe('getResidentAnalytics Isolation Guard', () => {
    it('should query strictly reports submitted by the requesting citizen', async () => {
      const eqSpy = vi.fn().mockReturnThis();
      const mockResidentReports = [
        { id: 'r-rep-1', title: 'My complaint 1', waste_category: 'Plastic', status: 'submitted', user_id: 'citizen-99' },
        { id: 'r-rep-2', title: 'My complaint 2', waste_category: 'Plastic', status: 'resolved', user_id: 'citizen-99' }
      ];

      const mockSupabase = {
        from: vi.fn(() => ({
          select: vi.fn().mockReturnThis(),
          eq: eqSpy,
          order: vi.fn().mockResolvedValue({ data: mockResidentReports, error: null })
        }))
      };

      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = {
        user: { id: 'citizen-99', role: 'resident' },
        token: 'resident-jwt'
      };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

      await getResidentAnalytics(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(eqSpy).toHaveBeenCalledWith('user_id', 'citizen-99');

      const { metrics, residentId } = res.json.mock.calls[0][0];
      expect(residentId).toBe('citizen-99');
      expect(metrics.totalSubmitted).toBe(2);
      expect(metrics.pendingCount).toBe(1);
      expect(metrics.resolvedCount).toBe(1);
      expect(metrics.resolutionRate).toBe(50.0);
    });
  });
});
