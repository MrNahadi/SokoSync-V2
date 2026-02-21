import { Router } from 'express';
import prisma from '../lib/prisma';
import { asyncHandler, ApiError } from '../middleware/errorHandler';
import { authenticate } from '../middleware/auth';

const router = Router();

/**
 * GET /api/v1/drivers
 * List all drivers
 */
router.get('/',
    authenticate,
    asyncHandler(async (req, res) => {
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 20;
        const skip = (page - 1) * limit;

        const [drivers, total] = await Promise.all([
            prisma.driver.findMany({
                skip,
                take: limit,
                orderBy: { trustScore: 'desc' },
            }),
            prisma.driver.count(),
        ]);

        res.json({
            items: drivers,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        });
    })
);

/**
 * GET /api/v1/drivers/:id
 * Get driver details
 */
router.get('/:id',
    authenticate,
    asyncHandler(async (req, res) => {
        const driver = await prisma.driver.findUnique({
            where: { id: req.params.id },
            include: {
                orders: { take: 10, orderBy: { createdAt: 'desc' } },
            },
        });

        if (!driver) throw ApiError.notFound('Driver');
        res.json(driver);
    })
);

export default router;
