import { logger } from '../utils/logger';

/**
 * Metrics Service
 *
 * Lightweight in-memory metrics collection for monitoring.
 * Tracks counters, gauges, and histograms without external dependencies.
 * Exposes a /metrics endpoint for Prometheus-style scraping.
 */

interface MetricEntry {
    name: string;
    type: 'counter' | 'gauge' | 'histogram';
    value: number;
    labels: Record<string, string>;
    updatedAt: number;
}

interface HistogramBucket {
    values: number[];
    sum: number;
    count: number;
}

class MetricsService {
    private counters: Map<string, MetricEntry> = new Map();
    private gauges: Map<string, MetricEntry> = new Map();
    private histograms: Map<string, HistogramBucket> = new Map();

    /**
     * Increment a counter
     */
    incrementCounter(name: string, labels: Record<string, string> = {}, value = 1): void {
        const key = this.makeKey(name, labels);
        const existing = this.counters.get(key);
        if (existing) {
            existing.value += value;
            existing.updatedAt = Date.now();
        } else {
            this.counters.set(key, { name, type: 'counter', value, labels, updatedAt: Date.now() });
        }
    }

    /**
     * Set a gauge value
     */
    setGauge(name: string, value: number, labels: Record<string, string> = {}): void {
        const key = this.makeKey(name, labels);
        this.gauges.set(key, { name, type: 'gauge', value, labels, updatedAt: Date.now() });
    }

    /**
     * Record a value in a histogram
     */
    recordHistogram(name: string, value: number, labels: Record<string, string> = {}): void {
        const key = this.makeKey(name, labels);
        const bucket = this.histograms.get(key) || { values: [], sum: 0, count: 0 };
        bucket.values.push(value);
        bucket.sum += value;
        bucket.count += 1;

        // Keep only last 1000 values for memory efficiency
        if (bucket.values.length > 1000) {
            bucket.values = bucket.values.slice(-1000);
        }
        this.histograms.set(key, bucket);
    }

    /**
     * Get percentile from histogram
     */
    getPercentile(name: string, percentile: number, labels: Record<string, string> = {}): number {
        const key = this.makeKey(name, labels);
        const bucket = this.histograms.get(key);
        if (!bucket || bucket.values.length === 0) return 0;

        const sorted = [...bucket.values].sort((a, b) => a - b);
        const index = Math.ceil((percentile / 100) * sorted.length) - 1;
        return sorted[Math.max(0, index)];
    }

    /**
     * Get all metrics in a structured format for the /metrics endpoint
     */
    getAllMetrics(): Record<string, unknown> {
        const result: Record<string, unknown> = {
            counters: Object.fromEntries(
                Array.from(this.counters.entries()).map(([k, v]) => [k, { value: v.value, labels: v.labels }])
            ),
            gauges: Object.fromEntries(
                Array.from(this.gauges.entries()).map(([k, v]) => [k, { value: v.value, labels: v.labels }])
            ),
            histograms: Object.fromEntries(
                Array.from(this.histograms.entries()).map(([k, bucket]) => [
                    k,
                    {
                        count: bucket.count,
                        sum: bucket.sum,
                        avg: bucket.count > 0 ? bucket.sum / bucket.count : 0,
                        p50: this.getPercentileFromBucket(bucket, 50),
                        p95: this.getPercentileFromBucket(bucket, 95),
                        p99: this.getPercentileFromBucket(bucket, 99),
                    },
                ])
            ),
            timestamp: new Date().toISOString(),
        };
        return result;
    }

    // ── Convenience methods for SokoSync domain metrics ──

    recordOrderFulfilled(): void {
        this.incrementCounter('orders_fulfilled_total');
    }

    recordOrderCreated(): void {
        this.incrementCounter('orders_created_total');
    }

    recordPaymentSuccess(): void {
        this.incrementCounter('payments_success_total');
    }

    recordPaymentFailure(): void {
        this.incrementCounter('payments_failed_total');
    }

    recordSyncSuccess(): void {
        this.incrementCounter('sync_success_total');
    }

    recordSyncFailure(): void {
        this.incrementCounter('sync_failed_total');
    }

    recordApiLatency(method: string, path: string, durationMs: number): void {
        this.recordHistogram('api_latency_ms', durationMs, { method, path });
    }

    recordDeliveryTime(minutes: number): void {
        this.recordHistogram('delivery_time_minutes', minutes);
    }

    // ── Helpers ──

    private makeKey(name: string, labels: Record<string, string>): string {
        const labelStr = Object.entries(labels)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, v]) => `${k}=${v}`)
            .join(',');
        return labelStr ? `${name}{${labelStr}}` : name;
    }

    private getPercentileFromBucket(bucket: HistogramBucket, percentile: number): number {
        if (bucket.values.length === 0) return 0;
        const sorted = [...bucket.values].sort((a, b) => a - b);
        const index = Math.ceil((percentile / 100) * sorted.length) - 1;
        return sorted[Math.max(0, index)];
    }
}

export const metricsService = new MetricsService();
