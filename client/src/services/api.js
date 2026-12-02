/**
 * SmartWaste Reusable API Client Service
 */

import { supabase } from '../lib/supabase';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

/**
 * Retrieves the current session Bearer token for authenticated backend requests.
 * Proactively refreshes the session if it is expired or close to expiration (< 60s).
 */
async function getAuthHeader() {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
      const now = Math.floor(Date.now() / 1000);
      if (session.expires_at && session.expires_at < now + 60) {
        const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
        if (!refreshError && refreshed?.session?.access_token) {
          return { Authorization: `Bearer ${refreshed.session.access_token}` };
        }
      }
      return { Authorization: `Bearer ${session.access_token}` };
    }
  } catch {
    // If auth is uninitialized or unconfigured
  }
  return {};
}

/**
 * Helper to perform API requests with error handling and automatic token refresh retry
 */
async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const startTime = performance.now();
  const authHeaders = options.skipAuth ? {} : await getAuthHeader();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const defaultHeaders = isFormData ? {} : { 'Content-Type': 'application/json' };

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...defaultHeaders,
        ...authHeaders,
        ...options.headers
      }
    });

    const latency = Math.round(performance.now() - startTime);
    const data = await response.json().catch(() => null);

    // If unauthorized (401) and not already retried, attempt token refresh and retry once
    if (response.status === 401 && !options._retry && !options.skipAuth) {
      try {
        const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
        if (!refreshError && refreshed?.session?.access_token) {
          const retryHeaders = { ...(options.headers || {}) };
          delete retryHeaders.Authorization;
          delete retryHeaders.authorization;
          return request(endpoint, {
            ...options,
            headers: retryHeaders,
            _retry: true
          });
        }
      } catch {
        // Refresh failed, proceed with original 401 response
      }
    }

    return {
      ok: response.ok,
      status: response.status,
      latency,
      data,
      error: response.ok ? null : (data?.message || data?.error || `HTTP ${response.status}`)
    };
  } catch (err) {
    const latency = Math.round(performance.now() - startTime);
    return {
      ok: false,
      status: 0,
      latency,
      data: null,
      error: err.message || 'Network request failed'
    };
  }
}

/**
 * Check backend service operational health
 */
export async function checkBackendHealth() {
  return request('/api/health', { skipAuth: true });
}

/**
 * Check Supabase PostgreSQL database connection health via backend
 */
export async function checkDatabaseHealth() {
  return request('/api/health/db', { skipAuth: true });
}

/**
 * Waste Reporting API Methods
 */

export async function createWasteReport(payload) {
  return request('/api/reports', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function getMyWasteReports(filters = {}) {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== 'ALL') params.append('status', filters.status);
  if (filters.category && filters.category !== 'ALL') params.append('category', filters.category);
  if (filters.limit) params.append('limit', filters.limit);
  if (filters.offset) params.append('offset', filters.offset);

  const qs = params.toString() ? `?${params.toString()}` : '';
  return request(`/api/reports/my${qs}`);
}

export async function getAllWasteReports(filters = {}) {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== 'ALL') params.append('status', filters.status);
  if (filters.category && filters.category !== 'ALL') params.append('category', filters.category);
  if (filters.ward && filters.ward !== 'ALL') params.append('ward', filters.ward);
  if (filters.search) params.append('search', filters.search);
  if (filters.assigned) params.append('assigned', filters.assigned);
  if (filters.assignment && filters.assignment !== 'ALL') params.append('assignment', filters.assignment);
  if (filters.limit) params.append('limit', filters.limit);
  if (filters.offset) params.append('offset', filters.offset);

  const qs = params.toString() ? `?${params.toString()}` : '';
  return request(`/api/reports${qs}`);
}

export async function getWasteReportById(id) {
  return request(`/api/reports/${id}`);
}

export async function updateWasteReportStatus(id, updateData) {
  return request(`/api/reports/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify(updateData)
  });
}

/**
 * Retrieve registered municipal collection workers with their active task counts.
 */
export async function getAvailableWorkers() {
  return request('/api/reports/workers');
}

/**
 * Assign or reassign a report to a municipal worker.
 */
export async function assignWasteReport(id, assignmentData) {
  return request(`/api/reports/${id}/assign`, {
    method: 'PATCH',
    body: JSON.stringify(assignmentData)
  });
}

/**
 * Week 5 — Analytics & Operational Intelligence API Methods
 */

/**
 * Retrieve comprehensive administrative analytics with dynamic filters.
 * Restricted to Admin role.
 */
export async function getAdminAnalytics(filters = {}) {
  const params = new URLSearchParams();
  if (filters.startDate) params.append('startDate', filters.startDate);
  if (filters.endDate) params.append('endDate', filters.endDate);
  if (filters.ward && filters.ward !== 'ALL') params.append('ward', filters.ward);
  if (filters.category && filters.category !== 'ALL') params.append('category', filters.category);
  if (filters.status && filters.status !== 'ALL') params.append('status', filters.status);
  if (filters.period) params.append('period', filters.period);

  const qs = params.toString() ? `?${params.toString()}` : '';
  return request(`/api/analytics/admin${qs}`);
}

/**
 * Retrieve worker-scoped operational task statistics.
 * Restricted to Worker role.
 */
export async function getWorkerAnalytics() {
  return request('/api/analytics/worker');
}

/**
 * Retrieve resident personal grievance statistics.
 * Restricted to Resident role.
 */
export async function getResidentAnalytics() {
  return request('/api/analytics/resident');
}

/**
 * Week 6 — Real-Time Notification System API Methods
 */

/**
 * Retrieve notifications for the authenticated user with optional unread filter and pagination.
 */
export async function getMyNotifications(params = {}) {
  const query = new URLSearchParams();
  if (params.limit) query.append('limit', params.limit);
  if (params.offset) query.append('offset', params.offset);
  if (params.unreadOnly) query.append('unreadOnly', 'true');

  const qs = query.toString() ? `?${query.toString()}` : '';
  return request(`/api/notifications${qs}`);
}

/**
 * Retrieve count of unread notifications for badge counter.
 */
export async function getUnreadNotificationCount() {
  return request('/api/notifications/unread-count');
}

/**
 * Mark a specific notification as read.
 */
export async function markNotificationRead(id) {
  return request(`/api/notifications/${id}/read`, {
    method: 'PATCH'
  });
}

/**
 * Mark all unread notifications as read.
 */
export async function markAllNotificationsRead() {
  return request('/api/notifications/read-all', {
    method: 'PATCH'
  });
}

/**
 * Delete a notification permanently.
 */
export async function deleteNotification(id) {
  return request(`/api/notifications/${id}`, {
    method: 'DELETE'
  });
}

/**
 * AI Waste Image Classification (Week 7.1)
 */

/**
 * Checks whether the backend AI classification service is configured and available.
 */
export async function checkAiServiceStatus() {
  return request('/api/ai/status', { skipAuth: true });
}

/**
 * Uploads a waste photograph for AI category analysis, confidence, and description suggestions.
 * Uses multipart/form-data.
 *
 * @param {File|Blob} imageFile - Photographic evidence file
 */
export async function classifyWasteImage(imageFile) {
  const formData = new FormData();
  formData.append('image', imageFile);

  return request('/api/ai/classify-waste', {
    method: 'POST',
    body: formData
  });
}

/**
 * AI Report Quality & Writing Assistant (Week 7.3)
 * Submits draft report fields and optional image for grounded quality assessment and suggestions.
 */
export async function reviewReportQuality({
  title = '',
  description = '',
  category = '',
  locationAddress = '',
  ward = '',
  imageFile = null
}) {
  if (imageFile) {
    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('category', category);
    formData.append('locationAddress', locationAddress);
    formData.append('ward', ward);
    formData.append('image', imageFile);

    return request('/api/ai/review-report', {
      method: 'POST',
      body: formData
    });
  }

  return request('/api/ai/review-report', {
    method: 'POST',
    body: JSON.stringify({
      title,
      description,
      category,
      locationAddress,
      ward
    })
  });
}

/**
 * AI Duplicate Waste Report Detection (Week 7.4)
 */
export async function checkDuplicateReports({
  title = '',
  description = '',
  category = '',
  locationAddress = '',
  ward = '',
  latitude = null,
  longitude = null,
  imageFile = null
}) {
  if (imageFile) {
    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('category', category);
    formData.append('locationAddress', locationAddress);
    formData.append('ward', ward);
    if (latitude !== null && latitude !== undefined) formData.append('latitude', String(latitude));
    if (longitude !== null && longitude !== undefined) formData.append('longitude', String(longitude));
    formData.append('image', imageFile);

    return request('/api/ai/check-duplicates', {
      method: 'POST',
      body: formData
    });
  }

  return request('/api/ai/check-duplicates', {
    method: 'POST',
    body: JSON.stringify({
      title,
      description,
      category,
      locationAddress,
      ward,
      latitude,
      longitude
    })
  });
}

export async function getAdminDuplicatePairs(status = 'all') {
  const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/api/ai/duplicates${qs}`);
}

export async function reviewDuplicatePair({
  reportId1,
  reportId2,
  decision,
  notes = '',
  similarityScore,
  distanceMeters,
  matchReasons
}) {
  return request('/api/ai/duplicates/review', {
    method: 'POST',
    body: JSON.stringify({
      reportId1,
      reportId2,
      decision,
      notes,
      similarityScore,
      distanceMeters,
      matchReasons
    })
  });
}

/**
 * AI Smart Admin Insights (Week 7.5)
 */
export async function getSmartAdminInsights(filters = {}) {
  const params = new URLSearchParams();
  if (filters.startDate) params.append('startDate', filters.startDate);
  if (filters.endDate) params.append('endDate', filters.endDate);
  if (filters.ward && filters.ward !== 'ALL') params.append('ward', filters.ward);
  if (filters.category && filters.category !== 'ALL') params.append('category', filters.category);
  if (filters.overdueHours) params.append('overdueHours', String(filters.overdueHours));
  if (filters.refresh) params.append('refresh', 'true');

  const qs = params.toString() ? `?${params.toString()}` : '';
  return request(`/api/ai/admin-insights${qs}`);
}

export { API_BASE_URL };
