import prisma from '../lib/prisma';
import { Prisma } from '@prisma/client';
import { logger } from '../utils/logger';
import { auditService } from './auditService';

/**
 * Override Service
 *
 * Manages admin allocation overrides with validation,
 * crisis mode confirmation, and audit logging.
 */

interface OverrideRequest {
    adminId: string;
    hotelId: string;
    produceId: string;
    newAllocation: number;
    reason: string;
    crisisModeConfirmed?: boolean;
}

class OverrideService {
    private static readonly MIN_ALLOCATION_THRESHOLD = 0;

    /**
     * Apply an allocation override.
     * Validates thresholds and requires crisis mode confirmation when active.
     */
    async applyOverride(override: OverrideRequest): Promise<{ overrideId: string }> {
        // Validate minimum allocation threshold
        if (override.newAllocation < OverrideService.MIN_ALLOCATION_THRESHOLD) {
            throw new Error(
                `Allocation cannot be below minimum threshold (${OverrideService.MIN_ALLOCATION_THRESHOLD})`
            );
        }

        // Check if crisis mode is active
        const crisisConfig = await prisma.systemConfig.findUnique({
            where: { key: 'crisis_mode' },
        });
        const crisisActive = crisisConfig ? (crisisConfig.value as { enabled?: boolean })?.enabled === true : false;

        // Require additional confirmation during crisis mode
        if (crisisActive && !override.crisisModeConfirmed) {
            throw new Error('Crisis mode is active — additional confirmation required for allocation overrides');
        }

        // Validate hotel exists
        const hotel = await prisma.hotel.findUnique({ where: { id: override.hotelId } });
        if (!hotel) {
            throw new Error(`Hotel ${override.hotelId} not found`);
        }

        // Log the override action in audit trail
        const auditId = await auditService.logAction({
            userId: override.adminId,
            action: 'ALLOCATION_OVERRIDE',
            resourceType: 'allocation',
            resourceId: override.hotelId,
            details: {
                hotelId: override.hotelId,
                hotelName: hotel.name,
                produceId: override.produceId,
                newAllocation: override.newAllocation,
                reason: override.reason,
                crisisModeActive: crisisActive,
                crisisModeConfirmed: override.crisisModeConfirmed || false,
            } as unknown as Record<string, unknown>,
        });

        logger.info('Allocation override applied', {
            overrideId: auditId,
            hotelId: override.hotelId,
            adminId: override.adminId,
        });

        return { overrideId: auditId };
    }

    /**
     * Get override history with filters
     */
    async getOverrideHistory(filters: {
        adminId?: string;
        hotelId?: string;
        page?: number;
        limit?: number;
    }) {
        return auditService.getAuditLogs({
            userId: filters.adminId,
            action: 'ALLOCATION_OVERRIDE',
            resourceId: filters.hotelId,
            page: filters.page,
            limit: filters.limit,
        });
    }
}

export const overrideService = new OverrideService();
