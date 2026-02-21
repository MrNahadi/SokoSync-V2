import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { asyncHandler, ApiError } from '../middleware/errorHandler';
import { generateToken } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { UserRole } from '../types';

const router = Router();

// ============================
// Validation Schemas
// ============================

const registerSchema = z.object({
    email: z.string().email().optional(),
    phone: z.string().min(10).optional(),
    password: z.string().min(6),
    role: z.enum(['admin', 'hotel_staff', 'farmer', 'driver']),
    entityId: z.string().uuid().optional(),
}).refine(data => data.email || data.phone, {
    message: 'Either email or phone is required',
});

const loginSchema = z.object({
    email: z.string().email().optional(),
    phone: z.string().optional(),
    password: z.string(),
}).refine(data => data.email || data.phone, {
    message: 'Either email or phone is required',
});

// ============================
// Routes
// ============================

/**
 * POST /api/v1/auth/register
 * Register a new user
 */
router.post('/register',
    validate({ body: registerSchema }),
    asyncHandler(async (req, res) => {
        const { email, phone, password, role, entityId } = req.body;

        // Check for existing user
        if (email) {
            const existing = await prisma.user.findUnique({ where: { email } });
            if (existing) throw ApiError.conflict('Email already registered');
        }
        if (phone) {
            const existing = await prisma.user.findUnique({ where: { phone } });
            if (existing) throw ApiError.conflict('Phone already registered');
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await prisma.user.create({
            data: { email, phone, password: hashedPassword, role, entityId },
        });

        const token = generateToken({
            userId: user.id,
            role: user.role as UserRole,
            entityId: user.entityId || '',
        });

        res.status(201).json({
            user: { id: user.id, email: user.email, phone: user.phone, role: user.role },
            token,
        });
    })
);

/**
 * POST /api/v1/auth/login
 * Login with email/phone and password
 */
router.post('/login',
    validate({ body: loginSchema }),
    asyncHandler(async (req, res) => {
        const { email, phone, password } = req.body;

        const user = email
            ? await prisma.user.findUnique({ where: { email } })
            : await prisma.user.findUnique({ where: { phone } });

        if (!user) throw ApiError.unauthorized('Invalid credentials');

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) throw ApiError.unauthorized('Invalid credentials');

        if (!user.isActive) throw ApiError.forbidden('Account is deactivated');

        const token = generateToken({
            userId: user.id,
            role: user.role as UserRole,
            entityId: user.entityId || '',
        });

        res.json({
            user: { id: user.id, email: user.email, phone: user.phone, role: user.role },
            token,
        });
    })
);

export default router;
