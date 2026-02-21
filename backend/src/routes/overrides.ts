import { Router } from 'express';
import { authenticate, authorize, asyncHandler, ApiError } from '../middleware';
import { overrideService } from '../services/overrideService';
import { notificationService } from '../services/notificationService';
import { UserRole } from '../types';

const router = Router();

// ────────────────────────────────────────
// Admin Override Endpoints
// ────────────────────────────────────────

/**
 * POST /api/v1/admin/overrides
 * Apply an allocation override (admin only)
 */
router.post(
    '/overrides',
    authenticate,
    authorize(UserRole.ADMIN),
    asyncHandler(async (req, res) => {
        const { hotelId, produceId, newAllocation, reason, crisisModeConfirmed } = req.body;

        if (!hotelId || !produceId || newAllocation == null || !reason) {
            throw ApiError.badRequest('Missing required fields: hotelId, produceId, newAllocation, reason');
        }

        const result = await overrideService.applyOverride({
            adminId: req.user!.userId,
            hotelId,
            produceId,
            newAllocation: parseFloat(newAllocation),
            reason,
            crisisModeConfirmed,
        });

        // Notify affected parties
        const hotel = await (await import('../lib/prisma')).default.hotel.findUnique({
            where: { id: hotelId },
        });

        if (hotel) {
            await notificationService.notifyOverride({
                hotelId,
                hotelName: hotel.name,
                adminId: req.user!.userId,
                produceId,
                newAllocation: parseFloat(newAllocation),
                reason,
            });
        }

        res.status(201).json({ data: result });
    })
);

/**
 * GET /api/v1/admin/overrides
 * Get override history (admin only)
 */
router.get(
    '/overrides',
    authenticate,
    authorize(UserRole.ADMIN),
    asyncHandler(async (req, res) => {
        const history = await overrideService.getOverrideHistory({
            adminId: req.query.adminId as string | undefined,
            hotelId: req.query.hotelId as string | undefined,
            page: req.query.page ? parseInt(req.query.page as string) : undefined,
            limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
        });
        res.json({ data: history });
    })
);

// ────────────────────────────────────────
// Notification Endpoints
// ────────────────────────────────────────

/**
 * GET /api/v1/admin/notifications
 * Get notifications for the current user's entity
 */
router.get(
    '/notifications',
    authenticate,
    asyncHandler(async (req, res) => {
        const recipientId = req.user!.entityId || req.user!.userId;
        const result = await notificationService.getNotifications(recipientId, {
            unreadOnly: req.query.unreadOnly === 'true',
            page: req.query.page ? parseInt(req.query.page as string) : undefined,
            limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
        });
        res.json({ data: result });
    })
);

/**
 * PATCH /api/v1/admin/notifications/:id/read
 * Mark a notification as read
 */
router.patch(
    '/notifications/:id/read',
    authenticate,
    asyncHandler(async (req, res) => {
        await notificationService.markRead(req.params.id);
        res.json({ data: { success: true } });
    })
);

/**
 * POST /api/v1/admin/notifications/read-all
 * Mark all notifications as read for the current user
 */
router.post(
    '/notifications/read-all',
    authenticate,
    asyncHandler(async (req, res) => {
        const recipientId = req.user!.entityId || req.user!.userId;
        const count = await notificationService.markAllRead(recipientId);
        res.json({ data: { markedRead: count } });
    })
);

export default router;
