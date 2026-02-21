import { Request, Response, NextFunction } from 'express';
import { metricsService } from '../services/metricsService';

/**
 * Metrics Middleware
 *
 * Records API request duration and status code distributions
 * for monitoring and alerting.
 */
export function metricsMiddleware(req: Request, res: Response, next: NextFunction): void {
    const startTime = Date.now();

    res.on('finish', () => {
        const duration = Date.now() - startTime;
        const path = req.route?.path || req.path;

        // Record API latency
        metricsService.recordApiLatency(req.method, path, duration);

        // Track status code distribution
        metricsService.incrementCounter('http_requests_total', {
            method: req.method,
            status: String(res.statusCode),
            path,
        });
    });

    next();
}
