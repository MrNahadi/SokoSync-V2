import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

/**
 * Analytics Service
 *
 * Provides aggregated analytics calculations including order history,
 * wealth retention metrics, fulfillment rates, carbon footprint,
 * and CSV/PDF export capabilities.
 */
class AnalyticsService {
    /**
     * Get aggregated order analytics for a hotel
     */
    async getOrderAnalytics(hotelId: string, period: 'week' | 'month') {
        const startDate = this.getPeriodStart(period);

        const orders = await prisma.order.findMany({
            where: {
                hotelId,
                createdAt: { gte: startDate },
            },
            include: {
                items: { include: { produce: { select: { name: true, category: true } } } },
                payments: true,
            },
            orderBy: { createdAt: 'desc' },
        });

        const totalSpend = orders.reduce((sum, o) => sum + o.totalAmount, 0);
        const orderCount = orders.length;
        const avgOrderValue = orderCount > 0 ? totalSpend / orderCount : 0;

        // Category breakdown
        const categoryBreakdown: Record<string, { count: number; spend: number }> = {};
        for (const order of orders) {
            for (const item of order.items) {
                const cat = item.produce.category;
                if (!categoryBreakdown[cat]) categoryBreakdown[cat] = { count: 0, spend: 0 };
                categoryBreakdown[cat].count += 1;
                categoryBreakdown[cat].spend += item.subtotal;
            }
        }

        return {
            period,
            startDate,
            endDate: new Date(),
            totalSpend,
            orderCount,
            avgOrderValue,
            categoryBreakdown,
            orders: orders.map((o) => ({
                id: o.id,
                status: o.status,
                totalAmount: o.totalAmount,
                createdAt: o.createdAt,
                itemCount: o.items.length,
            })),
        };
    }

    /**
     * Calculate wealth retention metric — percentage of transaction value
     * retained within local farming communities
     */
    async getWealthRetention(hotelId: string, period: 'week' | 'month') {
        const startDate = this.getPeriodStart(period);

        const payments = await prisma.paymentTransaction.findMany({
            where: {
                order: { hotelId },
                status: 'success',
                createdAt: { gte: startDate },
            },
            include: { order: { select: { totalAmount: true } } },
        });

        const totalPaidToFarmers = payments.reduce((sum, p) => sum + p.amount, 0);
        const totalOrderValue = payments.reduce((sum, p) => sum + p.order.totalAmount, 0);
        const retentionRate = totalOrderValue > 0 ? (totalPaidToFarmers / totalOrderValue) * 100 : 0;

        return {
            period,
            totalOrderValue,
            totalPaidToFarmers,
            retentionRate: Math.round(retentionRate * 100) / 100,
            transactionCount: payments.length,
        };
    }

    /**
     * Get fulfillment metrics — delivery times, rates, trust score distributions
     */
    async getFulfillmentMetrics(hotelId: string, period: 'week' | 'month') {
        const startDate = this.getPeriodStart(period);

        const orders = await prisma.order.findMany({
            where: {
                hotelId,
                createdAt: { gte: startDate },
            },
            include: {
                farmer: { select: { trustScore: true } },
                traceabilityRecords: { orderBy: { timestamp: 'asc' } },
            },
        });

        const delivered = orders.filter((o) => ['delivered', 'paid'].includes(o.status));
        const fulfillmentRate = orders.length > 0 ? (delivered.length / orders.length) * 100 : 0;

        // Calculate average delivery time from accepted to delivered
        const deliveryTimes: number[] = [];
        for (const order of delivered) {
            const accepted = order.traceabilityRecords.find((r) => r.event === 'picked_up');
            const completed = order.traceabilityRecords.find((r) => r.event === 'delivered');
            if (accepted && completed) {
                const diffMs = completed.timestamp.getTime() - accepted.timestamp.getTime();
                deliveryTimes.push(diffMs / (1000 * 60)); // minutes
            }
        }

        const avgDeliveryTime = deliveryTimes.length > 0
            ? deliveryTimes.reduce((s, v) => s + v, 0) / deliveryTimes.length
            : 0;

        // Trust score distribution of supplying farmers
        const trustScores = orders
            .filter((o) => o.farmer)
            .map((o) => o.farmer!.trustScore);

        return {
            period,
            totalOrders: orders.length,
            deliveredOrders: delivered.length,
            fulfillmentRate: Math.round(fulfillmentRate * 100) / 100,
            avgDeliveryTimeMinutes: Math.round(avgDeliveryTime * 10) / 10,
            trustScoreDistribution: {
                avg: trustScores.length > 0 ? trustScores.reduce((s, v) => s + v, 0) / trustScores.length : 0,
                min: trustScores.length > 0 ? Math.min(...trustScores) : 0,
                max: trustScores.length > 0 ? Math.max(...trustScores) : 0,
            },
        };
    }

    /**
     * Calculate carbon footprint estimate based on delivery distances.
     * Uses haversine distance between pickup and delivery locations.
     */
    async getCarbonFootprint(hotelId: string, period: 'week' | 'month') {
        const startDate = this.getPeriodStart(period);

        const orders = await prisma.order.findMany({
            where: {
                hotelId,
                createdAt: { gte: startDate },
                pickupLat: { not: null },
                pickupLng: { not: null },
            },
        });

        let totalDistanceKm = 0;
        for (const order of orders) {
            if (order.pickupLat != null && order.pickupLng != null) {
                totalDistanceKm += this.haversineDistance(
                    order.pickupLat, order.pickupLng,
                    order.deliveryLat, order.deliveryLng
                );
            }
        }

        // Motorcycle emission factor: ~0.114 kg CO2 per km
        const emissionFactor = 0.114;
        const totalEmissionsKg = totalDistanceKm * emissionFactor;

        // Comparison: average food transport from industrial supply chain ~0.5 kg CO2/km
        const industrialEmissions = totalDistanceKm * 0.5;
        const savings = industrialEmissions - totalEmissionsKg;

        return {
            period,
            totalDeliveries: orders.length,
            totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
            totalEmissionsKg: Math.round(totalEmissionsKg * 10) / 10,
            industrialEquivalentKg: Math.round(industrialEmissions * 10) / 10,
            savingsKg: Math.round(savings * 10) / 10,
            savingsPercent: industrialEmissions > 0
                ? Math.round((savings / industrialEmissions) * 10000) / 100
                : 0,
        };
    }

    /**
     * Export analytics as CSV string
     */
    async exportCSV(hotelId: string, period: 'week' | 'month'): Promise<string> {
        const analytics = await this.getOrderAnalytics(hotelId, period);
        const wealth = await this.getWealthRetention(hotelId, period);

        const header = 'Order ID,Status,Amount,Date,Items\n';
        const rows = analytics.orders
            .map((o) => `${o.id},${o.status},${o.totalAmount},${o.createdAt.toISOString()},${o.itemCount}`)
            .join('\n');

        const summary = [
            '',
            '',
            'Summary',
            `Total Spend,${analytics.totalSpend}`,
            `Order Count,${analytics.orderCount}`,
            `Avg Order Value,${analytics.avgOrderValue}`,
            `Wealth Retention Rate,${wealth.retentionRate}%`,
        ].join('\n');

        return header + rows + summary;
    }

    /**
     * Export analytics as a simple text-based PDF buffer.
     * In production, this would use a PDF library like PDFKit.
     */
    async exportPDF(hotelId: string, period: 'week' | 'month'): Promise<Buffer> {
        const analytics = await this.getOrderAnalytics(hotelId, period);
        const wealth = await this.getWealthRetention(hotelId, period);
        const fulfillment = await this.getFulfillmentMetrics(hotelId, period);
        const carbon = await this.getCarbonFootprint(hotelId, period);

        // Generate a text representation (would be PDF in production)
        const content = [
            `SokoSync Analytics Report — ${period.toUpperCase()}`,
            `Generated: ${new Date().toISOString()}`,
            '',
            `== Orders ==`,
            `Total Orders: ${analytics.orderCount}`,
            `Total Spend: KES ${analytics.totalSpend.toLocaleString()}`,
            `Avg Order Value: KES ${analytics.avgOrderValue.toFixed(2)}`,
            '',
            `== Wealth Retention ==`,
            `Retention Rate: ${wealth.retentionRate}%`,
            `Paid to Farmers: KES ${wealth.totalPaidToFarmers.toLocaleString()}`,
            '',
            `== Fulfillment ==`,
            `Fulfillment Rate: ${fulfillment.fulfillmentRate}%`,
            `Avg Delivery Time: ${fulfillment.avgDeliveryTimeMinutes} mins`,
            '',
            `== Carbon Footprint ==`,
            `Total Distance: ${carbon.totalDistanceKm} km`,
            `Emissions: ${carbon.totalEmissionsKg} kg CO2`,
            `Savings vs Industrial: ${carbon.savingsPercent}%`,
        ].join('\n');

        return Buffer.from(content, 'utf-8');
    }

    // ── Helpers ──

    private getPeriodStart(period: 'week' | 'month'): Date {
        const now = new Date();
        if (period === 'week') {
            return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        }
        return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    private haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
        const R = 6371; // Earth radius in km
        const dLat = this.toRad(lat2 - lat1);
        const dLng = this.toRad(lng2 - lng1);
        const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) * Math.sin(dLng / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    private toRad(deg: number): number {
        return (deg * Math.PI) / 180;
    }
}

export const analyticsService = new AnalyticsService();
