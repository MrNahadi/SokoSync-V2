import { metricsService } from './metricsService';
import { logger } from '../utils/logger';

/**
 * Alert Service
 *
 * Evaluates alert rules against collected metrics and logs
 * triggered alerts. Designed to run periodically.
 */

interface AlertRule {
    name: string;
    description: string;
    evaluate: () => boolean;
    severity: 'warning' | 'critical';
}

class AlertService {
    private rules: AlertRule[] = [];
    private triggeredAlerts: Map<string, { triggeredAt: Date; silenceUntil?: Date }> = new Map();
    private readonly SILENCE_DURATION_MS = 5 * 60 * 1000; // 5 minutes between repeated alerts

    constructor() {
        this.registerDefaultRules();
    }

    /**
     * Register the default alert rules for SokoSync
     */
    private registerDefaultRules(): void {
        // Payment failure rate > 5%
        this.rules.push({
            name: 'high_payment_failure_rate',
            description: 'Payment failure rate exceeds 5%',
            severity: 'critical',
            evaluate: () => {
                const metrics = metricsService.getAllMetrics();
                const counters = metrics.counters as Record<string, { value: number }>;
                const success = counters['payments_success_total']?.value || 0;
                const failed = counters['payments_failed_total']?.value || 0;
                const total = success + failed;
                if (total < 10) return false; // Need minimum sample
                return (failed / total) > 0.05;
            },
        });

        // Sync failure rate > 1%
        this.rules.push({
            name: 'high_sync_failure_rate',
            description: 'Sync failure rate exceeds 1%',
            severity: 'warning',
            evaluate: () => {
                const metrics = metricsService.getAllMetrics();
                const counters = metrics.counters as Record<string, { value: number }>;
                const success = counters['sync_success_total']?.value || 0;
                const failed = counters['sync_failed_total']?.value || 0;
                const total = success + failed;
                if (total < 10) return false;
                return (failed / total) > 0.01;
            },
        });

        // API p95 latency > 3 seconds
        this.rules.push({
            name: 'high_api_latency',
            description: 'API p95 latency exceeds 3 seconds',
            severity: 'warning',
            evaluate: () => {
                const p95 = metricsService.getPercentile('api_latency_ms', 95);
                return p95 > 3000;
            },
        });
    }

    /**
     * Evaluate all alert rules and log triggered alerts
     */
    checkAlerts(): { triggered: string[] } {
        const triggered: string[] = [];

        for (const rule of this.rules) {
            try {
                const isTriggered = rule.evaluate();

                if (isTriggered) {
                    const existing = this.triggeredAlerts.get(rule.name);

                    // Check silence period
                    if (existing?.silenceUntil && existing.silenceUntil > new Date()) {
                        continue;
                    }

                    logger.error(`ALERT [${rule.severity}]: ${rule.name} — ${rule.description}`);
                    triggered.push(rule.name);

                    // Set silence period
                    this.triggeredAlerts.set(rule.name, {
                        triggeredAt: new Date(),
                        silenceUntil: new Date(Date.now() + this.SILENCE_DURATION_MS),
                    });
                } else {
                    // Clear alert if rule no longer triggers
                    this.triggeredAlerts.delete(rule.name);
                }
            } catch (error) {
                logger.warn(`Alert rule evaluation failed: ${rule.name}`, {
                    error: error instanceof Error ? error.message : String(error),
                });
            }
        }

        return { triggered };
    }

    /**
     * Get currently active alerts
     */
    getActiveAlerts(): { name: string; triggeredAt: Date }[] {
        return Array.from(this.triggeredAlerts.entries()).map(([name, data]) => ({
            name,
            triggeredAt: data.triggeredAt,
        }));
    }
}

export const alertService = new AlertService();
