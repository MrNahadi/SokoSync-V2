import { Router } from 'express';
import { authenticate, authorize, asyncHandler, ApiError } from '../middleware';
import { traceabilityService } from '../services/traceabilityService';
import { UserRole } from '../types';

const router = Router();

/**
 * GET /api/v1/traceability/:orderId
 * Get full traceability history for an order
 */
router.get(
    '/:orderId',
    authenticate,
    asyncHandler(async (req, res) => {
        const history = await traceabilityService.getTraceabilityHistory(req.params.orderId);
        res.json({ data: history });
    })
);

/**
 * POST /api/v1/traceability/:orderId/events
 * Record a new traceability event
 */
router.post(
    '/:orderId/events',
    authenticate,
    asyncHandler(async (req, res) => {
        const { event, latitude, longitude, actorId, actorType, metadata } = req.body;

        if (!event || latitude == null || longitude == null || !actorId || !actorType) {
            throw ApiError.badRequest('Missing required fields: event, latitude, longitude, actorId, actorType');
        }

        const recordId = await traceabilityService.recordEvent({
            orderId: req.params.orderId,
            event,
            latitude: parseFloat(latitude),
            longitude: parseFloat(longitude),
            actorId,
            actorType,
            metadata,
        });

        res.status(201).json({ data: { recordId } });
    })
);

/**
 * POST /api/v1/traceability/qr-code
 * Generate a QR code for a produce item (admin/farmer only)
 */
router.post(
    '/qr-code',
    authenticate,
    authorize(UserRole.ADMIN, UserRole.FARMER),
    asyncHandler(async (req, res) => {
        const { produceId } = req.body;

        if (!produceId) {
            throw ApiError.badRequest('produceId is required');
        }

        const result = await traceabilityService.generateQRCode(produceId);
        res.status(201).json({ data: result });
    })
);

export default router;
