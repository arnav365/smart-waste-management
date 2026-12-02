import app from './app.js';
import { config } from './config/environment.js';

const server = app.listen(config.port, () => {
  console.log(`[SmartWaste API] Server running on port ${config.port} in ${config.nodeEnv} mode`);
  console.log(`[SmartWaste API] Health check available at: http://localhost:${config.port}/api/health`);
  console.log(`[SmartWaste API] DB Health check available at: http://localhost:${config.port}/api/health/db`);
});

// Graceful shutdown handling
const handleShutdown = (signal) => {
  console.log(`\n[SmartWaste API] Received ${signal}. Closing HTTP server gracefully...`);
  server.close(() => {
    console.log('[SmartWaste API] HTTP server closed. Exiting process.');
    process.exit(0);
  });
};

process.on('SIGINT', () => handleShutdown('SIGINT'));
process.on('SIGTERM', () => handleShutdown('SIGTERM'));

export default server;

