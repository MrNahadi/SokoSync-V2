import { Router } from 'express';
import { z } from 'zod';
import { allocationService } from '../services/allocationService';
import { asyncHandler } from '../middleware/errorHandler';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { UserRole } from '../types';
import prisma from '../lib/prisma';

const router = Router();

// ============================
// Validation Schemas
// ============================

const toggleSchema = z.object({
    enabled: z.boolean(),
    reason: z.string().min(1),
});

const overrideSchema = z.object({
    hotelId: z.string().uuid(),
    produceId: z.string().uuid(),
    newAllocation: z.number().positive(),
    reason: z.string().min(1),
    crisisModeConfirmed: z.boolean().optional(),
});

// ============================
// Routes
// ============================

/**
 * GET /api/v1/crisis-mode
 * Get current crisis mode status
 */
router.get('/',
    authenticate,
    asyncHandler(async (_req, res) => {
        const status = await allocationService.getCrisisModeStatus();
        res.json(status);
    })
);

/**
 * POST /api/v1/crisis-mode
 * Toggle crisis mode on/off
 */
router.post('/',
    authenticate,
    authorize(UserRole.ADMIN),
    validate({ body: toggleSchema }),
    asyncHandler(async (req, res) => {
        const result = await allocationService.toggleCrisisMode(
            req.body.enabled,
            req.body.reason,
            req.user!.userId
        );
        res.json(result);
    })
);

/**
 * POST /api/v1/crisis-mode/override
 * Apply allocation override (admin only)
 */
router.post('/override',
    authenticate,
    authorize(UserRole.ADMIN),
    validate({ body: overrideSchema }),
    asyncHandler(async (req, res) => {
        const result = await allocationService.applyOverride({
            adminId: req.user!.userId,
            ...req.body,
        });
        res.json(result);
    })
);

/**
 * GET /api/v1/crisis-mode/clusters
 * Get farm clusters with availability status
 */
router.get('/clusters',
    authenticate,
    asyncHandler(async (_req, res) => {
        const clusters = await prisma.farmCluster.findMany({
            include: {
                farmers: {
                    select: {
                        id: true,
                        name: true,
                        trustScore: true,
                        produce: {
                            select: {
                                id: true,
                                name: true,
                                category: true,
                                availableQuantity: true,
                                unit: true,
                            },
                        },
                    },
                },
            },
        });

        const crisisStatus = await allocationService.getCrisisModeStatus();

        res.json({
            clusters,
            crisisMode: crisisStatus.enabled || false,
        });
    })
);

export default router;
