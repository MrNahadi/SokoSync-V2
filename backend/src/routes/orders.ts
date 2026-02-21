import { Router } from 'express';
import { z } from 'zod';
import { orderService } from '../services/orderService';
import { asyncHandler } from '../middleware/errorHandler';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { UserRole, OrderStatus } from '../types';

const router = Router();

// ============================
// Validation Schemas
// ============================

const createOrderSchema = z.object({
    hotelId: z.string().uuid(),
    items: z.array(z.object({
        produceId: z.string().uuid(),
        quantity: z.number().positive(),
    })).min(1),
    deliveryDate: z.string().datetime(),
    deliveryLat: z.number().min(-90).max(90),
    deliveryLng: z.number().min(-180).max(180),
});

const assignFarmerSchema = z.object({
    farmerId: z.string().uuid(),
});

const farmerResponseSchema = z.object({
    accepted: z.boolean(),
});

const assignDriverSchema = z.object({
    driverId: z.string().uuid(),
});

const deliveryStatusSchema = z.object({
    status: z.enum(['picked_up', 'in_transit', 'delivered']),
    driverId: z.string().uuid(),
    latitude: z.number(),
    longitude: z.number(),
    recipientSignature: z.string().optional(),
});

// ============================
// Routes
// ============================

/**
 * POST /api/v1/orders
 * Create a new order
 */
router.post('/',
    authenticate,
    authorize(UserRole.HOTEL_STAFF, UserRole.ADMIN),
    validate({ body: createOrderSchema }),
    asyncHandler(async (req, res) => {
        const order = await orderService.createOrder({
            ...req.body,
            deliveryDate: new Date(req.body.deliveryDate),
        });
        res.status(201).json(order);
    })
);

/**
 * GET /api/v1/orders
 * List orders with filters
 */
router.get('/',
    authenticate,
    asyncHandler(async (req, res) => {
        const filters: any = {
            page: Number(req.query.page) || 1,
            limit: Number(req.query.limit) || 20,
        };

        // Scope queries based on role
        if (req.user!.role === UserRole.HOTEL_STAFF) {
            filters.hotelId = req.user!.entityId;
        } else if (req.user!.role === UserRole.FARMER) {
            filters.farmerId = req.user!.entityId;
        } else if (req.user!.role === UserRole.DRIVER) {
            filters.driverId = req.user!.entityId;
        }

        if (req.query.status) filters.status = req.query.status;

        const result = await orderService.getOrders(filters);
        res.json(result);
    })
);

/**
 * GET /api/v1/orders/:id
 * Get order details
 */
router.get('/:id',
    authenticate,
    asyncHandler(async (req, res) => {
        const order = await orderService.getOrderById(req.params.id);
        res.json(order);
    })
);

/**
 * POST /api/v1/orders/:id/assign-farmer
 * Assign a farmer to an order
 */
router.post('/:id/assign-farmer',
    authenticate,
    authorize(UserRole.ADMIN),
    validate({ body: assignFarmerSchema }),
    asyncHandler(async (req, res) => {
        const order = await orderService.assignToFarmer(req.params.id, req.body.farmerId);
        res.json(order);
    })
);

/**
 * POST /api/v1/orders/:id/farmer-response
 * Process farmer accept/reject
 */
router.post('/:id/farmer-response',
    authenticate,
    authorize(UserRole.FARMER, UserRole.ADMIN),
    validate({ body: farmerResponseSchema }),
    asyncHandler(async (req, res) => {
        const order = await orderService.processFarmerResponse(req.params.id, req.body.accepted);
        res.json(order);
    })
);

/**
 * POST /api/v1/orders/:id/assign-driver
 * Assign a driver to an order
 */
router.post('/:id/assign-driver',
    authenticate,
    authorize(UserRole.ADMIN),
    validate({ body: assignDriverSchema }),
    asyncHandler(async (req, res) => {
        const order = await orderService.assignDriver(req.params.id, req.body.driverId);
        res.json(order);
    })
);

/**
 * POST /api/v1/orders/:id/delivery-status
 * Update delivery status from driver
 */
router.post('/:id/delivery-status',
    authenticate,
    authorize(UserRole.DRIVER, UserRole.ADMIN),
    validate({ body: deliveryStatusSchema }),
    asyncHandler(async (req, res) => {
        const order = await orderService.updateDeliveryStatus(
            req.params.id,
            req.body.status as OrderStatus,
            {
                driverId: req.body.driverId,
                latitude: req.body.latitude,
                longitude: req.body.longitude,
                recipientSignature: req.body.recipientSignature,
            }
        );
        res.json(order);
    })
);

export default router;
