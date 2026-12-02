/**
 * In-Memory Sliding Window Rate Limiter for AI Classification
 *
 * Protects expensive AI model inference endpoints against abuse and DoS.
 * Limits requests per user ID (or client IP fallback).
 */

const WINDOW_MS = 60 * 1000; // 1 minute window
const MAX_REQUESTS = 15; // Max 15 requests per minute

const requestLogs = new Map();

// Periodic cleanup of expired rate limit entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, timestamps] of requestLogs.entries()) {
    const valid = timestamps.filter(t => now - t < WINDOW_MS);
    if (valid.length === 0) {
      requestLogs.delete(key);
    } else {
      requestLogs.set(key, valid);
    }
  }
}, 5 * 60 * 1000).unref();

export const aiRateLimiter = (req, res, next) => {
  const identifier = req.user?.id || req.ip || 'anonymous';
  const now = Date.now();

  const timestamps = requestLogs.get(identifier) || [];
  const recentRequests = timestamps.filter(t => now - t < WINDOW_MS);

  if (recentRequests.length >= MAX_REQUESTS) {
    const oldest = recentRequests[0];
    const retryAfterSeconds = Math.ceil((oldest + WINDOW_MS - now) / 1000);

    res.set('Retry-After', String(retryAfterSeconds));
    return res.status(429).json({
      error: 'Too Many Requests',
      message: `AI classification rate limit reached (${MAX_REQUESTS} requests/minute). Please try again in ${retryAfterSeconds} seconds.`
    });
  }

  recentRequests.push(now);
  requestLogs.set(identifier, recentRequests);
  next();
};

/**
 * Reset rate limit cache (for unit testing)
 */
export const resetAiRateLimits = () => {
  requestLogs.clear();
};
