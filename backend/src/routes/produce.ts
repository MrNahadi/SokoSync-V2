import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { asyncHandler, ApiError } from '../middleware/errorHandler';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

// ============================
// Validation Schemas
// ============================

const produceQuerySchema = z.object({
    category: z.string().optional(),
    zone: z.string().optional(),
    minTrustScore: z.coerce.number().optional(),
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(20),
    sort: z.enum(['price', 'trust_score', 'quantity', 'created_at']).optional().default('created_at'),
    order: z.enum(['asc', 'desc']).optional().default('desc'),
});

// ============================
// Routes
// ============================

/**
 * GET /api/v1/produce
 * List produce with filtering, pagination, and sorting
 */
router.get('/',
    authenticate,
    validate({ query: produceQuerySchema }),
    asyncHandler(async (req, res) => {
        const { category, minTrustScore, page, limit, sort, order } = req.query as any;
        const skip = ((page || 1) - 1) * (limit || 20);

        const where: any = {};
        if (category) where.category = category;
        if (minTrustScore) {
            where.farmer = { trustScore: { gte: minTrustScore } };
        }

        // Sort mapping
        const orderByMap: Record<string, any> = {
            price: { pricePerUnit: order },
            trust_score: { farmer: { trustScore: order } },
            quantity: { availableQuantity: order },
            created_at: { createdAt: order },
        };

        const [items, totalCount] = await Promise.all([
            prisma.produce.findMany({
                where,
                include: {
                    farmer: {
                        select: {
                            id: true,
                            name: true,
                            trustScore: true,
                            farmClusterId: true,
                            latitude: true,
                            longitude: true,
                        },
                    },
                },
                skip,
                take: limit || 20,
                orderBy: orderByMap[sort || 'created_at'] || { createdAt: 'desc' },
            }),
            prisma.produce.count({ where }),
        ]);

        res.json({
            items,
            totalCount,
            page: page || 1,
            limit: limit || 20,
            totalPages: Math.ceil(totalCount / (limit || 20)),
        });
    })
);

/**
 * GET /api/v1/produce/:id
 * Get produce by ID
 */
router.get('/:id',
    authenticate,
    asyncHandler(async (req, res) => {
        const produce = await prisma.produce.findUnique({
            where: { id: req.params.id },
            include: {
                farmer: {
                    select: {
                        id: true,
                        name: true,
                        trustScore: true,
                        farmClusterId: true,
                        latitude: true,
                        longitude: true,
                        fulfillmentRate: true,
                    },
                },
            },
        });

        if (!produce) throw ApiError.notFound('Produce');
        res.json(produce);
    })
);

export default router;
