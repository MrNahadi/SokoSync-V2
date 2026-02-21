import prisma from '../lib/prisma';
import { clamp, average, normalizeResponseTime } from '../utils/helpers';

// Trust score weights from design document
const WEIGHTS = {
    onTimeDelivery: 0.4,
    orderAcceptance: 0.2,
    qualityRating: 0.3,
    responseTime: 0.1,
};

export class TrustScoreService {
    /**
     * Calculate trust score from event history
     * Score is always bounded between 0 and 100
     */
    calculateFromHistory(events: {
        onTime?: boolean | null;
        accepted?: boolean | null;
        qualityRating?: number | null;
        responseTime?: number | null;
        eventType: string;
    }[]): number {
        if (events.length === 0) return 50; // Default score for new entities

        const deliveryEvents = events.filter(e => e.eventType === 'delivery');
        const responseEvents = events.filter(e => e.eventType === 'response');
        const qualityEvents = events.filter(e => e.qualityRating != null);
        const responseTimeEvents = events.filter(e => e.responseTime != null);

        const metrics = {
            onTimeRate: deliveryEvents.length > 0
                ? deliveryEvents.filter(e => e.onTime).length / deliveryEvents.length
                : 0.5, // neutral default
            acceptanceRate: responseEvents.length > 0
                ? responseEvents.filter(e => e.accepted).length / responseEvents.length
                : 0.5, // neutral default
            avgQuality: qualityEvents.length > 0
                ? average(qualityEvents.map(e => e.qualityRating!))
                : 50, // neutral default (0-100 scale)
            avgResponseTime: responseTimeEvents.length > 0
                ? average(responseTimeEvents.map(e => e.responseTime!))
                : 300, // neutral default (5 min)
        };

        const score =
            metrics.onTimeRate * WEIGHTS.onTimeDelivery * 100 +
            metrics.acceptanceRate * WEIGHTS.orderAcceptance * 100 +
            (metrics.avgQuality / 100) * WEIGHTS.qualityRating * 100 +
            normalizeResponseTime(metrics.avgResponseTime) * WEIGHTS.responseTime * 100;

        return clamp(Math.round(score * 100) / 100, 0, 100);
    }

    /**
     * Calculate and update trust score for a farmer
     */
    async calculateFarmerScore(farmerId: string): Promise<number> {
        const events = await prisma.trustEvent.findMany({
            where: { entityId: farmerId, entityType: 'farmer' },
            orderBy: { createdAt: 'desc' },
            take: 100, // Use last 100 events for calculation
        });

        const score = this.calculateFromHistory(events);

        await prisma.farmer.update({
            where: { id: farmerId },
            data: { trustScore: score },
        });

        return score;
    }

    /**
     * Calculate and update trust score for a driver
     */
    async calculateDriverScore(driverId: string): Promise<number> {
        const events = await prisma.trustEvent.findMany({
            where: { entityId: driverId, entityType: 'driver' },
            orderBy: { createdAt: 'desc' },
            take: 100,
        });

        const score = this.calculateFromHistory(events);

        await prisma.driver.update({
            where: { id: driverId },
            data: { trustScore: score },
        });

        return score;
    }

    /**
     * Record a trust event and recalculate score
     */
    async recordEvent(data: {
        entityId: string;
        entityType: 'farmer' | 'driver';
        eventType: string;
        onTime?: boolean;
        accepted?: boolean;
        qualityRating?: number;
        responseTime?: number;
    }): Promise<number> {
        // Create the trust event
        await prisma.trustEvent.create({
            data: {
                entityId: data.entityId,
                entityType: data.entityType,
                eventType: data.eventType,
                onTime: data.onTime,
                accepted: data.accepted,
                qualityRating: data.qualityRating,
                responseTime: data.responseTime,
            },
        });

        // Recalculate score
        if (data.entityType === 'farmer') {
            return this.calculateFarmerScore(data.entityId);
        } else {
            return this.calculateDriverScore(data.entityId);
        }
    }

    /**
     * Get trust score history for an entity
     */
    async getEventHistory(entityId: string, entityType: string) {
        return prisma.trustEvent.findMany({
            where: { entityId, entityType },
            orderBy: { createdAt: 'desc' },
        });
    }
}

export const trustScoreService = new TrustScoreService();
