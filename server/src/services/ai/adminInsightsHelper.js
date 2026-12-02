import { VALID_DB_CATEGORIES } from './reportQualityHelper.js';

export const ADMIN_INSIGHTS_PROMPT = `You are an operations intelligence advisor for SmartWaste municipal administrators.
Analyze the provided AGGREGATED, FACTUAL waste management metrics and explain patterns and actionable recommendations.

STRICT ACCURACY & SAFETY RULES:
1. NEVER invent numbers, wards, dates, or worker names that are NOT present in the provided metrics JSON.
2. When referencing any number, percentage, ward, or category, use the EXACT figures from the provided metrics.
3. Do NOT make personal or punitive judgments about individual workers; frame workload insights strictly around operational balance and capacity.
4. If "insufficientData" is true or "totalReports" is 0, clearly state that there is insufficient data rather than speculating.
5. Keep all recommendations purely advisory (no automated assignments or status changes).

Respond ONLY with a valid JSON object matching this exact schema (no markdown, no backticks):
{
  "executiveSummary": "<2-3 sentence factual overview grounded strictly in the provided metrics>",
  "hotspotInterpretation": "<1-2 sentence explanation of hotspot wards or insufficient data>",
  "trendInterpretation": "<1-2 sentence explanation of ward/weekly/monthly trends>",
  "delayInterpretation": "<1-2 sentence explanation of collection delays and overdue backlog>",
  "workloadInterpretation": "<1-2 sentence objective observation on team workload distribution>",
  "anomalyInterpretation": "<1-2 sentence explanation of unusual reporting patterns or normal baseline>",
  "recommendations": [
    {
      "priority": "high" | "medium" | "low",
      "area": "hotspots" | "delays" | "workload" | "trends" | "anomalies",
      "title": "<short imperative recommendation title>",
      "rationale": "<1-2 sentence practical advisory recommendation>",
      "metricEvidence": "<exact numbers from the input metrics supporting this recommendation>"
    }
  ]
}`;

const ACTIVE_PENDING_STATUSES = new Set(['submitted', 'acknowledged', 'assigned', 'in_progress']);

export function isValidFilterDate(dateStr) {
  if (!dateStr) return true;
  if (typeof dateStr !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/.test(dateStr.trim())) {
    return false;
  }
  const d = new Date(dateStr.trim());
  return !Number.isNaN(d.getTime());
}

export function validateInsightsQueryParams(query = {}) {
  const { startDate, endDate, ward, category, overdueHours } = query;

  if (startDate && !isValidFilterDate(startDate)) {
    return { valid: false, message: 'Invalid startDate format. Expected YYYY-MM-DD or ISO-8601 timestamp.' };
  }
  if (endDate && !isValidFilterDate(endDate)) {
    return { valid: false, message: 'Invalid endDate format. Expected YYYY-MM-DD or ISO-8601 timestamp.' };
  }
  if (startDate && endDate) {
    const startMs = new Date(startDate).getTime();
    const endEnd = endDate.includes('T') ? endDate : `${endDate}T23:59:59.999Z`;
    const endMs = new Date(endEnd).getTime();
    if (startMs > endMs) {
      return { valid: false, message: 'startDate cannot be later than endDate.' };
    }
  }
  if (category && category !== 'ALL' && !VALID_DB_CATEGORIES.has(category)) {
    return { valid: false, message: `Invalid waste category filter: ${category}` };
  }
  if (ward !== undefined && typeof ward !== 'string') {
    return { valid: false, message: 'Invalid ward filter.' };
  }

  let parsedOverdueHours = 48;
  if (overdueHours !== undefined && overdueHours !== '') {
    const num = Number(overdueHours);
    if (!Number.isFinite(num) || num < 1 || num > 720) {
      return { valid: false, message: 'overdueHours must be a number between 1 and 720.' };
    }
    parsedOverdueHours = Math.round(num);
  }

  return {
    valid: true,
    filters: {
      startDate: startDate ? startDate.trim() : null,
      endDate: endDate ? endDate.trim() : null,
      ward: ward && ward !== 'ALL' ? ward.trim() : 'ALL',
      category: category && category !== 'ALL' ? category.trim() : 'ALL',
      overdueHours: parsedOverdueHours
    }
  };
}

function getIsoWeekKey(date) {
  const tempDate = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = tempDate.getUTCDay() || 7;
  tempDate.setUTCDate(tempDate.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tempDate.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tempDate - yearStart) / 86400000 + 1) / 7);
  return `${tempDate.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function classifyHotspotSeverity({ total, unresolved, avgWardTotal }) {
  const unresolvedRatio = total > 0 ? unresolved / total : 0;
  if (unresolved >= 4 || (total >= 5 && unresolvedRatio >= 0.6 && total >= avgWardTotal * 1.5)) {
    return 'Critical';
  }
  if (unresolved >= 2 && (total >= 3 || total >= avgWardTotal * 1.2)) {
    return 'High';
  }
  if (total >= 2 && (unresolved >= 1 || total >= avgWardTotal)) {
    return 'Medium';
  }
  return 'Low';
}

/**
 * Computes deterministic, database-grounded operational insights from reports and workers.
 * Never fabricates missing numbers or individual worker judgments.
 */
export function computeDeterministicAdminInsights(
  reports = [],
  workers = [],
  { overdueHours = 48, nowMs = Date.now() } = {}
) {
  const reportList = Array.isArray(reports) ? reports : [];
  const workerList = Array.isArray(workers) ? workers : [];
  const totalReports = reportList.length;
  const insufficientData = totalReports < 3;

  // 1. Ward & Category & Time aggregations
  const wardStatsMap = new Map();
  const dailyMap = new Map();
  const weeklyMap = new Map();
  const monthlyMap = new Map();
  const categoryMap = new Map();
  const locationClusterMap = new Map();

  const resolvedDurationsHours = [];
  const overdueReports = [];
  let unassignedReports = 0;
  let resolvedCount = 0;
  let rejectedCount = 0;
  let activePendingCount = 0;

  // Split reports into recent half vs previous half of observed window (or last 7d vs prior 7d)
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const recentCutoffMs = nowMs - sevenDaysMs;
  const priorCutoffMs = nowMs - 2 * sevenDaysMs;

  for (const r of reportList) {
    const ward = r.ward || 'Unassigned Ward';
    const cat = r.waste_category || 'Other';
    const status = String(r.status || 'submitted').toLowerCase();
    const createdMs = r.created_at ? new Date(r.created_at).getTime() : nowMs;
    const updatedMs = r.updated_at ? new Date(r.updated_at).getTime() : createdMs;
    const isResolved = status === 'resolved';
    const isRejected = status === 'rejected';
    const isActivePending = ACTIVE_PENDING_STATUSES.has(status);

    if (isResolved) {
      resolvedCount++;
      const durationHrs = Math.max(0, (updatedMs - createdMs) / 3600000);
      resolvedDurationsHours.push(durationHrs);
    } else if (isRejected) {
      rejectedCount++;
    } else if (isActivePending) {
      activePendingCount++;
    }

    if (!r.assigned_to || status === 'submitted') {
      unassignedReports++;
    }

    // Ward entry
    if (!wardStatsMap.has(ward)) {
      wardStatsMap.set(ward, {
        ward,
        total: 0,
        resolved: 0,
        unresolved: 0,
        overdueCount: 0,
        pendingAgesHours: [],
        resolvedDurationsHours: [],
        categories: new Map(),
        locations: new Map(),
        recent7d: 0,
        prior7d: 0
      });
    }
    const ws = wardStatsMap.get(ward);
    ws.total += 1;
    if (isResolved) {
      ws.resolved += 1;
      ws.resolvedDurationsHours.push(Math.max(0, (updatedMs - createdMs) / 3600000));
    } else if (!isRejected) {
      ws.unresolved += 1;
    }

    ws.categories.set(cat, (ws.categories.get(cat) || 0) + 1);
    categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);

    if (createdMs >= recentCutoffMs) {
      ws.recent7d += 1;
    } else if (createdMs >= priorCutoffMs) {
      ws.prior7d += 1;
    }

    // Location cluster within ward
    const locKey = String(r.location_address || '').trim();
    if (locKey) {
      const normalizedLoc = locKey.toLowerCase();
      if (!ws.locations.has(normalizedLoc)) {
        ws.locations.set(normalizedLoc, { address: locKey, count: 0, unresolvedCount: 0 });
      }
      const locEntry = ws.locations.get(normalizedLoc);
      locEntry.count += 1;
      if (isActivePending) locEntry.unresolvedCount += 1;

      const globalLocKey = `${ward}::${normalizedLoc}`;
      if (!locationClusterMap.has(globalLocKey)) {
        locationClusterMap.set(globalLocKey, { ward, address: locKey, count: 0, unresolvedCount: 0 });
      }
      const gLoc = locationClusterMap.get(globalLocKey);
      gLoc.count += 1;
      if (isActivePending) gLoc.unresolvedCount += 1;
    }

    // Overdue & pending age tracking
    if (isActivePending) {
      const ageHours = Math.max(0, Math.round(((nowMs - createdMs) / 3600000) * 10) / 10);
      ws.pendingAgesHours.push(ageHours);
      if (ageHours >= overdueHours) {
        ws.overdueCount += 1;
        overdueReports.push({
          id: r.id,
          referenceCode: `#${String(r.id).slice(0, 8).toUpperCase()}`,
          title: r.title,
          ward,
          status,
          wasteCategory: cat,
          ageHours,
          createdAt: r.created_at
        });
      }
    }

    // Time buckets
    if (!Number.isNaN(createdMs)) {
      const d = new Date(createdMs);
      const dayKey = d.toISOString().slice(0, 10);
      const weekKey = getIsoWeekKey(d);
      const monthKey = dayKey.slice(0, 7);

      dailyMap.set(dayKey, (dailyMap.get(dayKey) || 0) + 1);
      weeklyMap.set(weekKey, (weeklyMap.get(weekKey) || 0) + 1);
      monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + 1);
    }
  }

  // 2. Hotspots & Ward Trends
  const wardEntries = Array.from(wardStatsMap.values());
  const avgWardTotal = wardEntries.length > 0 ? totalReports / wardEntries.length : 0;

  const hotspots = wardEntries
    .filter((ws) => ws.total >= 2 && (ws.unresolved >= 1 || ws.total >= 3))
    .map((ws) => {
      const severity = classifyHotspotSeverity({
        total: ws.total,
        unresolved: ws.unresolved,
        avgWardTotal
      });
      const sortedCats = Array.from(ws.categories.entries()).sort((a, b) => b[1] - a[1]);
      const recurringLocations = Array.from(ws.locations.values())
        .filter((l) => l.count >= 2 || l.unresolvedCount >= 2)
        .sort((a, b) => b.count - a.count)
        .slice(0, 3);

      return {
        ward: ws.ward,
        reportCount: ws.total,
        unresolvedCount: ws.unresolved,
        resolvedCount: ws.resolved,
        severity,
        topCategory: sortedCats[0]?.[0] || 'Other',
        recurringLocations
      };
    })
    .sort((a, b) => {
      const rank = { Critical: 4, High: 3, Medium: 2, Low: 1 };
      return rank[b.severity] - rank[a.severity] || b.unresolvedCount - a.unresolvedCount || b.reportCount - a.reportCount;
    });

  const wardTrends = wardEntries
    .map((ws) => {
      const categories = Array.from(ws.categories.entries())
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => b.count - a.count);

      let trendDirection = 'insufficient_history';
      let changePercent = null;
      if (ws.recent7d + ws.prior7d >= 2) {
        if (ws.prior7d === 0 && ws.recent7d > 0) {
          trendDirection = 'increasing';
          changePercent = 100;
        } else if (ws.prior7d > 0) {
          const pct = Math.round(((ws.recent7d - ws.prior7d) / ws.prior7d) * 100);
          changePercent = pct;
          trendDirection = pct >= 20 ? 'increasing' : pct <= -20 ? 'decreasing' : 'stable';
        }
      }

      return {
        ward: ws.ward,
        totalReports: ws.total,
        resolvedReports: ws.resolved,
        unresolvedReports: ws.unresolved,
        resolutionRate: ws.total > 0 ? Number(((ws.resolved / ws.total) * 100).toFixed(1)) : 0,
        recent7dCount: ws.recent7d,
        prior7dCount: ws.prior7d,
        trendDirection,
        changePercent,
        topCategories: categories.slice(0, 3)
      };
    })
    .sort((a, b) => b.totalReports - a.totalReports);

  const weeklyPattern = Array.from(weeklyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([period, count]) => ({ period, count }));

  const monthlyPattern = Array.from(monthlyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([period, count]) => ({ period, count }));

  // 3. Collection Delays
  overdueReports.sort((a, b) => b.ageHours - a.ageHours);
  const avgResolutionHours =
    resolvedDurationsHours.length > 0
      ? Number((resolvedDurationsHours.reduce((acc, v) => acc + v, 0) / resolvedDurationsHours.length).toFixed(1))
      : null;

  const delayedWards = wardEntries
    .filter((ws) => ws.overdueCount > 0 || ws.pendingAgesHours.length > 0)
    .map((ws) => {
      const avgPendingAgeHours =
        ws.pendingAgesHours.length > 0
          ? Number((ws.pendingAgesHours.reduce((acc, v) => acc + v, 0) / ws.pendingAgesHours.length).toFixed(1))
          : 0;
      const wardAvgResHours =
        ws.resolvedDurationsHours.length > 0
          ? Number((ws.resolvedDurationsHours.reduce((acc, v) => acc + v, 0) / ws.resolvedDurationsHours.length).toFixed(1))
          : null;
      return {
        ward: ws.ward,
        overdueCount: ws.overdueCount,
        pendingCount: ws.pendingAgesHours.length,
        avgPendingAgeHours,
        avgResolutionHours: wardAvgResHours
      };
    })
    .filter((dw) => dw.overdueCount > 0 || dw.avgPendingAgeHours >= overdueHours * 0.6)
    .sort((a, b) => b.overdueCount - a.overdueCount || b.avgPendingAgeHours - a.avgPendingAgeHours);

  const pendingOverdueCount = overdueReports.filter((r) => ['submitted', 'acknowledged'].includes(r.status)).length;
  const assignedOverdueCount = overdueReports.filter((r) => ['assigned', 'in_progress'].includes(r.status)).length;

  const collectionDelays = {
    overdueThresholdHours: overdueHours,
    overdueCount: overdueReports.length,
    pendingOverdueCount,
    assignedOverdueCount,
    avgResolutionHours,
    resolvedSampleSize: resolvedDurationsHours.length,
    delayedWards,
    overdueReports: overdueReports.slice(0, 8)
  };

  // 4. Worker Performance & Workload Distribution (non-judgmental operational metrics)
  const workerMap = new Map();
  for (const w of workerList) {
    workerMap.set(w.id, {
      workerId: w.id,
      workerLabel: w.full_name || (w.email ? w.email.split('@')[0] : `Worker ${String(w.id).slice(0, 6)}`),
      ward: w.ward || 'All Wards',
      assignedCount: 0,
      completedCount: 0,
      pendingCount: 0,
      completionRate: 0
    });
  }

  for (const r of reportList) {
    if (!r.assigned_to || !workerMap.has(r.assigned_to)) continue;
    const wp = workerMap.get(r.assigned_to);
    wp.assignedCount += 1;
    if (r.status === 'resolved') {
      wp.completedCount += 1;
    } else if (['assigned', 'in_progress'].includes(r.status)) {
      wp.pendingCount += 1;
    }
  }

  const workersMetrics = Array.from(workerMap.values())
    .map((wp) => ({
      ...wp,
      completionRate: wp.assignedCount > 0 ? Number(((wp.completedCount / wp.assignedCount) * 100).toFixed(1)) : 0
    }))
    .sort((a, b) => b.pendingCount - a.pendingCount || b.assignedCount - a.assignedCount);

  const pendingLoads = workersMetrics.map((w) => w.pendingCount);
  const maxPendingLoad = pendingLoads.length > 0 ? Math.max(...pendingLoads) : 0;
  const minPendingLoad = pendingLoads.length > 0 ? Math.min(...pendingLoads) : 0;
  const totalAssignedActive = pendingLoads.reduce((a, b) => a + b, 0);
  const avgActiveLoad = workersMetrics.length > 0 ? Number((totalAssignedActive / workersMetrics.length).toFixed(1)) : 0;
  const hasImbalance = workersMetrics.length >= 2 && (maxPendingLoad - minPendingLoad >= 3);

  const bottlenecks = [];
  if (unassignedReports > 0) {
    bottlenecks.push(`${unassignedReports} submitted/unassigned report(s) awaiting crew dispatch.`);
  }
  if (hasImbalance) {
    bottlenecks.push(`Active pending workload ranges from ${minPendingLoad} to ${maxPendingLoad} tasks across ${workersMetrics.length} workers.`);
  }
  if (workersMetrics.length === 0 && totalReports > 0) {
    bottlenecks.push('No registered worker profiles found to evaluate team workload distribution.');
  }

  const workerWorkload = {
    totalWorkers: workersMetrics.length,
    unassignedReports,
    avgActiveLoad,
    maxPendingLoad,
    minPendingLoad,
    hasImbalance,
    bottlenecks,
    workers: workersMetrics
  };

  // 5. Unusual Reporting Pattern Detection
  const unusualPatterns = [];
  const dailyValues = Array.from(dailyMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  if (dailyValues.length >= 3) {
    const counts = dailyValues.map(([, c]) => c);
    const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
    const variance = counts.reduce((a, b) => a + (b - mean) ** 2, 0) / counts.length;
    const stdDev = Math.sqrt(variance);

    for (const [day, count] of dailyValues) {
      if (count >= 3 && count >= mean * 2 && count > mean + stdDev * 1.2) {
        unusualPatterns.push({
          type: 'volume_spike',
          severity: count >= mean * 3 ? 'High' : 'Medium',
          title: `Daily Volume Spike on ${day}`,
          description: `${count} reports logged on ${day} compared to a ${mean.toFixed(1)} daily average across ${dailyValues.length} active days.`
        });
      }
    }
  }

  const repeatedLocations = Array.from(locationClusterMap.values())
    .filter((l) => l.count >= 3)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  for (const loc of repeatedLocations) {
    unusualPatterns.push({
      type: 'repeated_location',
      severity: loc.unresolvedCount >= 2 ? 'High' : 'Medium',
      title: `Repeated Reports at ${loc.address}`,
      description: `${loc.count} reports recorded at "${loc.address}" (${loc.ward}), with ${loc.unresolvedCount} still active.`
    });
  }

  if (totalReports >= 4) {
    const hazardousCount = categoryMap.get('Hazardous Waste') || 0;
    const eWasteCount = categoryMap.get('Electronic Waste') || 0;
    if (hazardousCount >= 2 && hazardousCount / totalReports >= 0.2) {
      unusualPatterns.push({
        type: 'category_anomaly',
        severity: 'High',
        title: 'Elevated Hazardous Waste Share',
        description: `Hazardous Waste accounts for ${hazardousCount} of ${totalReports} reports (${Math.round((hazardousCount / totalReports) * 100)}%).`
      });
    } else if (eWasteCount >= 2 && eWasteCount / totalReports >= 0.25) {
      unusualPatterns.push({
        type: 'category_anomaly',
        severity: 'Medium',
        title: 'Elevated Electronic Waste Share',
        description: `Electronic Waste accounts for ${eWasteCount} of ${totalReports} reports (${Math.round((eWasteCount / totalReports) * 100)}%).`
      });
    }
  }

  const actionableReports = totalReports - rejectedCount;
  const resolutionRate = actionableReports > 0 ? Number(((resolvedCount / actionableReports) * 100).toFixed(1)) : 0;

  return {
    insufficientData,
    kpis: {
      totalReports,
      activePendingCount,
      resolvedCount,
      rejectedCount,
      unassignedReports,
      resolutionRate,
      avgResolutionHours
    },
    hotspots,
    wardTrends,
    weeklyPattern,
    monthlyPattern,
    collectionDelays,
    workerWorkload,
    unusualPatterns
  };
}

/**
 * Generates deterministic fallback interpretations and metric-backed recommendations
 * when Gemini is offline or unavailable.
 */
export function buildDeterministicAiFallback(metrics) {
  if (metrics.kpis.totalReports === 0) {
    return {
      executiveSummary: 'No waste reports were found for the selected filters. Adjust the date range, ward, or category filters to generate operational insights.',
      hotspotInterpretation: 'Insufficient data: 0 reports available to evaluate hotspots.',
      trendInterpretation: 'Insufficient data: 0 reports available to evaluate ward or temporal trends.',
      delayInterpretation: 'No pending or overdue reports found in this filter range.',
      workloadInterpretation: `${metrics.workerWorkload.totalWorkers} worker profile(s) registered with 0 active tasks in the selected window.`,
      anomalyInterpretation: 'No unusual reporting patterns detected because no reports matched the query.',
      recommendations: []
    };
  }

  const recs = [];

  if (metrics.hotspots.length > 0) {
    const top = metrics.hotspots[0];
    recs.push({
      priority: top.severity === 'Critical' || top.severity === 'High' ? 'high' : 'medium',
      area: 'hotspots',
      title: `Prioritize waste hotspot in ${top.ward}`,
      rationale: `Focus sweep capacity on ${top.ward}, especially ${top.topCategory} complaints and recurring spots.`,
      metricEvidence: `${top.ward}: ${top.reportCount} total reports, ${top.unresolvedCount} unresolved (${top.severity} severity).`
    });
  }

  if (metrics.collectionDelays.overdueCount > 0) {
    recs.push({
      priority: 'high',
      area: 'delays',
      title: 'Review overdue waste reports',
      rationale: `Triage pending and assigned tickets exceeding ${metrics.collectionDelays.overdueThresholdHours} hours to reduce backlog.`,
      metricEvidence: `${metrics.collectionDelays.overdueCount} overdue report(s) (${metrics.collectionDelays.pendingOverdueCount} pending dispatch, ${metrics.collectionDelays.assignedOverdueCount} assigned).`
    });
  }

  if (metrics.workerWorkload.unassignedReports > 0 || metrics.workerWorkload.hasImbalance) {
    recs.push({
      priority: metrics.workerWorkload.unassignedReports >= 3 ? 'high' : 'medium',
      area: 'workload',
      title: 'Rebalance collection crew assignments',
      rationale: 'Distribute unassigned and newly submitted tasks toward workers with lower active queues.',
      metricEvidence: `${metrics.workerWorkload.unassignedReports} unassigned report(s); active worker load ranges from ${metrics.workerWorkload.minPendingLoad} to ${metrics.workerWorkload.maxPendingLoad}.`
    });
  }

  if (metrics.unusualPatterns.length > 0) {
    const firstAnomaly = metrics.unusualPatterns[0];
    recs.push({
      priority: firstAnomaly.severity === 'High' ? 'high' : 'medium',
      area: 'anomalies',
      title: `Investigate: ${firstAnomaly.title}`,
      rationale: firstAnomaly.description,
      metricEvidence: `${metrics.unusualPatterns.length} unusual pattern alert(s) detected across ${metrics.kpis.totalReports} reports.`
    });
  }

  if (recs.length === 0) {
    recs.push({
      priority: 'low',
      area: 'trends',
      title: 'Maintain current collection schedule',
      rationale: 'Current report volume and resolution pace show no critical backlog or severe bottlenecks.',
      metricEvidence: `${metrics.kpis.totalReports} reports with ${metrics.kpis.resolutionRate}% resolution rate.`
    });
  }

  const topWard = metrics.wardTrends[0];
  return {
    executiveSummary: `${metrics.kpis.totalReports} waste report(s) analyzed (${metrics.kpis.resolvedCount} resolved, ${metrics.kpis.activePendingCount} active, ${metrics.kpis.resolutionRate}% resolution rate).${metrics.insufficientData ? ' Sample size is small; treat trend conclusions as preliminary.' : ''}`,
    hotspotInterpretation:
      metrics.hotspots.length > 0
        ? `${metrics.hotspots.length} hotspot ward(s) identified, led by ${metrics.hotspots[0].ward} (${metrics.hotspots[0].severity}).`
        : 'No ward currently meets hotspot severity thresholds based on available evidence.',
    trendInterpretation: topWard
      ? `${topWard.ward} leads volume with ${topWard.totalReports} report(s) (${topWard.trendDirection.replace(/_/g, ' ')}).`
      : 'Insufficient ward trend history.',
    delayInterpretation:
      metrics.collectionDelays.overdueCount > 0
        ? `${metrics.collectionDelays.overdueCount} report(s) exceed ${metrics.collectionDelays.overdueThresholdHours}h without resolution${metrics.collectionDelays.avgResolutionHours !== null ? `; average resolution time is ${metrics.collectionDelays.avgResolutionHours}h` : ''}.`
        : `No overdue reports beyond ${metrics.collectionDelays.overdueThresholdHours}h.`,
    workloadInterpretation: `${metrics.workerWorkload.totalWorkers} worker(s) tracked with ${metrics.workerWorkload.unassignedReports} unassigned report(s) and an average active load of ${metrics.workerWorkload.avgActiveLoad} tasks.`,
    anomalyInterpretation:
      metrics.unusualPatterns.length > 0
        ? `${metrics.unusualPatterns.length} unusual reporting pattern(s) detected.`
        : 'Reporting volumes and category shares are within normal baseline variation.',
    recommendations: recs.slice(0, 5)
  };
}

/**
 * Strips unnecessary/raw lists and packages strictly aggregated, non-PII metrics for Gemini.
 */
export function buildAggregatedPayloadForAi(metrics, filters) {
  return {
    filters,
    insufficientData: metrics.insufficientData,
    kpis: metrics.kpis,
    hotspots: metrics.hotspots.slice(0, 6),
    wardTrends: metrics.wardTrends.slice(0, 8),
    weeklyPattern: metrics.weeklyPattern.slice(-8),
    monthlyPattern: metrics.monthlyPattern.slice(-6),
    collectionDelays: {
      overdueThresholdHours: metrics.collectionDelays.overdueThresholdHours,
      overdueCount: metrics.collectionDelays.overdueCount,
      pendingOverdueCount: metrics.collectionDelays.pendingOverdueCount,
      assignedOverdueCount: metrics.collectionDelays.assignedOverdueCount,
      avgResolutionHours: metrics.collectionDelays.avgResolutionHours,
      delayedWards: metrics.collectionDelays.delayedWards.slice(0, 5)
    },
    workerWorkload: {
      totalWorkers: metrics.workerWorkload.totalWorkers,
      unassignedReports: metrics.workerWorkload.unassignedReports,
      avgActiveLoad: metrics.workerWorkload.avgActiveLoad,
      maxPendingLoad: metrics.workerWorkload.maxPendingLoad,
      minPendingLoad: metrics.workerWorkload.minPendingLoad,
      hasImbalance: metrics.workerWorkload.hasImbalance,
      bottlenecks: metrics.workerWorkload.bottlenecks
    },
    unusualPatterns: metrics.unusualPatterns.slice(0, 5)
  };
}

function isRecommendationGrounded(rec, metrics) {
  if (!metrics) return true;
  const evidence = typeof rec.metricEvidence === 'string' ? rec.metricEvidence.trim() : '';
  const combinedText = `${rec.title} ${rec.rationale} ${evidence}`;
  const knownWards = (metrics.wardTrends || []).map((w) => w.ward.toLowerCase());

  // Require quantitative or known-ward evidence
  const hasDigit = /\d/.test(evidence);
  const mentionsKnownWard = knownWards.some((w) => combinedText.toLowerCase().includes(w));
  if (!evidence || (!hasDigit && !mentionsKnownWard)) {
    return false;
  }

  // Reject recommendations referencing wards that do not exist in measuredMetrics
  const wardMentions = combinedText.match(/\bWard\s+\d+(?:\s+[—-]\s+[A-Za-z]+)?/gi) || [];
  for (const mention of wardMentions) {
    const normalizedMention = mention.toLowerCase();
    const matchesKnown = knownWards.some(
      (kw) => kw.includes(normalizedMention) || normalizedMention.includes(kw.split('—')[0].trim())
    );
    if (knownWards.length > 0 && !matchesKnown) {
      return false;
    }
  }

  // Reject category claims unsupported by measured metrics
  if (rec.area === 'hotspots' && (metrics.hotspots || []).length === 0) return false;
  if (
    rec.area === 'delays' &&
    metrics.collectionDelays?.overdueCount === 0 &&
    metrics.collectionDelays?.avgResolutionHours === null
  ) {
    return false;
  }
  if (rec.area === 'anomalies' && (metrics.unusualPatterns || []).length === 0) return false;

  return true;
}

export function parseAdminInsightsAiResponse(rawText, fallback, metrics = null) {
  try {
    const cleaned = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    const validAreas = new Set(['hotspots', 'delays', 'workload', 'trends', 'anomalies']);
    const validPriorities = new Set(['high', 'medium', 'low']);

    const recs = Array.isArray(parsed.recommendations)
      ? parsed.recommendations
          .filter((r) => r && typeof r.title === 'string' && typeof r.rationale === 'string')
          .map((r) => ({
            priority: validPriorities.has(String(r.priority).toLowerCase()) ? String(r.priority).toLowerCase() : 'medium',
            area: validAreas.has(String(r.area).toLowerCase()) ? String(r.area).toLowerCase() : 'trends',
            title: r.title.trim(),
            rationale: r.rationale.trim(),
            metricEvidence: typeof r.metricEvidence === 'string' ? r.metricEvidence.trim() : ''
          }))
          .filter((r) => isRecommendationGrounded(r, metrics))
          .slice(0, 5)
      : fallback.recommendations;

    return {
      executiveSummary: typeof parsed.executiveSummary === 'string' && parsed.executiveSummary.trim() ? parsed.executiveSummary.trim() : fallback.executiveSummary,
      hotspotInterpretation: typeof parsed.hotspotInterpretation === 'string' && parsed.hotspotInterpretation.trim() ? parsed.hotspotInterpretation.trim() : fallback.hotspotInterpretation,
      trendInterpretation: typeof parsed.trendInterpretation === 'string' && parsed.trendInterpretation.trim() ? parsed.trendInterpretation.trim() : fallback.trendInterpretation,
      delayInterpretation: typeof parsed.delayInterpretation === 'string' && parsed.delayInterpretation.trim() ? parsed.delayInterpretation.trim() : fallback.delayInterpretation,
      workloadInterpretation: typeof parsed.workloadInterpretation === 'string' && parsed.workloadInterpretation.trim() ? parsed.workloadInterpretation.trim() : fallback.workloadInterpretation,
      anomalyInterpretation: typeof parsed.anomalyInterpretation === 'string' && parsed.anomalyInterpretation.trim() ? parsed.anomalyInterpretation.trim() : fallback.anomalyInterpretation,
      recommendations: recs.length > 0 ? recs : fallback.recommendations
    };
  } catch {
    return fallback;
  }
}
