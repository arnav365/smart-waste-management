/**
 * Analytics Controller for SmartWaste
 * Handles real-data operational intelligence, KPI computation,
 * trends, category breakdowns, ward aggregations, and worker workload metrics.
 */

import { getSupabaseClient } from '../lib/supabase.js';

const VALID_CATEGORIES = [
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

const VALID_STATUSES = [
  'submitted',
  'acknowledged',
  'assigned',
  'in_progress',
  'resolved',
  'rejected'
];

/**
 * Helper to compute date-based grouping key
 */
function getBucketKey(dateString, grouping = 'daily') {
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return 'Unknown';

  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');

  if (grouping === 'monthly') {
    return `${year}-${month}`;
  }

  if (grouping === 'weekly') {
    // ISO week number calculation
    const tempDate = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const dayNum = tempDate.getUTCDay() || 7;
    tempDate.setUTCDate(tempDate.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(tempDate.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((tempDate - yearStart) / 86400000 + 1) / 7);
    return `${tempDate.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }

  // Daily default
  return `${year}-${month}-${day}`;
}

/**
 * Controller: GET /api/analytics/admin
 * Admin-only comprehensive operational intelligence & analytics
 */
export const getAdminAnalytics = async (req, res) => {
  const supabase = getSupabaseClient(req.token);
  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  const {
    startDate,
    endDate,
    ward,
    category,
    status,
    period = 'daily' // 'daily', 'weekly', 'monthly'
  } = req.query;

  try {
    // 1. Build base query on public.waste_reports
    let query = supabase
      .from('waste_reports')
      .select('id, user_id, title, waste_category, status, ward, assigned_to, created_at, updated_at');

    if (startDate) {
      query = query.gte('created_at', startDate);
    }
    if (endDate) {
      // Support inclusive end date
      const endInclusive = endDate.includes('T') ? endDate : `${endDate}T23:59:59.999Z`;
      query = query.lte('created_at', endInclusive);
    }
    if (ward && ward !== 'ALL') {
      query = query.eq('ward', ward);
    }
    if (category && category !== 'ALL') {
      query = query.eq('waste_category', category);
    }
    if (status && status !== 'ALL') {
      query = query.eq('status', status.toLowerCase());
    }

    // Order chronologically for accurate trends
    query = query.order('created_at', { ascending: true });

    const { data: reports, error: reportsErr } = await query;

    if (reportsErr) {
      console.error('Error fetching admin analytics reports:', reportsErr);
      return res.status(500).json({
        error: 'Database Error',
        message: reportsErr.message
      });
    }

    const reportList = reports || [];
    const totalReports = reportList.length;

    // 2. Fetch all registered workers to compute worker performance metrics
    const { data: workerProfiles, error: workerErr } = await supabase
      .from('profiles')
      .select('id, full_name, email, phone, ward')
      .eq('role', 'worker')
      .order('full_name', { ascending: true });

    if (workerErr) {
      console.warn('Worker profiles fetch warning in analytics:', workerErr);
    }

    const workers = workerProfiles || [];

    // 3. Compute KPI metrics
    const statusCounts = {
      submitted: 0,
      acknowledged: 0,
      assigned: 0,
      in_progress: 0,
      resolved: 0,
      rejected: 0
    };

    let unassignedCount = 0;

    reportList.forEach((r) => {
      const st = (r.status || '').toLowerCase();
      if (statusCounts[st] !== undefined) {
        statusCounts[st] += 1;
      }
      if (!r.assigned_to || st === 'submitted') {
        unassignedCount += 1;
      }
    });

    // Resolution rate calculation:
    // Actionable complaints exclude rejected reports.
    // Formula: (resolved / (totalReports - rejectedCount)) * 100
    const actionableReports = totalReports - statusCounts.rejected;
    const resolutionRate = actionableReports > 0
      ? Number(((statusCounts.resolved / actionableReports) * 100).toFixed(1))
      : 0;

    const overallResolutionRate = totalReports > 0
      ? Number(((statusCounts.resolved / totalReports) * 100).toFixed(1))
      : 0;

    const kpis = {
      totalReports,
      submittedReports: statusCounts.submitted,
      acknowledgedReports: statusCounts.acknowledged,
      assignedReports: statusCounts.assigned,
      inProgressReports: statusCounts.in_progress,
      resolvedReports: statusCounts.resolved,
      rejectedReports: statusCounts.rejected,
      unassignedReports: unassignedCount,
      resolutionRate,
      overallResolutionRate,
      resolutionRateFormula: 'resolved / (totalReports - rejected) * 100'
    };

    // 4. Waste Category Distribution
    const categoryCountMap = {};
    VALID_CATEGORIES.forEach((cat) => {
      categoryCountMap[cat] = 0;
    });

    reportList.forEach((r) => {
      const cat = r.waste_category || 'Other';
      categoryCountMap[cat] = (categoryCountMap[cat] || 0) + 1;
    });

    const categoryBreakdown = Object.entries(categoryCountMap)
      .map(([name, count]) => ({
        category: name,
        count,
        percentage: totalReports > 0 ? Number(((count / totalReports) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => b.count - a.count);

    // 5. Status Distribution Breakdown
    const statusBreakdown = VALID_STATUSES.map((st) => {
      const count = statusCounts[st] || 0;
      return {
        status: st,
        count,
        percentage: totalReports > 0 ? Number(((count / totalReports) * 100).toFixed(1)) : 0
      };
    });

    // 6. Time-Series Trends (Daily, Weekly, Monthly)
    const trends = {
      daily: [],
      weekly: [],
      monthly: []
    };

    const bucketGroups = {
      daily: {},
      weekly: {},
      monthly: {}
    };

    reportList.forEach((r) => {
      const dKey = getBucketKey(r.created_at, 'daily');
      const wKey = getBucketKey(r.created_at, 'weekly');
      const mKey = getBucketKey(r.created_at, 'monthly');

      ['daily', 'weekly', 'monthly'].forEach((type) => {
        const key = type === 'daily' ? dKey : type === 'weekly' ? wKey : mKey;
        if (!bucketGroups[type][key]) {
          bucketGroups[type][key] = { key, total: 0, resolved: 0 };
        }
        bucketGroups[type][key].total += 1;
        if (r.status === 'resolved') {
          bucketGroups[type][key].resolved += 1;
        }
      });
    });

    // Format trend arrays
    trends.daily = Object.keys(bucketGroups.daily).sort().map((k) => ({
      date: k,
      label: k,
      total: bucketGroups.daily[k].total,
      resolved: bucketGroups.daily[k].resolved
    }));

    trends.weekly = Object.keys(bucketGroups.weekly).sort().map((k) => ({
      week: k,
      label: k,
      total: bucketGroups.weekly[k].total,
      resolved: bucketGroups.weekly[k].resolved
    }));

    trends.monthly = Object.keys(bucketGroups.monthly).sort().map((k) => ({
      month: k,
      label: k,
      total: bucketGroups.monthly[k].total,
      resolved: bucketGroups.monthly[k].resolved
    }));

    // 7. Ward Analytics (Distribution, Top Wards, Resolved vs Unresolved)
    const wardMap = {};
    reportList.forEach((r) => {
      const w = r.ward || 'Unassigned Ward';
      if (!wardMap[w]) {
        wardMap[w] = { ward: w, total: 0, resolved: 0, unresolved: 0 };
      }
      wardMap[w].total += 1;
      if (r.status === 'resolved') {
        wardMap[w].resolved += 1;
      } else {
        wardMap[w].unresolved += 1;
      }
    });

    const wardBreakdown = Object.values(wardMap)
      .map((wb) => ({
        ...wb,
        resolutionRate: wb.total > 0 ? Number(((wb.resolved / wb.total) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => b.total - a.total);

    // 8. Worker Performance Analytics
    const workerMap = {};
    workers.forEach((w) => {
      workerMap[w.id] = {
        workerId: w.id,
        workerName: w.full_name || w.email.split('@')[0],
        workerEmail: w.email,
        ward: w.ward || 'All Wards',
        totalAssigned: 0,
        activeTasks: 0,
        resolvedTasks: 0,
        completionRate: 0
      };
    });

    reportList.forEach((r) => {
      if (r.assigned_to && workerMap[r.assigned_to]) {
        workerMap[r.assigned_to].totalAssigned += 1;
        if (['assigned', 'in_progress'].includes(r.status)) {
          workerMap[r.assigned_to].activeTasks += 1;
        } else if (r.status === 'resolved') {
          workerMap[r.assigned_to].resolvedTasks += 1;
        }
      }
    });

    const workerPerformance = Object.values(workerMap).map((wp) => ({
      ...wp,
      completionRate: wp.totalAssigned > 0
        ? Number(((wp.resolvedTasks / wp.totalAssigned) * 100).toFixed(1))
        : 0
    })).sort((a, b) => b.activeTasks - a.activeTasks);

    // 9. Operational Data-Driven Insights
    const insights = [];

    if (totalReports === 0) {
      insights.push({
        id: 'no_data',
        type: 'info',
        title: 'Zero Report Intake',
        message: 'No grievances recorded within the selected filter parameters.'
      });
    } else {
      // Top ward
      if (wardBreakdown.length > 0 && wardBreakdown[0].total > 0) {
        insights.push({
          id: 'top_ward',
          type: 'warning',
          title: 'Highest Grievance Density',
          message: `${wardBreakdown[0].ward} currently has the highest volume with ${wardBreakdown[0].total} reports (${wardBreakdown[0].unresolved} unresolved).`
        });
      }

      // Top category
      if (categoryBreakdown.length > 0 && categoryBreakdown[0].count > 0) {
        insights.push({
          id: 'top_category',
          type: 'primary',
          title: 'Primary Waste Stream',
          message: `${categoryBreakdown[0].category} accounts for ${categoryBreakdown[0].percentage}% of all logged incidents (${categoryBreakdown[0].count} reports).`
        });
      }

      // Unassigned backlog alert
      if (unassignedCount > 0) {
        insights.push({
          id: 'unassigned_backlog',
          type: 'alert',
          title: 'Unassigned Queue Attention',
          message: `${unassignedCount} report${unassignedCount > 1 ? 's' : ''} currently awaiting fleet crew dispatch.`
        });
      } else {
        insights.push({
          id: 'unassigned_clear',
          type: 'success',
          title: 'Dispatch Complete',
          message: 'All submitted citizen reports have been assigned to active field crews.'
        });
      }

      // Resolution rate benchmark
      if (resolutionRate >= 75) {
        insights.push({
          id: 'resolution_high',
          type: 'success',
          title: 'High Resolution Efficiency',
          message: `Municipal turnaround is at ${resolutionRate}% resolution efficiency across actionable grievances.`
        });
      } else if (resolutionRate > 0) {
        insights.push({
          id: 'resolution_moderate',
          type: 'warning',
          title: 'Pending Workload Attention',
          message: `Current resolution rate is ${resolutionRate}%. ${statusCounts.in_progress + statusCounts.assigned} tasks remain active.`
        });
      }

      // High backlog wards
      const backlogWards = wardBreakdown.filter((w) => w.unresolved >= 3);
      if (backlogWards.length > 0) {
        insights.push({
          id: 'backlog_wards',
          type: 'warning',
          title: 'Ward Backlog Bottleneck',
          message: `${backlogWards.map((w) => `${w.ward} (${w.unresolved})`).join(', ')} require fleet resource reinforcement.`
        });
      }
    }

    return res.status(200).json({
      success: true,
      filters: {
        startDate: startDate || null,
        endDate: endDate || null,
        ward: ward || 'ALL',
        category: category || 'ALL',
        status: status || 'ALL',
        period
      },
      kpis,
      categoryBreakdown,
      statusBreakdown,
      trends,
      wardBreakdown,
      workerPerformance,
      insights
    });
  } catch (err) {
    console.error('Unhandled error in getAdminAnalytics:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to generate municipal administrative analytics.'
    });
  }
};

/**
 * Controller: GET /api/analytics/worker
 * Worker-only operational task statistics (strictly scoped to assigned_to = req.user.id)
 */
export const getWorkerAnalytics = async (req, res) => {
  const workerId = req.user.id;
  const supabase = getSupabaseClient(req.token);

  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  try {
    const { data: reports, error } = await supabase
      .from('waste_reports')
      .select('id, title, waste_category, status, ward, location_address, created_at, updated_at')
      .eq('assigned_to', workerId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching worker analytics:', error);
      return res.status(500).json({
        error: 'Database Error',
        message: error.message
      });
    }

    const reportList = reports || [];
    const totalAssigned = reportList.length;

    let pendingTasks = 0; // assigned status
    let inProgressTasks = 0;
    let resolvedTasks = 0;

    const categoryCounts = {};
    const statusCounts = {};

    reportList.forEach((r) => {
      const st = (r.status || '').toLowerCase();
      statusCounts[st] = (statusCounts[st] || 0) + 1;

      if (st === 'assigned') pendingTasks += 1;
      else if (st === 'in_progress') inProgressTasks += 1;
      else if (st === 'resolved') resolvedTasks += 1;

      const cat = r.waste_category || 'Other';
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    });

    const completionRate = totalAssigned > 0
      ? Number(((resolvedTasks / totalAssigned) * 100).toFixed(1))
      : 0;

    const categoryBreakdown = Object.entries(categoryCounts).map(([cat, count]) => ({
      category: cat,
      count,
      percentage: totalAssigned > 0 ? Number(((count / totalAssigned) * 100).toFixed(1)) : 0
    })).sort((a, b) => b.count - a.count);

    return res.status(200).json({
      success: true,
      workerId,
      metrics: {
        totalAssigned,
        pendingTasks,
        inProgressTasks,
        resolvedTasks,
        activeTasks: pendingTasks + inProgressTasks,
        completionRate
      },
      categoryBreakdown,
      statusCounts,
      recentTasks: reportList.slice(0, 5)
    });
  } catch (err) {
    console.error('Unhandled error in getWorkerAnalytics:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve worker operational analytics.'
    });
  }
};

/**
 * Controller: GET /api/analytics/resident
 * Resident-only personal grievance statistics (strictly scoped to user_id = req.user.id)
 */
export const getResidentAnalytics = async (req, res) => {
  const residentId = req.user.id;
  const supabase = getSupabaseClient(req.token);

  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Database service is unconfigured.'
    });
  }

  try {
    const { data: reports, error } = await supabase
      .from('waste_reports')
      .select('id, title, waste_category, status, ward, location_address, created_at, updated_at')
      .eq('user_id', residentId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching resident analytics:', error);
      return res.status(500).json({
        error: 'Database Error',
        message: error.message
      });
    }

    const reportList = reports || [];
    const totalSubmitted = reportList.length;

    let pendingCount = 0; // submitted, acknowledged, assigned
    let inProgressCount = 0;
    let resolvedCount = 0;
    let rejectedCount = 0;

    const statusCounts = {};
    const categoryCounts = {};

    reportList.forEach((r) => {
      const st = (r.status || '').toLowerCase();
      statusCounts[st] = (statusCounts[st] || 0) + 1;

      if (['submitted', 'acknowledged', 'assigned'].includes(st)) {
        pendingCount += 1;
      } else if (st === 'in_progress') {
        inProgressCount += 1;
      } else if (st === 'resolved') {
        resolvedCount += 1;
      } else if (st === 'rejected') {
        rejectedCount += 1;
      }

      const cat = r.waste_category || 'Other';
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    });

    const resolutionRate = totalSubmitted > 0
      ? Number(((resolvedCount / totalSubmitted) * 100).toFixed(1))
      : 0;

    const statusDistribution = Object.entries(statusCounts).map(([st, count]) => ({
      status: st,
      count,
      percentage: totalSubmitted > 0 ? Number(((count / totalSubmitted) * 100).toFixed(1)) : 0
    }));

    const categoryDistribution = Object.entries(categoryCounts).map(([cat, count]) => ({
      category: cat,
      count,
      percentage: totalSubmitted > 0 ? Number(((count / totalSubmitted) * 100).toFixed(1)) : 0
    })).sort((a, b) => b.count - a.count);

    return res.status(200).json({
      success: true,
      residentId,
      metrics: {
        totalSubmitted,
        pendingCount,
        inProgressCount,
        resolvedCount,
        rejectedCount,
        resolutionRate
      },
      statusDistribution,
      categoryDistribution,
      recentReports: reportList.slice(0, 5)
    });
  } catch (err) {
    console.error('Unhandled error in getResidentAnalytics:', err);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve resident personal analytics.'
    });
  }
};
