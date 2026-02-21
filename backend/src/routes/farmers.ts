import { Router } from 'express';
import prisma from '../lib/prisma';
import { asyncHandler, ApiError } from '../middleware/errorHandler';
import { authenticate, authorize } from '../middleware/auth';
import { trustScoreService } from '../services/trustScoreService';
import { UserRole } from '../types';

const router = Router();

/**
 * GET /api/v1/farmers
 * List all farmers with their produce
 */
router.get('/',
    authenticate,
    asyncHandler(async (req, res) => {
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const [farmers, total] = await Promise.all([
            prisma.farmer.findMany({
                include: {
                    produce: true,
                    farmCluster: true,
                },
                skip,
                take: limit,
                orderBy: { trustScore: 'desc' },
            }),
            prisma.farmer.count(),
        ]);

        res.json({
            items: farmers,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        });
    })
);

/**
 * GET /api/v1/farmers/:id
 * Get farmer details
 */
router.get('/:id',
    authenticate,
    asyncHandler(async (req, res) => {
        const farmer = await prisma.farmer.findUnique({
            where: { id: req.params.id },
            include: {
                produce: true,
                farmCluster: true,
                orders: { take: 10, orderBy: { createdAt: 'desc' } },
            },
        });

        if (!farmer) throw ApiError.notFound('Farmer');
        res.json(farmer);
    })
);

/**
 * GET /api/v1/farmers/:id/trust-score
 * Get farmer trust score with history
 */
router.get('/:id/trust-score',
    authenticate,
    asyncHandler(async (req, res) => {
        const farmer = await prisma.farmer.findUnique({ where: { id: req.params.id } });
        if (!farmer) throw ApiError.notFound('Farmer');

        const history = await trustScoreService.getEventHistory(req.params.id, 'farmer');

        res.json({
            farmerId: farmer.id,
            name: farmer.name,
            trustScore: farmer.trustScore,
            fulfillmentRate: farmer.fulfillmentRate,
            responseTimeAvg: farmer.responseTimeAvg,
            eventHistory: history.slice(0, 20),
        });
    })
);

export default router;
