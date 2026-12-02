import { config } from '../config/environment.js';

/**
 * Centralized Express Error Handling Middleware.
 * Standardizes API error responses and hides stack traces in production.
 */
export const errorHandler = (err, req, res, next) => { // eslint-disable-line no-unused-vars
  const status = err.status || err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  const response = {
    success: false,
    error: {
      status,
      message
    }
  };

  if (config.nodeEnv !== 'production' && err.stack) {
    response.error.stack = err.stack;
  }

  res.status(status).json(response);
};

