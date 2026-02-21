import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

// Load .env from project root — works in both dev (ts-node) and compiled (dist/)
const envPaths = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(__dirname, '../../../.env'),
    path.resolve(__dirname, '../../.env'),
];
const envPath = envPaths.find(p => fs.existsSync(p));
if (envPath) dotenv.config({ path: envPath });

export const config = {
    // Server
    port: parseInt(process.env.PORT || '3000', 10),
    nodeEnv: process.env.NODE_ENV || 'development',

    // Database
    databaseUrl: process.env.DATABASE_URL || 'postgresql://sokosync:sokosync_dev@localhost:5432/sokosync?schema=public',

    // Redis
    redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

    // RabbitMQ
    rabbitmqUrl: process.env.RABBITMQ_URL || 'amqp://sokosync:sokosync_dev@localhost:5672',

    // JWT
    jwt: {
        secret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
        expiresIn: process.env.JWT_EXPIRES_IN || '24h',
    },

    // Africa's Talking
    africastalking: {
        apiKey: process.env.AT_API_KEY || '',
        username: process.env.AT_USERNAME || '',
        shortcode: process.env.AT_SHORTCODE || '',
    },

    // M-PESA
    mpesa: {
        consumerKey: process.env.MPESA_CONSUMER_KEY || '',
        consumerSecret: process.env.MPESA_CONSUMER_SECRET || '',
        shortcode: process.env.MPESA_SHORTCODE || '',
        passkey: process.env.MPESA_PASSKEY || '',
        environment: process.env.MPESA_ENVIRONMENT || 'sandbox',
        callbackUrl: process.env.MPESA_CALLBACK_URL || '',
    },

    // eTIMS
    etims: {
        apiUrl: process.env.ETIMS_API_URL || '',
        apiKey: process.env.ETIMS_API_KEY || '',
    },

    // Mapbox
    mapbox: {
        accessToken: process.env.MAPBOX_ACCESS_TOKEN || '',
    },
} as const;

export type Config = typeof config;
