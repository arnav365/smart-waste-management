import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import * as supabaseLib from '../src/lib/supabase.js';
import { config } from '../src/config/environment.js';
import {
  getMyNotifications,
  getUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification
} from '../src/controllers/notificationController.js';
import {
  createNotification,
  notifyReportCreated,
  notifyReportAssigned,
  notifyReportStatusUpdated
} from '../src/services/notificationService.js';

describe('Notifications API & Event Dispatch (Week 6)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('Authentication Guards (Integration)', () => {
    it('GET /api/notifications should return 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/notifications');
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('GET /api/notifications/unread-count should return 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/notifications/unread-count');
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('PATCH /api/notifications/read-all should return 401 when unauthenticated', async () => {
      const res = await request(app).patch('/api/notifications/read-all');
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('PATCH /api/notifications/123/read should return 401 when unauthenticated', async () => {
      const res = await request(app).patch('/api/notifications/123/read');
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });

    it('DELETE /api/notifications/123 should return 401 when unauthenticated', async () => {
      const res = await request(app).delete('/api/notifications/123');
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Unauthorized');
    });
  });

  describe('User Isolation & Data Scoping in Controller', () => {
    it('should scope getMyNotifications strictly to req.user.id', async () => {
      const eqSpy = vi.fn().mockReturnThis();
      const mockNotifications = [
        {
          id: 'n-1',
          user_id: 'user-resident-1',
          title: 'Report Submitted',
          is_read: false
        }
      ];

      const mockSupabase = {
        from: vi.fn((_table) => {
          const chain = {
            select: vi.fn(() => chain),
            eq: eqSpy,
            order: vi.fn(() => chain),
            range: vi.fn(() => Promise.resolve({ data: mockNotifications, count: 1, error: null }))
          };
          return chain;
        })
      };

      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = {
        user: { id: 'user-resident-1', role: 'resident' },
        query: { limit: 10, offset: 0 },
        token: 'valid-token'
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await getMyNotifications(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(eqSpy).toHaveBeenCalledWith('user_id', 'user-resident-1');
      const responseData = res.json.mock.calls[0][0];
      expect(responseData.success).toBe(true);
      expect(responseData.notifications).toHaveLength(1);
    });

    it('should return unread count scoped strictly to req.user.id', async () => {
      const eqSpy = vi.fn().mockReturnThis();

      const mockSupabase = {
        from: vi.fn(() => ({
          select: vi.fn(() => ({
            eq: eqSpy
          }))
        }))
      };

      // Mock head count query
      eqSpy.mockImplementation((field, val) => {
        if (field === 'is_read' && val === false) {
          return Promise.resolve({ count: 4, error: null });
        }
        return { eq: eqSpy };
      });

      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = {
        user: { id: 'worker-uuid-2', role: 'worker' },
        token: 'worker-token'
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await getUnreadCount(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(eqSpy).toHaveBeenCalledWith('user_id', 'worker-uuid-2');
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        count: 4
      });
    });

    it('should prevent marking another user notification as read (403 Forbidden)', async () => {
      const mockExisting = {
        id: 'notif-999',
        user_id: 'other-user-id', // Does not match req.user.id
        is_read: false
      };

      const mockSupabase = {
        from: vi.fn(() => ({
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({ data: mockExisting, error: null })
            }))
          }))
        }))
      };

      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = {
        user: { id: 'impostor-user-id', role: 'resident' },
        params: { id: 'notif-999' },
        token: 'token'
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await markNotificationAsRead(req, res);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: 'Forbidden' })
      );
    });

    it('should mark own notification as read successfully', async () => {
      const mockExisting = {
        id: 'notif-100',
        user_id: 'my-user-id',
        is_read: false
      };

      const mockUpdated = {
        ...mockExisting,
        is_read: true,
        read_at: new Date().toISOString()
      };

      const mockSupabase = {
        from: vi.fn((table) => {
          if (table === 'notifications') {
            return {
              select: vi.fn(() => ({
                eq: vi.fn(() => ({
                  maybeSingle: vi.fn().mockResolvedValue({ data: mockExisting, error: null })
                }))
              })),
              update: vi.fn(() => ({
                eq: vi.fn(() => ({
                  eq: vi.fn(() => ({
                    select: vi.fn(() => ({
                      single: vi.fn().mockResolvedValue({ data: mockUpdated, error: null })
                    }))
                  }))
                }))
              }))
            };
          }
          return {};
        })
      };

      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = {
        user: { id: 'my-user-id', role: 'resident' },
        params: { id: 'notif-100' },
        token: 'token'
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await markNotificationAsRead(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Notification marked as read.',
          notification: mockUpdated
        })
      );
    });

    it('should mark all unread notifications as read for current user', async () => {
      const eqUserSpy = vi.fn().mockReturnThis();

      const mockSupabase = {
        from: vi.fn(() => ({
          update: vi.fn(() => ({
            eq: eqUserSpy
          }))
        }))
      };

      eqUserSpy.mockImplementation((field, val) => {
        if (field === 'is_read' && val === false) {
          return Promise.resolve({ error: null });
        }
        return { eq: eqUserSpy };
      });

      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = {
        user: { id: 'current-user-1', role: 'resident' },
        token: 'token'
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await markAllNotificationsAsRead(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(eqUserSpy).toHaveBeenCalledWith('user_id', 'current-user-1');
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'All notifications marked as read.'
      });
    });

    it('should prevent deleting another user notification (403 Forbidden)', async () => {
      const mockExisting = {
        id: 'notif-200',
        user_id: 'victim-user-id'
      };

      const mockSupabase = {
        from: vi.fn(() => ({
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({ data: mockExisting, error: null })
            }))
          }))
        }))
      };

      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = {
        user: { id: 'attacker-user-id', role: 'resident' },
        params: { id: 'notif-200' },
        token: 'token'
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await deleteNotification(req, res);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: 'Forbidden' })
      );
    });

    it('should delete own notification successfully', async () => {
      const mockExisting = {
        id: 'notif-300',
        user_id: 'owner-user-id'
      };

      const mockSupabase = {
        from: vi.fn(() => ({
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({ data: mockExisting, error: null })
            }))
          })),
          delete: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn().mockResolvedValue({ error: null })
            }))
          }))
        }))
      };

      vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue(mockSupabase);

      const req = {
        user: { id: 'owner-user-id', role: 'resident' },
        params: { id: 'notif-300' },
        token: 'token'
      };
      const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
      };

      await deleteNotification(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Notification deleted successfully.'
      });
    });
  });

  describe('Event-Driven Notification Service Helpers', () => {
    let serviceRoleSpy;

    beforeEach(() => {
      // By default in service helper unit tests, mock getServiceRoleClient to return null
      // so tests that pass mockSupabase test user-client fallback and remain isolated from live network
      serviceRoleSpy = vi.spyOn(supabaseLib, 'getServiceRoleClient').mockReturnValue(null);
    });

    function makeNotifMock(dupData = [], onInsert = null) {
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        gte: vi.fn(() => Promise.resolve({ data: dupData, error: null })),
        insert: vi.fn((payload) => {
          if (onInsert) onInsert(payload);
          return {
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({ data: { id: 'n-new', ...payload }, error: null })
            }))
          };
        })
      };
      return chain;
    }

    it('createNotification should prevent duplicate alerts in short timeframe', async () => {
      const notifChain = makeNotifMock([{ id: 'existing-notif-1' }]);
      const mockSupabase = {
        from: vi.fn(() => notifChain)
      };

      const result = await createNotification(mockSupabase, {
        userId: 'u-1',
        title: 'Report Submitted',
        message: 'Details here',
        notificationType: 'report_submitted',
        relatedReportId: 'rep-1'
      });

      expect(result.success).toBe(true);
      expect(result.duplicate).toBe(true);
    });

    it('notifyReportCreated should notify resident and admins', async () => {
      const insertedRecords = [];
      const notifChain = makeNotifMock([], (p) => insertedRecords.push(p));

      const mockSupabase = {
        from: vi.fn((table) => {
          if (table === 'notifications') {
            return notifChain;
          }
          if (table === 'profiles') {
            return {
              select: vi.fn().mockReturnThis(),
              eq: vi.fn().mockResolvedValue({
                data: [{ id: 'admin-1' }, { id: 'admin-2' }]
              })
            };
          }
          return {};
        })
      };

      const mockReport = {
        id: 'report-abc',
        user_id: 'resident-xyz',
        title: 'Overflowing Plastic Bin',
        waste_category: 'Plastic',
        ward: 'Ward 4'
      };

      await notifyReportCreated(mockSupabase, mockReport);

      // 1 for resident + 2 for admins = 3 total notifications
      expect(insertedRecords).toHaveLength(3);

      const residentNotif = insertedRecords.find((n) => n.user_id === 'resident-xyz');
      expect(residentNotif).toBeDefined();
      expect(residentNotif.notification_type).toBe('report_submitted');

      const adminNotifs = insertedRecords.filter((n) => ['admin-1', 'admin-2'].includes(n.user_id));
      expect(adminNotifs).toHaveLength(2);
      expect(adminNotifs[0].notification_type).toBe('admin_new_report');
    });

    it('notifyReportAssigned should notify worker and resident', async () => {
      const insertedRecords = [];
      const notifChain = makeNotifMock([], (p) => insertedRecords.push(p));

      const mockSupabase = {
        from: vi.fn(() => notifChain)
      };

      const mockReport = {
        id: 'report-123',
        user_id: 'citizen-1',
        title: 'Dumped Concrete',
        ward: 'Ward 2'
      };

      const mockWorkerProfile = {
        id: 'worker-456',
        full_name: 'Amit Kumar'
      };

      await notifyReportAssigned(mockSupabase, mockReport, mockWorkerProfile, false, 'Dispatch immediately');

      expect(insertedRecords).toHaveLength(2);

      const workerNotif = insertedRecords.find((n) => n.user_id === 'worker-456');
      expect(workerNotif).toBeDefined();
      expect(workerNotif.notification_type).toBe('worker_assigned');
      expect(workerNotif.message).toContain('Dispatch immediately');

      const residentNotif = insertedRecords.find((n) => n.user_id === 'citizen-1');
      expect(residentNotif).toBeDefined();
      expect(residentNotif.notification_type).toBe('report_assigned');
      expect(residentNotif.message).toContain('Amit Kumar');
    });

    it('notifyReportStatusUpdated should notify resident and admins on resolution', async () => {
      const insertedRecords = [];
      const notifChain = makeNotifMock([], (p) => insertedRecords.push(p));

      const mockSupabase = {
        from: vi.fn((table) => {
          if (table === 'notifications') {
            return notifChain;
          }
          if (table === 'profiles') {
            return {
              select: vi.fn().mockReturnThis(),
              eq: vi.fn().mockResolvedValue({
                data: [{ id: 'admin-boss' }]
              })
            };
          }
          return {};
        })
      };

      const mockReport = {
        id: 'report-999',
        user_id: 'resident-100',
        title: 'Glass Bottles Cleaned',
        ward: 'Ward 5'
      };

      await notifyReportStatusUpdated(mockSupabase, mockReport, 'resolved', 'Cleared using vacuum unit');

      // 1 for resident + 1 for admin
      expect(insertedRecords).toHaveLength(2);

      const residentNotif = insertedRecords.find((n) => n.user_id === 'resident-100');
      expect(residentNotif).toBeDefined();
      expect(residentNotif.notification_type).toBe('report_resolved');
      expect(residentNotif.message).toContain('Cleared using vacuum unit');

      const adminNotif = insertedRecords.find((n) => n.user_id === 'admin-boss');
      expect(adminNotif).toBeDefined();
      expect(adminNotif.notification_type).toBe('admin_status_update');
    });

    it('getServiceRoleClient should return null when SUPABASE_SERVICE_ROLE_KEY is unconfigured', () => {
      serviceRoleSpy.mockRestore();
      const originalKey = config.supabase.serviceRoleKey;
      try {
        config.supabase.serviceRoleKey = '';
        const client = supabaseLib.getServiceRoleClient();
        expect(client).toBeNull();
      } finally {
        config.supabase.serviceRoleKey = originalKey;
      }
    });

    it('getServiceRoleClient should return a configured client when SUPABASE_SERVICE_ROLE_KEY is set', () => {
      serviceRoleSpy.mockRestore();
      const originalKey = config.supabase.serviceRoleKey;
      const originalUrl = config.supabase.url;
      try {
        config.supabase.serviceRoleKey = 'test-mock-service-role-key-12345';
        config.supabase.url = 'https://mock-test-project.supabase.co';
        const client = supabaseLib.getServiceRoleClient();
        expect(client).not.toBeNull();
        expect(typeof client.from).toBe('function');
      } finally {
        config.supabase.serviceRoleKey = originalKey;
        config.supabase.url = originalUrl;
      }
    });

    it('regression: notification tests prioritize mock service-role client when configured without live network calls', async () => {
      const insertedService = [];
      const serviceChain = makeNotifMock([], (p) => insertedService.push(p));
      const mockServiceClient = {
        from: vi.fn((table) => {
          if (table === 'notifications') return serviceChain;
          return {};
        })
      };

      serviceRoleSpy.mockReturnValue(mockServiceClient);

      const userClient = {
        from: vi.fn()
      };

      const result = await createNotification(userClient, {
        userId: 'admin-recipient',
        title: 'Regression Verification',
        message: 'Testing mock isolation',
        notificationType: 'system'
      });

      expect(result.success).toBe(true);
      expect(mockServiceClient.from).toHaveBeenCalledWith('notifications');
      expect(userClient.from).not.toHaveBeenCalled();
      expect(insertedService).toHaveLength(1);
      expect(insertedService[0].user_id).toBe('admin-recipient');
    });

    it('createNotification should fallback to create_system_notification RPC on RLS policy error', async () => {
      const rpcSpy = vi.fn().mockResolvedValue({ data: 'rpc-notif-uuid', error: null });
      const mockSupabase = {
        from: vi.fn(() => ({
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                eq: vi.fn(() => ({
                  gte: vi.fn().mockResolvedValue({ data: [], error: null })
                })),
                gte: vi.fn().mockResolvedValue({ data: [], error: null })
              }))
            }))
          })),
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({
                data: null,
                error: { code: '42501', message: 'new row violates row-level security policy for table "notifications"' }
              })
            }))
          }))
        })),
        rpc: rpcSpy
      };

      const result = await createNotification(mockSupabase, {
        userId: 'admin-target-uuid',
        title: 'New Waste Grievance Logged',
        message: 'Awaiting triage',
        notificationType: 'admin_new_report',
        relatedReportId: 'rep-456'
      });

      expect(rpcSpy).toHaveBeenCalledWith('create_system_notification', {
        p_user_id: 'admin-target-uuid',
        p_title: 'New Waste Grievance Logged',
        p_message: 'Awaiting triage',
        p_notification_type: 'admin_new_report',
        p_related_report_id: 'rep-456'
      });
      expect(result.success).toBe(true);
      expect(result.notification).toHaveProperty('id', 'rpc-notif-uuid');
    });

    it('notifyReportCreated should fallback to get_admin_user_ids RPC if caller cannot select profiles', async () => {
      const inserted = [];
      const rpcSpy = vi.fn((fnName) => {
        if (fnName === 'get_admin_user_ids') {
          return Promise.resolve({ data: [{ id: 'admin-via-rpc' }], error: null });
        }
        return Promise.resolve({ data: 'notif-id', error: null });
      });

      const notifChain = makeNotifMock([], (p) => inserted.push(p));
      const mockSupabase = {
        from: vi.fn((table) => {
          if (table === 'notifications') return notifChain;
          if (table === 'profiles') {
            // Caller RLS blocks seeing admins, returns empty
            return {
              select: vi.fn().mockReturnThis(),
              eq: vi.fn().mockResolvedValue({ data: [], error: null })
            };
          }
          return {};
        }),
        rpc: rpcSpy
      };

      await notifyReportCreated(mockSupabase, {
        id: 'rep-rpc-test',
        user_id: 'res-1',
        title: 'Street Litter',
        waste_category: 'General Waste',
        ward: 'Ward 1'
      });

      expect(rpcSpy).toHaveBeenCalledWith('get_admin_user_ids');
      const adminNotif = inserted.find((n) => n.user_id === 'admin-via-rpc');
      expect(adminNotif).toBeDefined();
    });
  });
});
