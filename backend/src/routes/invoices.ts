import { Router } from 'express';
import { z } from 'zod';
import { invoiceService } from '../services/invoiceService';
import { paymentService } from '../services/paymentService';
import { asyncHandler, ApiError } from '../middleware/errorHandler';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { UserRole } from '../types';

const router = Router();

// ============================
// Invoice Routes
// ============================

/**
 * POST /api/v1/invoices/generate/:orderId
 * Generate an eTIMS-compliant invoice for a delivered order
 */
router.post('/generate/:orderId',
    authenticate,
    authorize(UserRole.ADMIN, UserRole.HOTEL_STAFF),
    asyncHandler(async (req, res) => {
        const invoice = await invoiceService.generateInvoice(req.params.orderId);
        res.status(201).json(invoice);
    })
);

/**
 * GET /api/v1/invoices/hotel/:hotelId
 * List invoices for a hotel
 */
router.get('/hotel/:hotelId',
    authenticate,
    asyncHandler(async (req, res) => {
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 20;
        const result = await invoiceService.getHotelInvoices(req.params.hotelId, page, limit);
        res.json(result);
    })
);

/**
 * GET /api/v1/invoices/:id/pdf
 * Get invoice data formatted for PDF generation
 */
router.get('/:id/pdf',
    authenticate,
    asyncHandler(async (req, res) => {
        const data = await invoiceService.getInvoiceForPDF(req.params.id);
        res.json(data);
    })
);

// ============================
// Payment Routes
// ============================

/**
 * POST /api/v1/invoices/pay/:orderId
 * Initiate M-PESA payment for a delivered order
 */
router.post('/pay/:orderId',
    authenticate,
    authorize(UserRole.ADMIN),
    asyncHandler(async (req, res) => {
        const { amount, recipientPhone } = req.body;
        if (!amount || !recipientPhone) {
            throw ApiError.badRequest('amount and recipientPhone are required');
        }
        const result = await paymentService.initiatePayment(req.params.orderId, amount, recipientPhone);
        res.json(result);
    })
);

/**
 * GET /api/v1/invoices/payments/:orderId
 * Get payment history for an order
 */
router.get('/payments/:orderId',
    authenticate,
    asyncHandler(async (req, res) => {
        const history = await paymentService.getPaymentHistory(req.params.orderId);
        res.json(history);
    })
);

export default router;
