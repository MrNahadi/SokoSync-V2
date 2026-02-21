import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { farmerInterfaceService } from '../services/farmerInterfaceService';
import { paymentService } from '../services/paymentService';

const router = Router();

/**
 * POST /webhooks/ussd
 * Handle incoming USSD sessions from Africa's Talking
 */
router.post('/ussd', asyncHandler(async (req, res) => {
    const { sessionId, phoneNumber, text } = req.body;

    const response = await farmerInterfaceService.handleUSSDSession(
        sessionId,
        phoneNumber,
        text || ''
    );

    // Africa's Talking expects plain text response
    res.set('Content-Type', 'text/plain');
    res.send(response);
}));

/**
 * POST /webhooks/sms
 * Handle incoming SMS from Africa's Talking
 */
router.post('/sms', asyncHandler(async (req, res) => {
    const { from, text } = req.body;

    // Parse SMS for order responses
    // Expected format: ACCEPT <orderId> or REJECT <orderId>
    const trimmedText = (text || '').trim().toUpperCase();
    const parts = trimmedText.split(/\s+/);

    if (parts.length >= 2) {
        const action = parts[0];
        const orderId = parts[1];

        if (action === 'ACCEPT' || action === 'REJECT') {
            const { orderService } = await import('../services/orderService');

            try {
                const accepted = action === 'ACCEPT';
                await orderService.processFarmerResponse(orderId, accepted);

                // Send confirmation SMS
                if (accepted) {
                    await farmerInterfaceService.sendAcceptanceConfirmation(orderId);
                } else {
                    await farmerInterfaceService.sendRejectionAck(orderId);
                }

                console.log(`SMS from ${from}: ${action} order ${orderId}`);
            } catch (error) {
                console.error(`Error processing SMS response:`, error);
            }
        }
    }

    res.json({ status: 'processed' });
}));

/**
 * POST /webhooks/mpesa/result
 * Handle M-PESA payment result callback
 */
router.post('/mpesa/result', asyncHandler(async (req, res) => {
    console.log('M-PESA Result received');
    await paymentService.handleCallback(req.body);
    res.json({ ResultCode: 0, ResultDesc: 'Success' });
}));

/**
 * POST /webhooks/mpesa/timeout
 * Handle M-PESA payment timeout
 */
router.post('/mpesa/timeout', asyncHandler(async (req, res) => {
    console.log('M-PESA Timeout:', JSON.stringify(req.body));
    // Payment timed out - will be retried automatically
    res.json({ ResultCode: 0, ResultDesc: 'Success' });
}));

export default router;
