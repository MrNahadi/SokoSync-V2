import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

/**
 * Data Deletion Service
 *
 * Implements GDPR/Kenya Data Protection Act compliant data deletion.
 * Removes personal data while retaining anonymized transaction records.
 */
class DataDeletionService {
    /**
     * Request deletion for a user — creates audit trail and marks for processing.
     * Actual deletion can be deferred up to 30 days per regulation.
     */
    async requestDeletion(userId: string, requestedBy: string): Promise<{ requestId: string; scheduledAt: Date }> {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (!user) {
            throw new Error(`User ${userId} not found`);
        }

        const scheduledAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

        // Log the deletion request as an audit entry
        const auditEntry = await prisma.auditLog.create({
            data: {
                userId: requestedBy,
                action: 'DATA_DELETION_REQUESTED',
                resourceType: 'user',
                resourceId: userId,
                details: {
                    targetUserId: userId,
                    targetRole: user.role,
                    scheduledAt: scheduledAt.toISOString(),
                },
            },
        });

        logger.info('Data deletion requested', {
            requestId: auditEntry.id,
            targetUserId: userId,
            scheduledAt: scheduledAt.toISOString(),
        });

        return { requestId: auditEntry.id, scheduledAt };
    }

    /**
     * Execute deletion — anonymize PII across all related tables.
     * Retains anonymized order/transaction records for financial compliance.
     */
    async executeDeletion(userId: string): Promise<{ anonymizedRecords: number }> {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (!user) {
            throw new Error(`User ${userId} not found`);
        }

        let anonymizedRecords = 0;

        await prisma.$transaction(async (tx) => {
            // Anonymize the user record
            await tx.user.update({
                where: { id: userId },
                data: {
                    email: null,
                    phone: null,
                    password: 'DELETED',
                    isActive: false,
                },
            });
            anonymizedRecords++;

            // Anonymize entity-specific data based on role
            if (user.role === 'farmer' && user.entityId) {
                await tx.farmer.update({
                    where: { id: user.entityId },
                    data: {
                        name: `Anonymized Farmer ${user.entityId.slice(0, 8)}`,
                        kraPin: null,
                        phoneNumber: `deleted-${user.entityId.slice(0, 8)}`,
                    },
                });
                anonymizedRecords++;
            } else if (user.role === 'driver' && user.entityId) {
                await tx.driver.update({
                    where: { id: user.entityId },
                    data: {
                        name: `Anonymized Driver ${user.entityId.slice(0, 8)}`,
                        phoneNumber: `deleted-${user.entityId.slice(0, 8)}`,
                    },
                });
                anonymizedRecords++;
            } else if (user.role === 'hotel_staff' && user.entityId) {
                // Hotel records are not individually anonymized as they are organizational
                logger.info('Hotel staff deletion — hotel record preserved', {
                    userId,
                    hotelId: user.entityId,
                });
            }

            // Create completion audit log
            await tx.auditLog.create({
                data: {
                    userId: null, // system action
                    action: 'DATA_DELETION_EXECUTED',
                    resourceType: 'user',
                    resourceId: userId,
                    details: {
                        anonymizedRecords,
                        role: user.role,
                    },
                },
            });
        });

        logger.info('Data deletion executed', {
            userId,
            anonymizedRecords,
        });

        return { anonymizedRecords };
    }
}

export const dataDeletionService = new DataDeletionService();
