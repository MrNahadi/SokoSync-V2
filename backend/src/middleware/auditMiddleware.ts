import { Request, Response, NextFunction } from 'express';
import { auditService } from '../services/auditService';

/**
 * Audit Middleware
 *
 * Automatically logs data-modifying requests (POST, PUT, PATCH, DELETE)
 * to the audit trail after the response is sent.
 */
const AUDITABLE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function auditMiddleware(req: Request, res: Response, next: NextFunction): void {
    if (!AUDITABLE_METHODS.has(req.method)) {
        next();
        return;
    }

    const startTime = Date.now();

    // Use the 'finish' event — fires after the response has been sent
    res.on('finish', () => {
        const duration = Date.now() - startTime;

        auditService.logAction({
            userId: req.user?.userId,
            action: `${req.method} ${req.baseUrl}${req.path}`,
            resourceType: extractResourceType(req.baseUrl + req.path),
            resourceId: req.params.id || req.params.orderId || undefined,
            details: {
                method: req.method,
                path: req.baseUrl + req.path,
                statusCode: res.statusCode,
                duration,
                requestId: req.requestId,
            },
            ipAddress: req.ip || req.socket.remoteAddress,
        }).catch(() => {
            // Silently swallow audit log failures — don't break the request
        });
    });

    next();
}

/**
 * Extract a resource type from a URL path.
 * e.g. /api/v1/orders/123 → "order"
 */
function extractResourceType(path: string): string {
    const segments = path.split('/').filter(Boolean);
    // Find the first non-version segment after 'api'
    const apiIndex = segments.indexOf('api');
    const resourceIndex = apiIndex >= 0 ? apiIndex + 2 : 0;
    const resource = segments[resourceIndex] || 'unknown';
    // Singularize naive: remove trailing 's'
    return resource.endsWith('s') ? resource.slice(0, -1) : resource;
}
