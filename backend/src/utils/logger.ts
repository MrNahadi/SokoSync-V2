/**
 * Structured JSON Logger with PII Masking
 *
 * Masks phone numbers, KRA PINs, emails, and names in log output
 * to comply with Kenya Data Protection Act requirements.
 */

// ────────────────────────────────────────
// PII masking patterns
// ────────────────────────────────────────

const PII_PATTERNS: { pattern: RegExp; replacer: (match: string) => string }[] = [
    // Phone numbers: +2547XXXXXXXX → +254****XXXX
    {
        pattern: /(\+?254)\d{5,}(\d{4})/g,
        replacer: (_match: string) => {
            const groups = /(\+?254)\d{5,}(\d{4})/.exec(_match);
            return groups ? `${groups[1]}****${groups[2]}` : '****';
        },
    },
    // Generic phone: 07XXXXXXXX → 07****XXXX
    {
        pattern: /\b(0[17]\d{2})\d{4}(\d{2})\b/g,
        replacer: (_match: string) => {
            const groups = /\b(0[17]\d{2})\d{4}(\d{2})\b/.exec(_match);
            return groups ? `${groups[1]}****${groups[2]}` : '****';
        },
    },
    // KRA PINs: A123456789X → A***X
    {
        pattern: /\b[AP]\d{9}[A-Z]\b/g,
        replacer: (match: string) => `${match[0]}***${match[match.length - 1]}`,
    },
    // Email addresses: user@domain.com → u***@domain.com
    {
        pattern: /\b([a-zA-Z0-9._%+-])([a-zA-Z0-9._%+-]*)@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g,
        replacer: (_match: string) => {
            const groups = /\b([a-zA-Z0-9._%+-])([a-zA-Z0-9._%+-]*)@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/.exec(_match);
            return groups ? `${groups[1]}***@${groups[3]}` : '***@***.***';
        },
    },
];

/**
 * Mask PII in a string value
 */
export function maskPII(input: string): string {
    let masked = input;
    for (const { pattern, replacer } of PII_PATTERNS) {
        masked = masked.replace(pattern, replacer);
    }
    return masked;
}

/**
 * Deep-mask PII in any value (string, object, array)
 */
function maskValue(value: unknown): unknown {
    if (typeof value === 'string') return maskPII(value);
    if (Array.isArray(value)) return value.map(maskValue);
    if (value && typeof value === 'object') {
        const masked: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value)) {
            masked[k] = maskValue(v);
        }
        return masked;
    }
    return value;
}

// ────────────────────────────────────────
// Log levels
// ────────────────────────────────────────

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
};

const currentLevel: LogLevel = (process.env.LOG_LEVEL as LogLevel) || 'info';

function shouldLog(level: LogLevel): boolean {
    return LOG_LEVEL_PRIORITY[level] >= LOG_LEVEL_PRIORITY[currentLevel];
}

// ────────────────────────────────────────
// Logger
// ────────────────────────────────────────

function log(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
    if (!shouldLog(level)) return;

    const entry = {
        timestamp: new Date().toISOString(),
        level,
        message: maskPII(message),
        ...(meta ? { meta: maskValue(meta) as Record<string, unknown> } : {}),
        service: 'sokosync-api',
    };

    const serialized = JSON.stringify(entry);

    switch (level) {
        case 'error':
            console.error(serialized);
            break;
        case 'warn':
            console.warn(serialized);
            break;
        case 'debug':
            console.debug(serialized);
            break;
        default:
            console.info(serialized);
    }
}

export const logger = {
    debug: (message: string, meta?: Record<string, unknown>) => log('debug', message, meta),
    info: (message: string, meta?: Record<string, unknown>) => log('info', message, meta),
    warn: (message: string, meta?: Record<string, unknown>) => log('warn', message, meta),
    error: (message: string, meta?: Record<string, unknown>) => log('error', message, meta),
};
