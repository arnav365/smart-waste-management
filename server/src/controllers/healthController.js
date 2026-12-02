import { getSupabaseClient } from '../lib/supabase.js';
import { config, isSupabaseConfigured } from '../config/environment.js';

const startTime = Date.now();

/**
 * Controller: GET /api/health
 * Returns service uptime, environment, and operational state.
 */
export const getHealth = (req, res) => {
  const uptimeSeconds = Math.floor((Date.now() - startTime) / 1000);

  return res.status(200).json({
    status: 'healthy',
    service: 'smartwaste-api',
    version: '0.1.0',
    environment: config.nodeEnv,
    uptimeSeconds,
    timestamp: new Date().toISOString()
  });
};

/**
 * Controller: GET /api/health/db
 * Checks database connectivity via Supabase PostgreSQL.
 * If credentials are not set, returns 503 with non-sensitive instructions.
 */
export const getDbHealth = async (req, res, next) => {
  try {
    if (!isSupabaseConfigured()) {
      return res.status(503).json({
        status: 'unconfigured',
        database: 'disconnected',
        message: 'Supabase credentials are not configured or are using default placeholders.',
        instructions: 'Add valid SUPABASE_URL and SUPABASE_ANON_KEY to server/.env and execute migration 001_initial_health_check.sql in Supabase SQL Editor.',
        timestamp: new Date().toISOString()
      });
    }

    const client = getSupabaseClient();
    const queryStart = Date.now();

    const { data, error } = await client
      .from('system_health')
      .select('service_name, status, version, updated_at')
      .eq('service_name', 'smartwaste-core')
      .maybeSingle();

    const latencyMs = Date.now() - queryStart;

    if (error) {
      return res.status(503).json({
        status: 'unhealthy',
        database: 'error',
        latencyMs,
        error: error.message,
        details: error.details || 'Check whether migration 001_initial_health_check.sql has been executed in Supabase.',
        timestamp: new Date().toISOString()
      });
    }

    return res.status(200).json({
      status: 'healthy',
      database: 'connected',
      latencyMs,
      data: data || { note: 'Connected, but no record found matching service_name smartwaste-core' },
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    next(err);
  }
};

