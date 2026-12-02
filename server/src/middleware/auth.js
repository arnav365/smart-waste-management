import { getSupabaseClient, getServiceRoleClient } from '../lib/supabase.js';

/**
 * Express middleware to authenticate Supabase JWT tokens.
 * Verifies the token using the Supabase server client and retrieves
 * the user's verified role and attributes from public.profiles.
 */
export const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Authorization bearer token is missing or malformed.'
    });
  }

  const token = authHeader.split(' ')[1]?.trim();

  if (!token) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Authorization token string is empty.'
    });
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Authentication service is unconfigured on the server.'
    });
  }

  try {
    // Cryptographically verify token signature, expiration, and user identity
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid, expired, or revoked authentication token.'
      });
    }

    // Retrieve verified user profile and assigned RBAC role
    let userRole = 'resident';
    let profileData = null;

    try {
      const dbClient = getServiceRoleClient() || getSupabaseClient(token) || supabase;
      const { data: profile } = await dbClient
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (profile) {
        profileData = profile;
        userRole = profile.role || 'resident';
      } else {
        // Fallback to metadata if trigger has not populated profile yet
        userRole = user.user_metadata?.role || 'resident';
      }
    } catch {
      userRole = user.user_metadata?.role || 'resident';
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: userRole,
      profile: profileData,
      metadata: user.user_metadata || {}
    };
    req.token = token;

    next();
  } catch (err) {
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'An error occurred during authentication verification.',
      details: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

/**
 * Role-Based Access Control (RBAC) middleware factory.
 * Enforces that req.user has one of the allowed roles.
 *
 * @param {...string} allowedRoles - One or more role names, e.g. 'admin', 'worker', 'resident'
 */
export const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required prior to role evaluation.'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `Access denied. Endpoint requires one of [${allowedRoles.join(', ')}], but current role is '${req.user.role}'.`
      });
    }

    next();
  };
};

