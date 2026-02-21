import { Router } from 'express';
import { asyncHandler, ApiError } from '../middleware/errorHandler';
import { authenticate } from '../middleware/auth';
import { analyticsService } from '../services/analyticsService';

const router = Router();

/**
 * GET /api/v1/analytics/hotel/:hotelId
 * Get analytics for a specific hotel
 */
router.get('/hotel/:hotelId',
    authenticate,
    asyncHandler(async (req, res) => {
        const { hotelId } = req.params;
        const period = (req.query.period as 'week' | 'month') || 'month';

        const [orderAnalytics, wealthRetention, fulfillment] = await Promise.all([
            analyticsService.getOrderAnalytics(hotelId, period),
            analyticsService.getWealthRetention(hotelId, period),
            analyticsService.getFulfillmentMetrics(hotelId, period),
        ]);

        res.json({
            hotelId,
            ...orderAnalytics,
            wealthRetention: wealthRetention.retentionRate,
            wealthRetentionDetail: wealthRetention,
            fulfillment,
        });
    })
);

/**
 * GET /api/v1/analytics/hotel/:hotelId/carbon
 * Get carbon footprint analysis
 */
router.get('/hotel/:hotelId/carbon',
    authenticate,
    asyncHandler(async (req, res) => {
        const { hotelId } = req.params;
        const period = (req.query.period as 'week' | 'month') || 'month';

        const carbon = await analyticsService.getCarbonFootprint(hotelId, period);
        res.json({ data: carbon });
    })
);

/**
 * GET /api/v1/analytics/hotel/:hotelId/export/csv
 * Export analytics as CSV
 */
router.get('/hotel/:hotelId/export/csv',
    authenticate,
    asyncHandler(async (req, res) => {
        const { hotelId } = req.params;
        const period = (req.query.period as 'week' | 'month') || 'month';

        const csv = await analyticsService.exportCSV(hotelId, period);

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename=sokosync-analytics-${hotelId}-${period}.csv`);
        res.send(csv);
    })
);

/**
 * GET /api/v1/analytics/hotel/:hotelId/export/pdf
 * Export analytics as PDF report
 */
router.get('/hotel/:hotelId/export/pdf',
    authenticate,
    asyncHandler(async (req, res) => {
        const { hotelId } = req.params;
        const period = (req.query.period as 'week' | 'month') || 'month';

        const pdf = await analyticsService.exportPDF(hotelId, period);

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=sokosync-report-${hotelId}-${period}.pdf`);
        res.send(pdf);
    })
);

export default router;
