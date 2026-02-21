import { logger } from './logger';

/**
 * Retry Utility with Exponential Backoff
 *
 * Generic retry wrapper for external API calls with configurable
 * retry count, backoff, and circuit breaker integration.
 */

export interface RetryOptions {
    maxAttempts: number;
    baseDelayMs: number;
    maxDelayMs: number;
    retryOn?: (error: unknown) => boolean;
}

const DEFAULT_OPTIONS: RetryOptions = {
    maxAttempts: 3,
    baseDelayMs: 1000,
    maxDelayMs: 30000,
};

/**
 * Execute a function with retry logic and exponential backoff
 */
export async function withRetry<T>(
    fn: () => Promise<T>,
    options: Partial<RetryOptions> = {}
): Promise<T> {
    const opts = { ...DEFAULT_OPTIONS, ...options };
    let lastError: unknown;

    for (let attempt = 0; attempt < opts.maxAttempts; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error;

            // Check if we should retry this error
            if (opts.retryOn && !opts.retryOn(error)) {
                throw error;
            }

            if (attempt < opts.maxAttempts - 1) {
                const delay = Math.min(
                    opts.baseDelayMs * Math.pow(2, attempt) + Math.random() * 100,
                    opts.maxDelayMs
                );
                logger.warn(`Retry attempt ${attempt + 1}/${opts.maxAttempts}`, {
                    delay,
                    error: error instanceof Error ? error.message : String(error),
                });
                await sleep(delay);
            }
        }
    }

    throw lastError;
}

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

// ────────────────────────────────────────
// Circuit Breaker
// ────────────────────────────────────────

export enum CircuitState {
    CLOSED = 'CLOSED',       // Normal operation
    OPEN = 'OPEN',           // Rejecting all calls
    HALF_OPEN = 'HALF_OPEN', // Testing with a single call
}

export interface CircuitBreakerOptions {
    failureThreshold: number;   // Number of failures before opening
    resetTimeoutMs: number;     // How long to wait before half-opening
    name: string;               // Circuit name for logging
}

export class CircuitBreaker {
    private state: CircuitState = CircuitState.CLOSED;
    private failureCount = 0;
    private lastFailureTime = 0;
    private readonly options: CircuitBreakerOptions;

    constructor(options: CircuitBreakerOptions) {
        this.options = options;
    }

    /**
     * Execute a function through the circuit breaker
     */
    async execute<T>(fn: () => Promise<T>): Promise<T> {
        if (this.state === CircuitState.OPEN) {
            // Check if reset timeout has elapsed
            if (Date.now() - this.lastFailureTime >= this.options.resetTimeoutMs) {
                this.state = CircuitState.HALF_OPEN;
                logger.info(`Circuit ${this.options.name} entering HALF_OPEN state`);
            } else {
                throw new CircuitBreakerError(
                    `Circuit ${this.options.name} is OPEN — service unavailable`
                );
            }
        }

        try {
            const result = await fn();
            this.onSuccess();
            return result;
        } catch (error) {
            this.onFailure();
            throw error;
        }
    }

    private onSuccess(): void {
        if (this.state === CircuitState.HALF_OPEN) {
            logger.info(`Circuit ${this.options.name} recovered — closing`);
        }
        this.failureCount = 0;
        this.state = CircuitState.CLOSED;
    }

    private onFailure(): void {
        this.failureCount++;
        this.lastFailureTime = Date.now();

        if (this.failureCount >= this.options.failureThreshold) {
            this.state = CircuitState.OPEN;
            logger.error(`Circuit ${this.options.name} OPENED after ${this.failureCount} failures`);
        }
    }

    getState(): CircuitState {
        return this.state;
    }

    getFailureCount(): number {
        return this.failureCount;
    }
}

/**
 * Error thrown when circuit breaker is open
 */
export class CircuitBreakerError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'CircuitBreakerError';
    }
}

// ────────────────────────────────────────
// Pre-configured circuit breakers for external services
// ────────────────────────────────────────

export const mpesaCircuit = new CircuitBreaker({
    name: 'M-PESA',
    failureThreshold: 5,
    resetTimeoutMs: 60000, // 1 minute
});

export const etimsCircuit = new CircuitBreaker({
    name: 'eTIMS',
    failureThreshold: 3,
    resetTimeoutMs: 120000, // 2 minutes
});

export const africasTalkingCircuit = new CircuitBreaker({
    name: 'AfricasTalking',
    failureThreshold: 5,
    resetTimeoutMs: 60000, // 1 minute
});
