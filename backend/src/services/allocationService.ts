import prisma from '../lib/prisma';
import { ApiError } from '../middleware';
import { sum } from '../utils/helpers';

interface SupplyItem {
    produceId: string;
    farmerId: string;
    quantity: number;
}

interface DemandItem {
    hotelId: string;
    produceId: string;
    quantity: number;
}

interface AllocationResult {
    hotelId: string;
    allocated: number;
    shortfall: number;
}

export class AllocationService {
    /**
     * Calculate proportional allocation across hotels during crisis mode
     * No single hotel should monopolize supply
     */
    calculateProportionalAllocation(
        supply: SupplyItem[],
        demands: DemandItem[]
    ): AllocationResult[] {
        const totalSupply = sum(supply.map(s => s.quantity));
        const totalDemand = sum(demands.map(d => d.quantity));

        if (totalDemand === 0) {
            return demands.map(d => ({
                hotelId: d.hotelId,
                allocated: 0,
                shortfall: 0,
            }));
        }

        if (totalSupply >= totalDemand) {
            // Sufficient supply — fulfill all demands
            return demands.map(d => ({
                hotelId: d.hotelId,
                allocated: d.quantity,
                shortfall: 0,
            }));
        }

        // Insufficient supply — proportional allocation
        const allocationRatio = totalSupply / totalDemand;

        return demands.map(d => {
            const allocated = Math.floor(d.quantity * allocationRatio);
            return {
                hotelId: d.hotelId,
                allocated,
                shortfall: d.quantity - allocated,
            };
        });
    }

    /**
     * Select the optimal farmer for an order based on trust score,
     * proximity, and availability
     */
    async selectFarmer(
        produceCategory: string,
        requiredQuantity: number,
        deliveryLat: number,
        deliveryLng: number
    ) {
        // Find farmers with the requested produce category and sufficient quantity
        const availableProduce = await prisma.produce.findMany({
            where: {
                category: produceCategory,
                availableQuantity: { gte: requiredQuantity },
            },
            include: { farmer: true },
        });

        if (availableProduce.length === 0) {
            return null;
        }

        // Score each farmer: 60% trust score + 40% proximity (inverted distance)
        const scoredFarmers = availableProduce.map(p => {
            const farmer = p.farmer;
            const distance = this.haversineDistance(
                deliveryLat, deliveryLng,
                farmer.latitude, farmer.longitude
            );

            // Normalize distance: closer = higher score (max 100km range)
            const proximityScore = Math.max(0, 100 - (distance / 1000)); // 0-100
            const combinedScore = (farmer.trustScore * 0.6) + (proximityScore * 0.4);

            return { farmer, produce: p, combinedScore, distance };
        });

        // Sort by combined score (highest first)
        scoredFarmers.sort((a, b) => b.combinedScore - a.combinedScore);

        return scoredFarmers[0];
    }

    /**
     * Toggle crisis mode on/off
     */
    async toggleCrisisMode(enabled: boolean, reason: string, adminId?: string) {
        await prisma.systemConfig.upsert({
            where: { key: 'crisis_mode' },
            update: {
                value: { enabled, reason, activatedAt: new Date().toISOString() },
                updatedBy: adminId,
            },
            create: {
                key: 'crisis_mode',
                value: { enabled, reason, activatedAt: new Date().toISOString() },
                updatedBy: adminId,
            },
        });

        // If enabling, update all farm cluster statuses
        if (enabled) {
            // Count available supply per cluster
            const clusters = await prisma.farmCluster.findMany({
                include: { farmers: { include: { produce: true } } },
            });

            for (const cluster of clusters) {
                const totalSupply = cluster.farmers.reduce((sum, farmer) => {
                    return sum + farmer.produce.reduce((s, p) => s + p.availableQuantity, 0);
                }, 0);

                // Set status based on supply levels
                let status = 'normal';
                if (totalSupply < 100) status = 'critical';
                else if (totalSupply < 500) status = 'warning';

                await prisma.farmCluster.update({
                    where: { id: cluster.id },
                    data: { crisisStatus: status, lastUpdated: new Date() },
                });
            }
        }

        return { enabled, reason };
    }

    /**
     * Get crisis mode status
     */
    async getCrisisModeStatus() {
        const config = await prisma.systemConfig.findUnique({ where: { key: 'crisis_mode' } });
        if (!config) return { enabled: false };
        return config.value as { enabled: boolean; reason?: string; activatedAt?: string };
    }

    /**
     * Apply a manual allocation override (admin only)
     */
    async applyOverride(override: {
        adminId: string;
        hotelId: string;
        produceId: string;
        newAllocation: number;
        reason: string;
        crisisModeConfirmed?: boolean;
    }) {
        // Check if crisis mode is active
        const crisisStatus = await this.getCrisisModeStatus();
        if (crisisStatus.enabled && !override.crisisModeConfirmed) {
            throw ApiError.badRequest(
                'Crisis mode is active. Confirm override with crisisModeConfirmed=true',
                { crisisMode: true }
            );
        }

        // Validate hotel exists
        const hotel = await prisma.hotel.findUnique({ where: { id: override.hotelId } });
        if (!hotel) throw ApiError.notFound('Hotel');

        // Log the override as an audit event
        await prisma.auditLog.create({
            data: {
                userId: override.adminId,
                action: 'allocation_override',
                resourceType: 'allocation',
                resourceId: override.hotelId,
                details: {
                    produceId: override.produceId,
                    newAllocation: override.newAllocation,
                    reason: override.reason,
                    crisisModeActive: crisisStatus.enabled,
                },
            },
        });

        return {
            hotelId: override.hotelId,
            produceId: override.produceId,
            allocated: override.newAllocation,
            overrideApplied: true,
        };
    }

    /**
     * Calculate the haversine distance between two points (in meters)
     */
    private haversineDistance(
        lat1: number, lng1: number,
        lat2: number, lng2: number
    ): number {
        const R = 6371000; // Earth's radius in meters
        const toRad = (deg: number) => deg * Math.PI / 180;

        const dLat = toRad(lat2 - lat1);
        const dLng = toRad(lng2 - lng1);
        const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return R * c;
    }
}

export const allocationService = new AllocationService();
