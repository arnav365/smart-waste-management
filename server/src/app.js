import express from 'express';
import cors from 'cors';
import { config } from './config/environment.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

// CORS configuration (supports single or comma-separated CLIENT_ORIGIN values)
const configuredOrigins = String(config.clientOrigin || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set([
    ...configuredOrigins,
    'http://localhost:5173',
    'http://127.0.0.1:5173'
  ])
);

app.use(
  cors({
    origin: (origin, callback) => {
      const normalizedOrigin = origin ? origin.replace(/\/+$/, '') : '';
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin || allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }
      const corsError = new Error(`CORS blocked request from origin: ${origin}`);
      corsError.status = 403;
      return callback(corsError);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true
  })
);

// JSON body parser with size limit
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Health Check API Routes
app.use('/api/health', healthRoutes);

// Authentication and RBAC Verification Routes
app.use('/api/auth', authRoutes);

// Waste Reporting & Grievance Lifecycle Routes
app.use('/api/reports', reportRoutes);

// Operational Intelligence & Real-Data Analytics Routes
app.use('/api/analytics', analyticsRoutes);

// Real-Time Notification & User Alert Routes
app.use('/api/notifications', notificationRoutes);

// AI-Powered Waste Classification Routes (Week 7.1)
app.use('/api/ai', aiRoutes);

// 404 Fallback for undefined routes
app.use(notFoundHandler);

// Centralized Error Handling Middleware
app.use(errorHandler);

export default app;

