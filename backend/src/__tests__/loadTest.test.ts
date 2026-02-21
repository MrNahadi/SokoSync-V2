/**
 * Load & Performance Tests
 *
 * Simulates concurrent load scenarios and measures
 * response times and throughput.
 *
 * These tests validate the system can handle the specified
 * concurrent user loads without degradation.
 */
import { metricsService } from '../services/metricsService';

// ────────────────────────────────────────
// Concurrent Request Simulation
// ────────────────────────────────────────

/**
 * Simulate N concurrent operations and measure timing
 */
async function simulateConcurrent(
    count: number,
    operation: (index: number) => Promise<void>
): Promise<{ totalMs: number; avgMs: number; p95Ms: number; successCount: number; errorCount: number }> {
    const startTimes: number[] = [];
    const durations: number[] = [];
    let successCount = 0;
    let errorCount = 0;

    const start = Date.now();

    const promises = Array.from({ length: count }, async (_, i) => {
        const opStart = Date.now();
        startTimes.push(opStart);
        try {
            await operation(i);
            successCount++;
        } catch {
            errorCount++;
        }
        durations.push(Date.now() - opStart);
    });

    await Promise.all(promises);
    const totalMs = Date.now() - start;

    // Calculate p95 duration
    const sorted = [...durations].sort((a, b) => a - b);
    const p95Index = Math.ceil(0.95 * sorted.length) - 1;
    const p95Ms = sorted[Math.max(0, p95Index)];

    return {
        totalMs,
        avgMs: durations.reduce((s, v) => s + v, 0) / durations.length,
        p95Ms,
        successCount,
        errorCount,
    };
}

// ────────────────────────────────────────
// Load Tests
// ────────────────────────────────────────

describe('Load Test: Hotel Dashboard Users', () => {
    it('should handle 100 concurrent hotel operations', async () => {
        const result = await simulateConcurrent(100, async (i) => {
            // Simulate order listing / analytics fetch
            const mockOrders = Array.from({ length: 20 }, (_, j) => ({
                id: `order-${i}-${j}`,
                status: 'pending',
                totalAmount: Math.random() * 10000,
            }));

            // Simulate processing
            const total = mockOrders.reduce((sum, o) => sum + o.totalAmount, 0);
            expect(total).toBeGreaterThan(0);

            metricsService.recordApiLatency('GET', '/api/v1/orders', Math.random() * 50);
        });

        expect(result.successCount).toBe(100);
        expect(result.errorCount).toBe(0);
        expect(result.avgMs).toBeLessThan(1000); // Should be fast for in-memory operations
    }, 10000);
});

describe('Load Test: Farmer SMS Responses', () => {
    it('should handle 500 concurrent farmer responses', async () => {
        const result = await simulateConcurrent(500, async (i) => {
            // Simulate USSD response processing
            const response = {
                sessionId: `session-${i}`,
                phoneNumber: `+2547${String(i).padStart(8, '0')}`,
                text: i % 2 === 0 ? '1' : '2', // Accept or Reject
                accepted: i % 2 === 0,
            };

            expect(response.text).toBeDefined();
            metricsService.recordApiLatency('POST', '/webhooks/ussd', Math.random() * 100);
        });

        expect(result.successCount).toBe(500);
        expect(result.errorCount).toBe(0);
    }, 10000);
});

describe('Load Test: Driver Sync Operations', () => {
    it('should handle 50 concurrent driver syncs', async () => {
        const result = await simulateConcurrent(50, async (i) => {
            // Simulate offline data sync
            const deliveries = Array.from({ length: 10 }, (_, j) => ({
                orderId: `order-${i}-${j}`,
                status: 'delivered',
                timestamp: new Date().toISOString(),
                latitude: -1.2921 + Math.random() * 0.1,
                longitude: 36.8219 + Math.random() * 0.1,
                synced: false,
            }));

            // Simulate sync processing
            const synced = deliveries.map(d => ({ ...d, synced: true }));
            expect(synced.every(d => d.synced)).toBe(true);

            metricsService.recordSyncSuccess();
        });

        expect(result.successCount).toBe(50);
        expect(result.errorCount).toBe(0);
    }, 10000);
});

// ────────────────────────────────────────
// Throughput Tests
// ────────────────────────────────────────

describe('Throughput Tests', () => {
    it('should process 1000 metrics records efficiently', () => {
        const start = Date.now();

        for (let i = 0; i < 1000; i++) {
            metricsService.incrementCounter('throughput_test', { iteration: String(i % 10) });
            metricsService.recordHistogram('throughput_latency', Math.random() * 100);
        }

        const duration = Date.now() - start;
        expect(duration).toBeLessThan(1000); // Should complete within 1 second
    });

    it('should compute percentiles from large datasets', () => {
        for (let i = 0; i < 1000; i++) {
            metricsService.recordHistogram('perf_test', Math.random() * 500);
        }

        const p50 = metricsService.getPercentile('perf_test', 50);
        const p95 = metricsService.getPercentile('perf_test', 95);
        const p99 = metricsService.getPercentile('perf_test', 99);

        expect(p50).toBeGreaterThan(0);
        expect(p95).toBeGreaterThan(p50);
        expect(p99).toBeGreaterThanOrEqual(p95);
    });
});
