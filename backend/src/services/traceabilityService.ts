import prisma from '../lib/prisma';
import { Prisma } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';

/**
 * Traceability Service
 *
 * Manages QR code generation, chain of custody recording,
 * and traceability history retrieval for food safety compliance.
 */
class TraceabilityService {
    /**
     * Generate a unique QR code for a produce package.
     * The QR string encodes farm origin, harvest date, and farmer identity.
     */
    async generateQRCode(produceId: string): Promise<{ qrCode: string; data: Record<string, unknown> }> {
        const produce = await prisma.produce.findUnique({
            where: { id: produceId },
            include: {
                farmer: {
                    select: { id: true, name: true, farmClusterId: true, latitude: true, longitude: true },
                },
            },
        });

        if (!produce) {
            throw new Error(`Produce ${produceId} not found`);
        }

        // Generate a unique QR code string
        const qrCode = `SS-${uuidv4().slice(0, 8).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;

        // Update the produce with the new QR code
        await prisma.produce.update({
            where: { id: produceId },
            data: { qrCode },
        });

        const data = {
            qrCode,
            produceId: produce.id,
            produceName: produce.name,
            category: produce.category,
            farmerId: produce.farmer.id,
            farmerName: produce.farmer.name,
            farmClusterId: produce.farmer.farmClusterId,
            farmLocation: { lat: produce.farmer.latitude, lng: produce.farmer.longitude },
            harvestDate: produce.harvestDate?.toISOString() || null,
            generatedAt: new Date().toISOString(),
        };

        logger.info('QR code generated for produce', { produceId, qrCode });

        return { qrCode, data };
    }

    /**
     * Record a traceability event in the chain of custody.
     */
    async recordEvent(params: {
        orderId: string;
        event: string;
        latitude: number;
        longitude: number;
        actorId: string;
        actorType: string;
        metadata?: Record<string, unknown>;
    }): Promise<string> {
        // Validate the order exists
        const order = await prisma.order.findUnique({ where: { id: params.orderId } });
        if (!order) {
            throw new Error(`Order ${params.orderId} not found`);
        }

        const record = await prisma.traceabilityRecord.create({
            data: {
                orderId: params.orderId,
                timestamp: new Date(),
                event: params.event,
                latitude: params.latitude,
                longitude: params.longitude,
                actorId: params.actorId,
                actorType: params.actorType,
                metadata: (params.metadata || null) as Prisma.InputJsonValue,
            },
        });

        logger.info('Traceability event recorded', {
            recordId: record.id,
            orderId: params.orderId,
            event: params.event,
        });

        return record.id;
    }

    /**
     * Get the full traceability history for an order — chain of custody timeline.
     */
    async getTraceabilityHistory(orderId: string) {
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: {
                items: { include: { produce: { select: { id: true, name: true, qrCode: true, category: true } } } },
                farmer: { select: { id: true, name: true } },
                driver: { select: { id: true, name: true } },
                hotel: { select: { id: true, name: true } },
            },
        });

        if (!order) {
            throw new Error(`Order ${orderId} not found`);
        }

        const records = await prisma.traceabilityRecord.findMany({
            where: { orderId },
            orderBy: { timestamp: 'asc' },
        });

        return {
            orderId,
            orderStatus: order.status,
            participants: {
                farmer: order.farmer,
                driver: order.driver,
                hotel: order.hotel,
            },
            produce: order.items.map((item) => ({
                name: item.produce.name,
                qrCode: item.produce.qrCode,
                category: item.produce.category,
                quantity: item.quantity,
            })),
            timeline: records.map((r) => ({
                id: r.id,
                event: r.event,
                timestamp: r.timestamp,
                location: { latitude: r.latitude, longitude: r.longitude },
                actorId: r.actorId,
                actorType: r.actorType,
                metadata: r.metadata,
            })),
            recordCount: records.length,
        };
    }
}

export const traceabilityService = new TraceabilityService();
