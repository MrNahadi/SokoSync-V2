import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ErrorResponse } from '../types';

/**
 * Custom API Error class
 */
export class ApiError extends Error {
    public statusCode: number;
    public code: string;
    public details?: unknown;

    constructor(statusCode: number, code: string, message: string, details?: unknown) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        this.name = 'ApiError';
    }

    static badRequest(message: string, details?: unknown): ApiError {
        return new ApiError(400, 'BAD_REQUEST', message, details);
    }

    static unauthorized(message = 'Authentication required'): ApiError {
        return new ApiError(401, 'UNAUTHORIZED', message);
    }

    static forbidden(message = 'Insufficient permissions'): ApiError {
        return new ApiError(403, 'FORBIDDEN', message);
    }

    static notFound(resource: string): ApiError {
        return new ApiError(404, 'NOT_FOUND', `${resource} not found`);
    }

    static conflict(message: string, details?: unknown): ApiError {
        return new ApiError(409, 'CONFLICT', message, details);
    }

    static internal(message = 'Internal server error'): ApiError {
        return new ApiError(500, 'INTERNAL_ERROR', message);
    }
}

/**
 * Global error handler middleware
 */
export function errorHandler(
    err: Error,
    req: Request,
    res: Response,
    _next: NextFunction
): void {
    const requestId = (req as any).requestId || uuidv4();

    if (err instanceof ApiError) {
        const response: ErrorResponse = {
            error: {
                code: err.code,
                message: err.message,
                details: err.details,
                timestamp: new Date().toISOString(),
                requestId,
            },
        };
        res.status(err.statusCode).json(response);
        return;
    }

    // Log unexpected errors
    console.error(`[${requestId}] Unhandled error:`, err);

    const response: ErrorResponse = {
        error: {
            code: 'INTERNAL_ERROR',
            message: 'An unexpected error occurred',
            timestamp: new Date().toISOString(),
            requestId,
        },
    };
    res.status(500).json(response);
}

/**
 * Async route handler wrapper to catch promise rejections
 */
export function asyncHandler(
    fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) {
    return (req: Request, res: Response, next: NextFunction) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
}
