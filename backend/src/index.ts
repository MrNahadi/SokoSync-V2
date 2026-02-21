import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { v4 as uuidv4 } from 'uuid';
import { config } from './config';
import { errorHandler, auditMiddleware } from './middleware';
import { metricsMiddleware } from './middleware/metricsMiddleware';
import { metricsService } from './services/metricsService';
import { alertService } from './services/alertService';

// Import routes
import authRoutes from './routes/auth';
import produceRoutes from './routes/produce';
import orderRoutes from './routes/orders';
import crisisRoutes from './routes/crisis';
import analyticsRoutes from './routes/analytics';
import farmerRoutes from './routes/farmers';
import driverRoutes from './routes/drivers';
import webhookRoutes from './routes/webhooks';
import invoiceRoutes from './routes/invoices';
import traceabilityRoutes from './routes/traceability';
import adminRoutes from './routes/overrides';

const app = express();

// ============================
// Global Middleware
// ============================

// Security headers
app.use(helmet());

// CORS
app.use(cors({
    origin: config.nodeEnv === 'production'
        ? ['https://dashboard.sokosync.com']
        : ['http://localhost:5173', 'http://localhost:3000'],
    credentials: true,
}));

// Request parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Logging
app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));

// Request ID injection
app.use((req, _res, next) => {
    req.requestId = uuidv4().slice(0, 12);
    next();
});

// Audit logging for data-modifying requests
app.use(auditMiddleware);

// Metrics collection
app.use(metricsMiddleware);

// ============================
// Routes
// ============================

// Health check
app.get('/health', (_req, res) => {
    res.json({
        status: 'ok',
        service: 'sokosync-api',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
    });
});

// Metrics endpoint (no auth — for monitoring systems)
app.get('/metrics', (_req, res) => {
    res.json(metricsService.getAllMetrics());
});

// Active alerts endpoint
app.get('/alerts', (_req, res) => {
    const result = alertService.checkAlerts();
    res.json({
        activeAlerts: alertService.getActiveAlerts(),
        lastCheck: result,
    });
});

// API v1 routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/produce', produceRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/crisis-mode', crisisRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/farmers', farmerRoutes);
app.use('/api/v1/drivers', driverRoutes);
app.use('/api/v1/invoices', invoiceRoutes);
app.use('/api/v1/traceability', traceabilityRoutes);
app.use('/api/v1/admin', adminRoutes);

// Webhook routes (no auth)
app.use('/webhooks', webhookRoutes);

// 404 handler
app.use((_req, res) => {
    res.status(404).json({
        error: {
            code: 'NOT_FOUND',
            message: 'The requested endpoint does not exist',
            timestamp: new Date().toISOString(),
        },
    });
});

// Global error handler (must be last)
app.use(errorHandler);

// ============================
// Server Start
// ============================

const server = app.listen(config.port, () => {
    console.log(`
  ╔═══════════════════════════════════════╗
  ║        SokoSync API Server            ║
  ║                                       ║
  ║  Port:    ${String(config.port).padEnd(27)}║
  ║  Env:     ${config.nodeEnv.padEnd(27)}║
  ║  Status:  Running ✓                   ║
  ╚═══════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received. Shutting down gracefully...');
    server.close(() => {
        console.log('Server closed.');
        process.exit(0);
    });
});

export default app;
