import prisma from '../lib/prisma';
import { Prisma } from '@prisma/client';
import { logger } from '../utils/logger';

/**
 * Audit Logging Service
 *
 * Records all data access and modifications for compliance reporting.
 * Writes to the AuditLog Prisma model with structured metadata.
 */
class AuditService {
    /**
     * Log an auditable action
     */
    async logAction(params: {
        userId?: string;
        action: string;
        resourceType: string;
        resourceId?: string;
        details?: Record<string, unknown>;
        ipAddress?: string;
    }): Promise<string> {
        const entry = await prisma.auditLog.create({
            data: {
                userId: params.userId || null,
                action: params.action,
                resourceType: params.resourceType,
                resourceId: params.resourceId || null,
                details: (params.details || {}) as Prisma.InputJsonValue,
                ipAddress: params.ipAddress || null,
            },
        });

        logger.debug('Audit log created', {
            auditId: entry.id,
            action: params.action,
            resourceType: params.resourceType,
        });

        return entry.id;
    }

    /**
     * Query audit logs with filters
     */
    async getAuditLogs(filters: {
        userId?: string;
        action?: string;
        resourceType?: string;
        resourceId?: string;
        startDate?: Date;
        endDate?: Date;
        page?: number;
        limit?: number;
    }) {
        const page = filters.page || 1;
        const limit = Math.min(filters.limit || 50, 100);
        const skip = (page - 1) * limit;

        const where: Record<string, unknown> = {};
        if (filters.userId) where.userId = filters.userId;
        if (filters.action) where.action = filters.action;
        if (filters.resourceType) where.resourceType = filters.resourceType;
        if (filters.resourceId) where.resourceId = filters.resourceId;
        if (filters.startDate || filters.endDate) {
            where.createdAt = {
                ...(filters.startDate ? { gte: filters.startDate } : {}),
                ...(filters.endDate ? { lte: filters.endDate } : {}),
            };
        }

        const [entries, total] = await Promise.all([
            prisma.auditLog.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip,
                take: limit,
                include: { user: { select: { id: true, email: true, role: true } } },
            }),
            prisma.auditLog.count({ where }),
        ]);

        return {
            entries,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
}

export const auditService = new AuditService();
