/**
 * SmartWaste Notification Service
 * Orchestrates event-driven notification generation for residents, workers, and administrators.
 * Uses trusted server-side execution (getServiceRoleClient or secure fallback) to safely
 * deliver cross-user notifications without weakening Row Level Security.
 */

import { getServiceRoleClient } from '../lib/supabase.js';

/**
 * Resolves the appropriate database client for privileged notification operations.
 * Prioritizes the server-side service-role client (which bypasses RLS in trusted backend tasks).
 * Falls back to the provided user client if service_role is not configured.
 */
function resolveDatabaseClient(providedClient) {
  const serviceClient = getServiceRoleClient();
  return serviceClient || providedClient;
}

/**
 * Creates a notification record in public.notifications
 * Avoids duplicate notifications for the same event and related report.
 */
export async function createNotification(supabase, {
  userId,
  title,
  message,
  notificationType,
  relatedReportId = null
}) {
  if (!userId || !title || !message || !notificationType) {
    console.warn('[NotificationService] Missing required notification fields:', {
      hasUserId: Boolean(userId),
      hasTitle: Boolean(title),
      hasMessage: Boolean(message),
      hasType: Boolean(notificationType)
    });
    return { success: false, error: 'Missing required notification fields' };
  }

  const client = resolveDatabaseClient(supabase);
  if (!client) {
    console.warn('[NotificationService] Database service is unconfigured. Cannot deliver notification.');
    return { success: false, error: 'Database service is unconfigured' };
  }

  const isServiceRole = Boolean(getServiceRoleClient() && client === getServiceRoleClient());

  try {
    const table = client.from ? client.from('notifications') : null;
    if (!table || typeof table.select !== 'function') {
      console.warn('[NotificationService] Notifications table not available on database client.');
      return { success: false, error: 'Database table not available' };
    }

    // Duplicate prevention: check if identical unread notification was issued in last 60 seconds
    const oneMinuteAgo = new Date(Date.now() - 60000).toISOString();
    let dupQuery = table
      .select('id')
      .eq('user_id', userId)
      .eq('notification_type', notificationType)
      .eq('is_read', false);

    if (relatedReportId && typeof dupQuery.eq === 'function') {
      dupQuery = dupQuery.eq('related_report_id', relatedReportId);
    }

    if (typeof dupQuery.gte === 'function') {
      dupQuery = dupQuery.gte('created_at', oneMinuteAgo);
    }

    const { data: existing } = await dupQuery;
    if (existing && existing.length > 0) {
      console.log(`[NotificationService] Duplicate notification suppressed for type '${notificationType}' (recipient: ${userId}, report: ${relatedReportId || 'none'})`);
      return { success: true, duplicate: true, id: existing[0].id };
    }

    const { data, error } = await client
      .from('notifications')
      .insert({
        user_id: userId,
        title,
        message,
        notification_type: notificationType,
        related_report_id: relatedReportId || null,
        is_read: false
      })
      .select()
      .single();

    if (error) {
      // Fallback: If RLS blocked insert, attempt secure database RPC if available
      if (
        (error.code === '42501' || error.message?.includes('row-level security') || error.message?.includes('policy')) &&
        typeof client.rpc === 'function'
      ) {
        console.warn(`[NotificationService] RLS blocked insert for '${notificationType}' (recipient: ${userId}). Attempting RPC fallback...`);
        const { data: rpcId, error: rpcErr } = await client.rpc('create_system_notification', {
          p_user_id: userId,
          p_title: title,
          p_message: message,
          p_notification_type: notificationType,
          p_related_report_id: relatedReportId || null
        });

        if (!rpcErr) {
          console.log(`[NotificationService] Notification delivered via RPC: '${title}' [${notificationType}] to recipient ${userId}`);
          return {
            success: true,
            notification: {
              id: rpcId,
              user_id: userId,
              title,
              message,
              notification_type: notificationType,
              related_report_id: relatedReportId || null,
              is_read: false
            }
          };
        }
        console.warn(`[NotificationService] RPC fallback failed: ${rpcErr.message}`);
      }

      console.warn(`[NotificationService] Error inserting notification '${notificationType}' (recipient: ${userId}, client: ${isServiceRole ? 'service_role' : 'user_jwt'}, code: ${error.code || 'unknown'}): ${error.message}`);
      return { success: false, error: error.message };
    }

    console.log(`[NotificationService] Notification delivered: '${title}' [${notificationType}] to recipient ${userId} (id: ${data?.id || 'created'})`);
    return { success: true, notification: data };
  } catch (err) {
    console.error(`[NotificationService] Unhandled error in createNotification for '${notificationType}':`, err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Event: Resident successfully submits a new waste report
 * 1. Confirms submission to the resident.
 * 2. Notifies municipal administrators that a new report requires triage/dispatch.
 */
export async function notifyReportCreated(supabase, report) {
  if (!report) return;

  const client = resolveDatabaseClient(supabase);
  if (!client) {
    console.warn('[NotificationService] notifyReportCreated skipped: database client unconfigured.');
    return;
  }

  console.log(`[NotificationService] Dispatching creation notifications for report ${report.id} (ward: ${report.ward || 'unspecified'}).`);

  try {
    // 1. Notify Resident
    const residentRes = await createNotification(client, {
      userId: report.user_id,
      title: 'Report Submitted Successfully',
      message: `Your grievance "${report.title}" (${report.waste_category}) in ${report.ward} has been logged and sent for municipal review.`,
      notificationType: 'report_submitted',
      relatedReportId: report.id
    });

    if (!residentRes.success && !residentRes.duplicate) {
      console.warn(`[NotificationService] Failed to notify resident for report ${report.id}: ${residentRes.error}`);
    }

    // 2. Fetch Administrators to notify
    let admins = [];
    const profilesTable = client.from ? client.from('profiles') : null;
    if (profilesTable && typeof profilesTable.select === 'function') {
      const { data, error } = await profilesTable
        .select('id')
        .eq('role', 'admin');
      if (error) {
        console.warn(`[NotificationService] Error fetching admin profiles for report ${report.id}: ${error.message}`);
      } else if (data && data.length > 0) {
        admins = data;
      }
    }

    // Fallback: If caller RLS blocked selecting admin profiles, try SECURITY DEFINER RPC
    if (admins.length === 0 && typeof client.rpc === 'function') {
      const { data: rpcAdmins } = await client.rpc('get_admin_user_ids');
      if (rpcAdmins && rpcAdmins.length > 0) {
        admins = rpcAdmins.map((item) => (typeof item === 'object' && item.id ? item : { id: item }));
      }
    }

    if (admins.length === 0) {
      console.warn(`[NotificationService] Warning: No administrator accounts discovered to notify for new report ${report.id}. Ensure admin accounts exist and service-role is configured.`);
    } else {
      console.log(`[NotificationService] Notifying ${admins.length} administrator(s) for report ${report.id}.`);
      for (const admin of admins) {
        const adminRes = await createNotification(client, {
          userId: admin.id,
          title: 'New Waste Grievance Logged',
          message: `New grievance "${report.title}" (${report.waste_category}) in ${report.ward}. Awaiting worker dispatch.`,
          notificationType: 'admin_new_report',
          relatedReportId: report.id
        });
        if (!adminRes.success && !adminRes.duplicate) {
          console.warn(`[NotificationService] Failed to notify admin ${admin.id} for report ${report.id}: ${adminRes.error}`);
        }
      }
    }
  } catch (err) {
    console.warn('[NotificationService] Error in notifyReportCreated:', err.message);
  }
}

/**
 * Event: Administrator assigns or reassigns report to a municipal worker
 * 1. Alerts worker of new task assignment with instructions.
 * 2. Informs resident that a crew has been dispatched.
 */
export async function notifyReportAssigned(supabase, report, workerProfile, isReassign = false, notes = null) {
  if (!report || !workerProfile) {
    console.warn('[NotificationService] notifyReportAssigned skipped: missing report or workerProfile.');
    return;
  }

  const client = resolveDatabaseClient(supabase);
  if (!client) {
    console.warn('[NotificationService] notifyReportAssigned skipped: database client unconfigured.');
    return;
  }

  console.log(`[NotificationService] Dispatching assignment notification for report ${report.id} to worker ${workerProfile.id} (reassign: ${isReassign}).`);

  try {
    // 1. Notify Assigned Worker
    const instructionText = notes ? ` Instructions: "${notes}"` : '';
    const workerRes = await createNotification(client, {
      userId: workerProfile.id,
      title: isReassign ? 'Task Reassigned to You' : 'New Field Task Assignment',
      message: `You have been assigned to clear grievance "${report.title}" in ${report.ward}.${instructionText}`,
      notificationType: isReassign ? 'worker_reassigned' : 'worker_assigned',
      relatedReportId: report.id
    });

    if (!workerRes.success && !workerRes.duplicate) {
      console.warn(`[NotificationService] Failed to notify worker ${workerProfile.id} for report ${report.id}: ${workerRes.error}`);
    }

    // 2. Notify Resident
    const workerName = workerProfile.full_name || 'Assigned Crew';
    const residentRes = await createNotification(client, {
      userId: report.user_id,
      title: 'Collection Crew Dispatched',
      message: `Your report "${report.title}" has been assigned to specialist ${workerName} for field clearance.`,
      notificationType: 'report_assigned',
      relatedReportId: report.id
    });

    if (!residentRes.success && !residentRes.duplicate) {
      console.warn(`[NotificationService] Failed to notify resident ${report.user_id} for assigned report ${report.id}: ${residentRes.error}`);
    }
  } catch (err) {
    console.warn('[NotificationService] Error in notifyReportAssigned:', err.message);
  }
}

/**
 * Event: Report status is modified by worker or administrator
 * 1. Alerts citizen resident of status milestones (in_progress, resolved, rejected, acknowledged).
 * 2. Alerts administrators when grievance is resolved or rejected.
 */
export async function notifyReportStatusUpdated(supabase, report, newStatus, notes = null) {
  if (!report || !newStatus) {
    console.warn('[NotificationService] notifyReportStatusUpdated skipped: missing report or status.');
    return;
  }

  const client = resolveDatabaseClient(supabase);
  if (!client) {
    console.warn('[NotificationService] notifyReportStatusUpdated skipped: database client unconfigured.');
    return;
  }

  console.log(`[NotificationService] Dispatching status update notification for report ${report.id} -> '${newStatus}'.`);

  try {
    const statusTypeMap = {
      in_progress: {
        title: 'Cleanup In Progress',
        message: `Sanitation crew is actively servicing your report "${report.title}".`,
        type: 'report_in_progress'
      },
      resolved: {
        title: 'Waste Grievance Resolved',
        message: `Your report "${report.title}" has been cleared and verified.${notes ? ` Remarks: "${notes}"` : ''}`,
        type: 'report_resolved'
      },
      rejected: {
        title: 'Report Status: Rejected',
        message: `Your report "${report.title}" was reviewed and marked as rejected/non-actionable.${notes ? ` Remarks: "${notes}"` : ''}`,
        type: 'report_rejected'
      },
      acknowledged: {
        title: 'Report Acknowledged',
        message: `Municipal dispatch has acknowledged your grievance "${report.title}".`,
        type: 'report_acknowledged'
      }
    };

    const residentNotification = statusTypeMap[newStatus];
    if (residentNotification) {
      const res = await createNotification(client, {
        userId: report.user_id,
        title: residentNotification.title,
        message: residentNotification.message,
        notificationType: residentNotification.type,
        relatedReportId: report.id
      });
      if (!res.success && !res.duplicate) {
        console.warn(`[NotificationService] Failed to notify resident ${report.user_id} on status '${newStatus}': ${res.error}`);
      }
    }

    // If status is resolved or rejected, inform administrators for audit oversight
    if (['resolved', 'rejected'].includes(newStatus)) {
      let admins = [];
      const profilesTable = client.from ? client.from('profiles') : null;
      if (profilesTable && typeof profilesTable.select === 'function') {
        const { data, error } = await profilesTable
          .select('id')
          .eq('role', 'admin');
        if (error) {
          console.warn(`[NotificationService] Error fetching admins on status update for report ${report.id}: ${error.message}`);
        } else if (data && data.length > 0) {
          admins = data;
        }
      }

      if (admins.length === 0 && typeof client.rpc === 'function') {
        const { data: rpcAdmins } = await client.rpc('get_admin_user_ids');
        if (rpcAdmins && rpcAdmins.length > 0) {
          admins = rpcAdmins.map((item) => (typeof item === 'object' && item.id ? item : { id: item }));
        }
      }

      if (admins.length === 0) {
        console.warn(`[NotificationService] Warning: No administrator accounts discovered for resolution/rejection audit of report ${report.id}.`);
      } else {
        console.log(`[NotificationService] Notifying ${admins.length} administrator(s) of report ${report.id} ${newStatus}.`);
        for (const admin of admins) {
          const adminRes = await createNotification(client, {
            userId: admin.id,
            title: `Grievance ${newStatus === 'resolved' ? 'Resolved' : 'Rejected'}: ${report.title}`,
            message: `Report "${report.title}" in ${report.ward} was marked ${newStatus}.${notes ? ` Remarks: "${notes}"` : ''}`,
            notificationType: 'admin_status_update',
            relatedReportId: report.id
          });
          if (!adminRes.success && !adminRes.duplicate) {
            console.warn(`[NotificationService] Failed to notify admin ${admin.id} on status '${newStatus}': ${adminRes.error}`);
          }
        }
      }
    }
  } catch (err) {
    console.warn('[NotificationService] Error in notifyReportStatusUpdated:', err.message);
  }
}
