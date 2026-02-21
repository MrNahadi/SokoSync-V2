import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

/**
 * Notification Service
 *
 * Manages notifications for affected parties during admin overrides,
 * order updates, and system events. Stores notifications in the
 * Notification table for dashboard display and triggers SMS for farmers.
 */

interface NotificationPayload {
    recipientId: string;
    recipientType: 'hotel' | 'farmer' | 'driver' | 'admin';
    title: string;
    message: string;
    type: 'override' | 'order_update' | 'payment' | 'crisis' | 'system';
    metadata?: Record<string, unknown>;
}

class NotificationService {
    /**
     * Create a notification for a user/entity
     */
    async createNotification(payload: NotificationPayload): Promise<string> {
        const notification = await prisma.notification.create({
            data: {
                recipientId: payload.recipientId,
                recipientType: payload.recipientType,
                title: payload.title,
                message: payload.message,
                type: payload.type,
                metadata: payload.metadata ? JSON.parse(JSON.stringify(payload.metadata)) : undefined,
                read: false,
            },
        });

        logger.info('Notification created', {
            notificationId: notification.id,
            recipientId: payload.recipientId,
            type: payload.type,
        });

        return notification.id;
    }

    /**
     * Notify all affected parties about an allocation override
     */
    async notifyOverride(params: {
        hotelId: string;
        hotelName: string;
        adminId: string;
        produceId: string;
        newAllocation: number;
        reason: string;
    }): Promise<void> {
        // Notify the affected hotel
        await this.createNotification({
            recipientId: params.hotelId,
            recipientType: 'hotel',
            title: 'Allocation Override',
            message: `An admin has adjusted your allocation. New allocation: ${params.newAllocation} units. Reason: ${params.reason}`,
            type: 'override',
            metadata: {
                produceId: params.produceId,
                newAllocation: params.newAllocation,
                adminId: params.adminId,
            },
        });

        // Find farmers who supply this produce and notify them
        const farmersWithProduce = await prisma.produce.findMany({
            where: { id: params.produceId },
            select: { farmer: { select: { id: true, name: true, phoneNumber: true } } },
        });

        for (const p of farmersWithProduce) {
            await this.createNotification({
                recipientId: p.farmer.id,
                recipientType: 'farmer',
                title: 'Allocation Update',
                message: `Allocation for ${params.hotelName} has been adjusted. This may affect your pending orders.`,
                type: 'override',
                metadata: {
                    hotelId: params.hotelId,
                    produceId: params.produceId,
                },
            });
        }

        logger.info('Override notifications sent', {
            hotelId: params.hotelId,
            farmersNotified: farmersWithProduce.length,
        });
    }

    /**
     * Get notifications for an entity
     */
    async getNotifications(
        recipientId: string,
        options: { unreadOnly?: boolean; page?: number; limit?: number } = {}
    ) {
        const page = options.page || 1;
        const limit = Math.min(options.limit || 20, 100);
        const skip = (page - 1) * limit;

        const where: Record<string, unknown> = { recipientId };
        if (options.unreadOnly) {
            where.read = false;
        }

        const [notifications, total] = await Promise.all([
            prisma.notification.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip,
                take: limit,
            }),
            prisma.notification.count({ where }),
        ]);

        return {
            notifications,
            unreadCount: await prisma.notification.count({
                where: { recipientId, read: false },
            }),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    /**
     * Mark a notification as read
     */
    async markRead(notificationId: string): Promise<void> {
        await prisma.notification.update({
            where: { id: notificationId },
            data: { read: true },
        });
    }

    /**
     * Mark all notifications as read for a recipient
     */
    async markAllRead(recipientId: string): Promise<number> {
        const result = await prisma.notification.updateMany({
            where: { recipientId, read: false },
            data: { read: true },
        });
        return result.count;
    }
}

export const notificationService = new NotificationService();
