import prisma from '../lib/prisma';
import { OrderStatus, PaymentStatus } from '../types';
import { ApiError } from '../middleware';

// Valid state transitions for the order state machine
const VALID_TRANSITIONS: Record<string, string[]> = {
    [OrderStatus.PENDING]: [OrderStatus.ASSIGNED, OrderStatus.CANCELLED],
    [OrderStatus.ASSIGNED]: [OrderStatus.ACCEPTED, OrderStatus.REASSIGNING, OrderStatus.CANCELLED],
    [OrderStatus.REASSIGNING]: [OrderStatus.ASSIGNED, OrderStatus.CANCELLED],
    [OrderStatus.ACCEPTED]: [OrderStatus.PICKED_UP, OrderStatus.CANCELLED],
    [OrderStatus.PICKED_UP]: [OrderStatus.IN_TRANSIT, OrderStatus.CANCELLED],
    [OrderStatus.IN_TRANSIT]: [OrderStatus.DELIVERED],
    [OrderStatus.DELIVERED]: [OrderStatus.PAID],
    [OrderStatus.PAID]: [],
    [OrderStatus.CANCELLED]: [],
};

export class OrderService {
    /**
     * Create a new order, validating inventory for each item
     */
    async createOrder(data: {
        hotelId: string;
        items: { produceId: string; quantity: number }[];
        deliveryDate: Date;
        deliveryLat: number;
        deliveryLng: number;
    }) {
        // Validate hotel exists
        const hotel = await prisma.hotel.findUnique({ where: { id: data.hotelId } });
        if (!hotel) throw ApiError.notFound('Hotel');

        // Validate and calculate items
        const orderItems: { produceId: string; quantity: number; unitPrice: number; subtotal: number }[] = [];
        let totalAmount = 0;

        for (const item of data.items) {
            const produce = await prisma.produce.findUnique({ where: { id: item.produceId } });
            if (!produce) throw ApiError.notFound(`Produce ${item.produceId}`);

            if (produce.availableQuantity < item.quantity) {
                throw ApiError.conflict(
                    `Requested quantity (${item.quantity}${produce.unit}) exceeds available inventory (${produce.availableQuantity}${produce.unit})`,
                    { requested: item.quantity, available: produce.availableQuantity, produceId: item.produceId }
                );
            }

            const subtotal = item.quantity * produce.pricePerUnit;
            orderItems.push({
                produceId: item.produceId,
                quantity: item.quantity,
                unitPrice: produce.pricePerUnit,
                subtotal,
            });
            totalAmount += subtotal;
        }

        // Check if crisis mode is active
        const crisisConfig = await prisma.systemConfig.findUnique({ where: { key: 'crisis_mode' } });
        const crisisModeActive = crisisConfig ? (crisisConfig.value as any).enabled === true : false;

        // Create order with items in a transaction
        const order = await prisma.$transaction(async (tx) => {
            // Create the order
            const newOrder = await tx.order.create({
                data: {
                    hotelId: data.hotelId,
                    status: OrderStatus.PENDING,
                    totalAmount,
                    deliveryDate: data.deliveryDate,
                    deliveryLat: data.deliveryLat,
                    deliveryLng: data.deliveryLng,
                    crisisModeActive,
                    paymentStatus: PaymentStatus.PENDING,
                    items: {
                        create: orderItems,
                    },
                },
                include: { items: true },
            });

            // Reduce available quantities
            for (const item of orderItems) {
                await tx.produce.update({
                    where: { id: item.produceId },
                    data: {
                        availableQuantity: { decrement: item.quantity },
                    },
                });
            }

            return newOrder;
        });

        return order;
    }

    /**
     * Get order by ID with related data
     */
    async getOrderById(orderId: string) {
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: {
                items: { include: { produce: true } },
                hotel: true,
                farmer: true,
                driver: true,
                traceabilityRecords: true,
                payments: true,
                invoice: true,
            },
        });

        if (!order) throw ApiError.notFound('Order');
        return order;
    }

    /**
     * Get orders with filtering and pagination
     */
    async getOrders(filters: {
        hotelId?: string;
        farmerId?: string;
        driverId?: string;
        status?: string;
        page?: number;
        limit?: number;
    }) {
        const page = filters.page || 1;
        const limit = filters.limit || 20;
        const skip = (page - 1) * limit;

        const where: any = {};
        if (filters.hotelId) where.hotelId = filters.hotelId;
        if (filters.farmerId) where.farmerId = filters.farmerId;
        if (filters.driverId) where.driverId = filters.driverId;
        if (filters.status) where.status = filters.status;

        const [orders, total] = await Promise.all([
            prisma.order.findMany({
                where,
                include: { items: true, hotel: true, farmer: true },
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
            }),
            prisma.order.count({ where }),
        ]);

        return {
            items: orders,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        };
    }

    /**
     * Transition order to a new status (state machine validation)
     */
    async transitionStatus(orderId: string, newStatus: OrderStatus, metadata?: Record<string, unknown>) {
        const order = await prisma.order.findUnique({ where: { id: orderId } });
        if (!order) throw ApiError.notFound('Order');

        const validNext = VALID_TRANSITIONS[order.status];
        if (!validNext || !validNext.includes(newStatus)) {
            throw ApiError.badRequest(
                `Invalid state transition: ${order.status} → ${newStatus}`,
                { currentStatus: order.status, validTransitions: validNext }
            );
        }

        const updateData: any = { status: newStatus };

        // Handle specific transitions
        if (newStatus === OrderStatus.DELIVERED) {
            updateData.paymentStatus = PaymentStatus.PENDING;
        } else if (newStatus === OrderStatus.PAID) {
            updateData.paymentStatus = PaymentStatus.SUCCESS;
        }

        const updatedOrder = await prisma.order.update({
            where: { id: orderId },
            data: updateData,
            include: { items: true, hotel: true, farmer: true },
        });

        return updatedOrder;
    }

    /**
     * Assign an order to a farmer
     */
    async assignToFarmer(orderId: string, farmerId: string) {
        const order = await prisma.order.findUnique({ where: { id: orderId } });
        if (!order) throw ApiError.notFound('Order');

        if (order.status !== OrderStatus.PENDING && order.status !== OrderStatus.REASSIGNING) {
            throw ApiError.badRequest(`Cannot assign farmer when order is in '${order.status}' status`);
        }

        const farmer = await prisma.farmer.findUnique({ where: { id: farmerId } });
        if (!farmer) throw ApiError.notFound('Farmer');

        const updatedOrder = await prisma.order.update({
            where: { id: orderId },
            data: {
                farmerId,
                status: OrderStatus.ASSIGNED,
                pickupLat: farmer.latitude,
                pickupLng: farmer.longitude,
            },
            include: { items: true, hotel: true, farmer: true },
        });

        return updatedOrder;
    }

    /**
     * Process farmer response (accept/reject)
     */
    async processFarmerResponse(orderId: string, accepted: boolean) {
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: { farmer: true },
        });
        if (!order) throw ApiError.notFound('Order');

        if (order.status !== OrderStatus.ASSIGNED) {
            throw ApiError.badRequest(`Cannot process response when order is in '${order.status}' status`);
        }

        if (accepted) {
            return this.transitionStatus(orderId, OrderStatus.ACCEPTED);
        } else {
            // Move to reassigning, will need logic to find next farmer
            return this.transitionStatus(orderId, OrderStatus.REASSIGNING);
        }
    }

    /**
     * Assign a driver to an order
     */
    async assignDriver(orderId: string, driverId: string) {
        const order = await prisma.order.findUnique({ where: { id: orderId } });
        if (!order) throw ApiError.notFound('Order');

        const driver = await prisma.driver.findUnique({ where: { id: driverId } });
        if (!driver) throw ApiError.notFound('Driver');

        return prisma.order.update({
            where: { id: orderId },
            data: { driverId },
            include: { items: true, hotel: true, farmer: true, driver: true },
        });
    }

    /**
     * Update delivery status from driver
     */
    async updateDeliveryStatus(
        orderId: string,
        status: OrderStatus,
        metadata: { driverId: string; latitude: number; longitude: number; recipientSignature?: string }
    ) {
        const order = await this.transitionStatus(orderId, status);

        // Create traceability record
        const eventMap: Record<string, string> = {
            [OrderStatus.PICKED_UP]: 'picked_up',
            [OrderStatus.IN_TRANSIT]: 'in_transit',
            [OrderStatus.DELIVERED]: 'delivered',
        };

        if (eventMap[status]) {
            await prisma.traceabilityRecord.create({
                data: {
                    orderId,
                    timestamp: new Date(),
                    event: eventMap[status],
                    latitude: metadata.latitude,
                    longitude: metadata.longitude,
                    actorId: metadata.driverId,
                    actorType: 'driver',
                    metadata: metadata.recipientSignature
                        ? { recipientSignature: metadata.recipientSignature }
                        : undefined,
                },
            });
        }

        return order;
    }
}

export const orderService = new OrderService();
