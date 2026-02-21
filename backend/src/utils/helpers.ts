import { v4 as uuidv4 } from 'uuid';

/**
 * Generate a unique request ID for tracing
 */
export function generateRequestId(): string {
    return `req-${uuidv4().slice(0, 8)}`;
}

/**
 * Clamp a value between min and max
 */
export function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

/**
 * Calculate the average of an array of numbers
 */
export function average(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/**
 * Sum an array of numbers
 */
export function sum(values: number[]): number {
    return values.reduce((total, v) => total + v, 0);
}

/**
 * Sleep for a specified number of milliseconds
 */
export function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Calculate exponential backoff delay
 */
export function calculateBackoff(attempt: number, baseDelay = 1000, maxDelay = 30000): number {
    return Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
}

/**
 * Normalize response time to a 0-1 scale
 * Faster response = higher score
 * Under 1 min = 1.0, over 30 min = 0.0
 */
export function normalizeResponseTime(avgSeconds: number): number {
    const minTime = 60;    // 1 minute
    const maxTime = 1800;  // 30 minutes
    if (avgSeconds <= minTime) return 1.0;
    if (avgSeconds >= maxTime) return 0.0;
    return 1 - (avgSeconds - minTime) / (maxTime - minTime);
}
