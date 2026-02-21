import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { JwtPayload, UserRole } from '../types';
import { ApiError } from './errorHandler';

// Extend Express Request to include user info
declare global {
    namespace Express {
        interface Request {
            user?: JwtPayload;
            requestId?: string;
        }
    }
}

/**
 * JWT authentication middleware
 * Validates Bearer token and attaches user info to request
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw ApiError.unauthorized('Missing or invalid authorization header');
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;
        req.user = decoded;
        next();
    } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
            throw ApiError.unauthorized('Token expired');
        }
        throw ApiError.unauthorized('Invalid token');
    }
}

/**
 * Role-based authorization middleware
 * Must be used after authenticate middleware
 */
export function authorize(...roles: UserRole[]) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        if (!req.user) {
            throw ApiError.unauthorized();
        }

        if (!roles.includes(req.user.role)) {
            throw ApiError.forbidden(
                `Role '${req.user.role}' does not have access. Required: ${roles.join(', ')}`
            );
        }

        next();
    };
}

/**
 * Generate a JWT token for a user
 */
export function generateToken(payload: JwtPayload): string {
    return jwt.sign(payload, config.jwt.secret, {
        expiresIn: config.jwt.expiresIn,
    } as jwt.SignOptions);
}
