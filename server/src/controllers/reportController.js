import { getSupabaseClient } from '../lib/supabase.js';
import {
  notifyReportCreated,
  notifyReportAssigned,
  notifyReportStatusUpdated
} from '../services/notificationService.js';

export const VALID_CATEGORIES = [
  'General Waste',
  'Plastic',
  'Paper',
  'Glass',
  'Metal',
  'Organic Waste',
  'Electronic Waste',
  'Hazardous Waste',
  'Construction Waste',
  'Other'
];

export const VALID_STATUSES = [
  'submitted',
  'acknowledged',
  'assigned',
  'in_progress',
  'resolved',
  'rejected'
];

/**
 * Controller: POST /api/reports
 * Creates a new waste report submitted by an authenticated citizen.
 */
export const createReport = async (req, res) => {
  const {
    title,
    description,
    waste_category,
    latitude,
    longitude,
    location_address,
    ward,
    image_path
  } = req.body;

  // 1. Input Validation
  const errors = [];

  if (!title || typeof title !== 'string' || title.trim().length < 3) {
    errors.push('Title must be at least 3 characters.');
  }

  if (!description || typeof description !== 'string' || description.trim().length < 5) {
    errors.push('Description must be at least 5 characters.');
  }

  if (!waste_category || !VALID_CATEGORIES.includes(waste_category)) {
    errors.push(`Waste category must be one of: ${VALID_CATEGORIES.join(', ')}`);
  }

  const numLat = parseFloat(latitude);
  const numLng = parseFloat(longitude);

  if (isNaN(numLat) || numLat < -90 || numLat > 90) {
    errors.push('Valid latitude between -90 and 90 is required.');
  }

  if (isNaN(numLng) || numLng < -180 || numLng > 180) {
    errors.push('Valid longitude between -180 and 180 is required.');
  }

  if (!location_address || typeof location_address !== 'string' || !location_address.trim()) {
    errors.push('Location address or landmark is required.');
  }

  if (!ward || typeof ward !== 'string' || !ward.trim()) {
    errors.push('Municipal ward identifier is required.');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Invalid report submission data.',
      details: errors
    });
  }

  // 2. Safe binding of user identity (enforcing ownership)
  const userId = req.user.id;

  const supabase = getSupabaseClient(req.token);
  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  try {
    const newReportPayload = {
      user_id: userId,
      title: title.trim(),
      description: description.trim(),
      waste_category,
      latitude: numLat,
      longitude: numLng,
      location_address: location_address.trim(),
      ward: ward.trim(),
      image_path: image_path ? String(image_path).trim() : null,
      status: 'submitted'
    };

    const { data, error } = await supabase
      .from('waste_reports')
      .insert(newReportPayload)
      .select('*')
      .single();

    if (error) {
      console.error('Database error creating waste report:', error);
      return res.status(500).json({
        error: 'Database Error',
        message: error.message
      });
    }

    // Trigger event-driven notifications for resident confirmation and admin alerts
    notifyReportCreated(supabase, data).catch((err) => {
      console.warn('Notification trigger warning in createReport:', err.message);
    });

    return res.status(201).json({
      success: true,
      message: 'Waste report submitted successfully.',
      report: data
    });
  } catch (err) {
    console.error('Unhandled error in createReport:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to create waste report.'
    });
  }
};

/**
 * Controller: GET /api/reports/my
 * Retrieves reports submitted by the authenticated citizen.
 */
export const getMyReports = async (req, res) => {
  const userId = req.user.id;
  const { status, category, limit = 50, offset = 0 } = req.query;

  const supabase = getSupabaseClient(req.token);
  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  try {
    let query = supabase
      .from('waste_reports')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(parseInt(offset, 10), parseInt(offset, 10) + parseInt(limit, 10) - 1);

    if (status && status !== 'ALL') {
      query = query.eq('status', status.toLowerCase());
    }

    if (category && category !== 'ALL') {
      query = query.eq('waste_category', category);
    }

    const { data, count, error } = await query;

    if (error) {
      return res.status(500).json({
        error: 'Database Error',
        message: error.message
      });
    }

    return res.status(200).json({
      success: true,
      count: count || data?.length || 0,
      reports: data || []
    });
  } catch (err) {
    console.error('Unhandled error in getMyReports:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve reports.'
    });
  }
};

/**
 * Controller: GET /api/reports/workers
 * Retrieves registered municipal workers with their active workload counts.
 * Accessible only to administrators.
 */
export const getAvailableWorkers = async (req, res) => {
  const supabase = getSupabaseClient(req.token);
  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  try {
    // 1. Fetch all profiles where role = 'worker'
    const { data: workers, error: workerErr } = await supabase
      .from('profiles')
      .select('id, full_name, email, phone, ward, address')
      .eq('role', 'worker')
      .order('full_name', { ascending: true });

    if (workerErr) {
      console.error('Error fetching workers:', workerErr);
      return res.status(500).json({
        error: 'Database Error',
        message: workerErr.message
      });
    }

    // 2. Fetch active assigned counts from waste_reports for each worker
    const { data: activeTasks, error: taskErr } = await supabase
      .from('waste_reports')
      .select('assigned_to, status')
      .in('status', ['assigned', 'in_progress'])
      .not('assigned_to', 'is', null);

    const taskCounts = {};
    if (!taskErr && activeTasks) {
      activeTasks.forEach((t) => {
        if (t.assigned_to) {
          taskCounts[t.assigned_to] = (taskCounts[t.assigned_to] || 0) + 1;
        }
      });
    }

    const workersWithWorkload = (workers || []).map((w) => ({
      ...w,
      active_tasks_count: taskCounts[w.id] || 0
    }));

    return res.status(200).json({
      success: true,
      workers: workersWithWorkload
    });
  } catch (err) {
    console.error('Unhandled error in getAvailableWorkers:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve municipal workers roster.'
    });
  }
};

/**
 * Controller: PATCH /api/reports/:id/assign
 * Assigns or reassigns a waste report to a municipal worker with optional operational notes.
 * Restricted strictly to administrators.
 */
export const assignReport = async (req, res) => {
  const { id } = req.params;
  const { worker_id, assignment_notes, notes } = req.body;

  // Validation
  if (!worker_id || typeof worker_id !== 'string') {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'A valid worker UUID is required for assignment.'
    });
  }

  const supabase = getSupabaseClient(req.token);
  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  try {
    // 1. Verify target report exists
    const { data: report, error: reportErr } = await supabase
      .from('waste_reports')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (reportErr) {
      return res.status(500).json({ error: 'Database Error', message: reportErr.message });
    }

    if (!report) {
      return res.status(404).json({
        error: 'Not Found',
        message: `Waste report with ID ${id} was not found.`
      });
    }

    // 2. Verify selected user exists in profiles and has role = 'worker'
    const { data: workerProfile, error: profileErr } = await supabase
      .from('profiles')
      .select('id, full_name, email, role, phone, ward')
      .eq('id', worker_id)
      .maybeSingle();

    if (profileErr) {
      return res.status(500).json({ error: 'Database Error', message: profileErr.message });
    }

    if (!workerProfile || workerProfile.role !== 'worker') {
      return res.status(400).json({
        error: 'Invalid Worker',
        message: 'The selected account is not a registered municipal collection worker.'
      });
    }

    // 3. Prepare assignment payload
    const noteText = assignment_notes || notes || null;
    const updatePayload = {
      assigned_to: worker_id,
      status: 'assigned',
      updated_at: new Date().toISOString()
    };
    if (noteText) {
      updatePayload.assignment_notes = String(noteText).trim();
    }

    let { data: updatedReport, error: updateErr } = await supabase
      .from('waste_reports')
      .update(updatePayload)
      .eq('id', id)
      .select('*')
      .single();

    // Fallback if assignment_notes column has not been added to database yet
    if (updateErr && updateErr.message?.includes('assignment_notes')) {
      delete updatePayload.assignment_notes;
      const fallbackRes = await supabase
        .from('waste_reports')
        .update(updatePayload)
        .eq('id', id)
        .select('*')
        .single();
      updatedReport = fallbackRes.data;
      updateErr = fallbackRes.error;
    }

    if (updateErr) {
      console.error('Error assigning report:', updateErr);
      return res.status(500).json({
        error: 'Database Error',
        message: updateErr.message
      });
    }

    // Trigger notifications for assigned worker and resident
    notifyReportAssigned(
      supabase,
      updatedReport || { ...report, assigned_to: worker_id },
      workerProfile,
      Boolean(report.assigned_to),
      assignment_notes
    ).catch((err) => {
      console.warn('Notification trigger warning in assignReport:', err.message);
    });

    return res.status(200).json({
      success: true,
      message: `Report assigned to worker ${workerProfile.full_name || workerProfile.email}.`,
      report: {
        ...updatedReport,
        assigned_worker: workerProfile
      }
    });
  } catch (err) {
    console.error('Unhandled error in assignReport:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to assign report.'
    });
  }
};

/**
 * Controller: GET /api/reports
 * Privileged endpoint for workers and municipal administrators.
 */
export const getAllReports = async (req, res) => {
  const { status, category, ward, search, assigned, assignment, limit = 100, offset = 0 } = req.query;
  const userRole = req.user.role;

  const supabase = getSupabaseClient(req.token);
  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  try {
    let query = supabase
      .from('waste_reports')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(parseInt(offset, 10), parseInt(offset, 10) + parseInt(limit, 10) - 1);

    // If worker, STRICTLY restrict to tasks assigned to this worker
    if (userRole === 'worker') {
      query = query.eq('assigned_to', req.user.id);
    }

    // If admin, support filtering by assignment status
    if (userRole === 'admin') {
      const assignmentFilter = assignment || assigned;
      if (assignmentFilter === 'assigned') {
        query = query.not('assigned_to', 'is', null);
      } else if (assignmentFilter === 'unassigned') {
        query = query.is('assigned_to', null);
      }
    }

    if (status && status !== 'ALL') {
      query = query.eq('status', status.toLowerCase());
    }

    if (category && category !== 'ALL') {
      query = query.eq('waste_category', category);
    }

    if (ward && ward !== 'ALL') {
      query = query.eq('ward', ward);
    }

    if (search && typeof search === 'string' && search.trim()) {
      // Strip PostgREST filter syntax metacharacters to prevent filter injection
      const safeSearch = search.trim().replace(/[(),\\%*]/g, ' ').replace(/\s+/g, ' ').trim();
      if (safeSearch) {
        query = query.or(
          `title.ilike.%${safeSearch}%,location_address.ilike.%${safeSearch}%,description.ilike.%${safeSearch}%`
        );
      }
    }

    const { data, count, error } = await query;

    if (error) {
      return res.status(500).json({
        error: 'Database Error',
        message: error.message
      });
    }

    // Enrich reports with assigned worker profile details
    let reportsList = data || [];
    const workerIds = [...new Set(reportsList.map((r) => r.assigned_to).filter(Boolean))];
    if (workerIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone')
        .in('id', workerIds);
      if (profiles) {
        const profileMap = new Map(profiles.map((p) => [p.id, p]));
        reportsList = reportsList.map((r) => ({
          ...r,
          assigned_worker: r.assigned_to ? profileMap.get(r.assigned_to) || null : null
        }));
      }
    }

    return res.status(200).json({
      success: true,
      count: count || reportsList.length,
      reports: reportsList
    });
  } catch (err) {
    console.error('Unhandled error in getAllReports:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve reports.'
    });
  }
};

/**
 * Controller: GET /api/reports/:id
 * Fetches a single report by ID, verifying ownership or role clearance.
 */
export const getReportById = async (req, res) => {
  const { id } = req.params;
  const user = req.user;

  const supabase = getSupabaseClient(req.token);
  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  try {
    const { data: report, error } = await supabase
      .from('waste_reports')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      return res.status(500).json({
        error: 'Database Error',
        message: error.message
      });
    }

    if (!report) {
      return res.status(404).json({
        error: 'Not Found',
        message: `Waste report with ID ${id} was not found.`
      });
    }

    // Role Ownership Guard: Residents can only access their own reports
    if (user.role === 'resident' && report.user_id !== user.id) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Access denied: You do not own this report.'
      });
    }

    // Role Ownership Guard: Workers can only access reports assigned to them
    if (user.role === 'worker' && report.assigned_to !== user.id) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Access denied: You are not assigned to this report.'
      });
    }

    // Enrich with assigned worker profile
    let workerProfile = null;
    if (report.assigned_to) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone')
        .eq('id', report.assigned_to)
        .maybeSingle();
      workerProfile = profile || null;
    }

    return res.status(200).json({
      success: true,
      report: {
        ...report,
        assigned_worker: workerProfile
      }
    });
  } catch (err) {
    console.error('Unhandled error in getReportById:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve report.'
    });
  }
};

/**
 * Controller: PATCH /api/reports/:id/status
 * Updates report lifecycle status and optional worker dispatch assignment.
 */
export const updateReportStatus = async (req, res) => {
  const { id } = req.params;
  const { status, assigned_to, completion_notes, assignment_notes, notes } = req.body;
  const user = req.user;

  if (!status || !VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      error: 'Validation Error',
      message: `Status must be one of: ${VALID_STATUSES.join(', ')}`
    });
  }

  // Worker role restrictions: Workers cannot mark 'rejected' or unapproved statuses
  if (user.role === 'worker') {
    const workerAllowedStatuses = ['in_progress', 'resolved'];
    if (!workerAllowedStatuses.includes(status)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `Workers are permitted to update status to: ${workerAllowedStatuses.join(', ')}.`
      });
    }
  }

  const supabase = getSupabaseClient(req.token);
  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  try {
    // 1. Fetch current report to verify existence and worker ownership
    const { data: currentReport, error: fetchErr } = await supabase
      .from('waste_reports')
      .select('id, user_id, title, ward, assigned_to, status')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr) {
      return res.status(500).json({ error: 'Database Error', message: fetchErr.message });
    }

    if (!currentReport) {
      return res.status(404).json({
        error: 'Not Found',
        message: `Report ${id} not found.`
      });
    }

    // Worker role restrictions: Workers cannot update reports assigned to others
    if (user.role === 'worker' && currentReport.assigned_to !== user.id) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Access denied: You are not assigned to this report.'
      });
    }

    const updatePayload = {
      status,
      updated_at: new Date().toISOString()
    };

    if (completion_notes || (user.role === 'worker' && notes)) {
      updatePayload.completion_notes = (completion_notes || notes).trim();
    }

    // Admins can dispatch and assign workers
    if (assigned_to !== undefined && user.role === 'admin') {
      updatePayload.assigned_to = assigned_to || null;
      if (assigned_to && status === 'submitted') {
        updatePayload.status = 'assigned';
      }
      if (assignment_notes || (user.role === 'admin' && notes)) {
        updatePayload.assignment_notes = (assignment_notes || notes).trim();
      }
    }

    let { data: updatedReport, error } = await supabase
      .from('waste_reports')
      .update(updatePayload)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    // Fallback if notes columns are not yet present in database
    if (error && (error.message?.includes('completion_notes') || error.message?.includes('assignment_notes'))) {
      delete updatePayload.completion_notes;
      delete updatePayload.assignment_notes;
      const fallbackRes = await supabase
        .from('waste_reports')
        .update(updatePayload)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      updatedReport = fallbackRes.data;
      error = fallbackRes.error;
    }

    if (error) {
      return res.status(500).json({
        error: 'Database Error',
        message: error.message
      });
    }

    // Trigger notifications for status milestone updates
    notifyReportStatusUpdated(
      supabase,
      updatedReport || { ...currentReport, status },
      status,
      completion_notes
    ).catch((err) => {
      console.warn('Notification trigger warning in updateReportStatus:', err.message);
    });

    return res.status(200).json({
      success: true,
      message: `Report status updated to '${status}'.`,
      report: updatedReport
    });
  } catch (err) {
    console.error('Unhandled error in updateReportStatus:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to update report status.'
    });
  }
};
