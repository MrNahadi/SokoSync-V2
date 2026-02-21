import prisma from '../lib/prisma';
import { config } from '../config';
import { calculateBackoff } from '../utils/helpers';
import { ApiError } from '../middleware';

const MAX_RETRIES = 3;

export class PaymentService {
    /**
     * Get M-PESA OAuth access token
     */
    private async getAccessToken(): Promise<string> {
        if (!config.mpesa.consumerKey) {
            return 'mock-access-token';
        }

        const auth = Buffer.from(
            `${config.mpesa.consumerKey}:${config.mpesa.consumerSecret}`
        ).toString('base64');

        const baseUrl = config.mpesa.environment === 'sandbox'
            ? 'https://sandbox.safaricom.co.ke'
            : 'https://api.safaricom.co.ke';

        const response = await fetch(
            `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
            {
                headers: { Authorization: `Basic ${auth}` },
            }
        );

        const data = await response.json() as any;
        return data.access_token;
    }

    /**
     * Initiate M-PESA B2B payment to farmer
     */
    async initiatePayment(orderId: string, amount: number, recipientPhone: string): Promise<{
        transactionId: string;
        status: string;
        paymentRecordId: string;
    }> {
        // Create payment record
        const payment = await prisma.paymentTransaction.create({
            data: {
                orderId,
                amount,
                recipientPhone,
                status: 'pending',
                attempts: 1,
                lastAttemptAt: new Date(),
            },
        });

        if (!config.mpesa.consumerKey) {
            // Mock mode for development
            console.log(`[MPESA Mock] Payment of KES ${amount} to ${recipientPhone} for order ${orderId}`);

            // Simulate successful payment
            const mockTxId = `MOCK${Date.now()}`;
            await prisma.paymentTransaction.update({
                where: { id: payment.id },
                data: {
                    status: 'success',
                    mpesaTransactionId: mockTxId,
                    completedAt: new Date(),
                },
            });

            // Update order payment status
            await prisma.order.update({
                where: { id: orderId },
                data: { paymentStatus: 'success' },
            });

            return {
                transactionId: mockTxId,
                status: 'success',
                paymentRecordId: payment.id,
            };
        }

        try {
            const accessToken = await this.getAccessToken();
            const baseUrl = config.mpesa.environment === 'sandbox'
                ? 'https://sandbox.safaricom.co.ke'
                : 'https://api.safaricom.co.ke';

            const response = await fetch(`${baseUrl}/mpesa/b2c/v3/paymentrequest`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    OriginatorConversationID: payment.id,
                    InitiatorName: 'SokoSync',
                    SecurityCredential: config.mpesa.passkey,
                    CommandID: 'BusinessPayment',
                    Amount: amount,
                    PartyA: config.mpesa.shortcode,
                    PartyB: recipientPhone,
                    Remarks: `Payment for order ${orderId}`,
                    QueueTimeOutURL: `${config.mpesa.callbackUrl}/webhooks/mpesa/timeout`,
                    ResultURL: `${config.mpesa.callbackUrl}/webhooks/mpesa/result`,
                    Occasion: orderId,
                }),
            });

            const data = await response.json() as any;

            if (data.ResponseCode === '0') {
                await prisma.paymentTransaction.update({
                    where: { id: payment.id },
                    data: {
                        mpesaTransactionId: data.ConversationID,
                        status: 'pending', // Will be updated via callback
                    },
                });

                return {
                    transactionId: data.ConversationID,
                    status: 'pending',
                    paymentRecordId: payment.id,
                };
            } else {
                throw new Error(data.ResponseDescription || 'M-PESA request failed');
            }
        } catch (error: any) {
            await prisma.paymentTransaction.update({
                where: { id: payment.id },
                data: {
                    status: 'failed',
                    errorMessage: error.message,
                },
            });

            return {
                transactionId: '',
                status: 'failed',
                paymentRecordId: payment.id,
            };
        }
    }

    /**
     * Handle M-PESA result callback
     */
    async handleCallback(callbackData: any) {
        const result = callbackData.Result;
        const conversationId = result?.ConversationID;
        const resultCode = result?.ResultCode;

        if (!conversationId) return;

        const payment = await prisma.paymentTransaction.findFirst({
            where: { mpesaTransactionId: conversationId },
        });

        if (!payment) {
            console.error(`Payment not found for conversation: ${conversationId}`);
            return;
        }

        if (resultCode === 0) {
            // Payment successful
            const transactionId = result.TransactionID || conversationId;

            await prisma.paymentTransaction.update({
                where: { id: payment.id },
                data: {
                    status: 'success',
                    mpesaTransactionId: transactionId,
                    completedAt: new Date(),
                },
            });

            // Update order
            await prisma.order.update({
                where: { id: payment.orderId },
                data: {
                    status: 'paid',
                    paymentStatus: 'success',
                },
            });

            // Send SMS notifications
            const { farmerInterfaceService } = await import('./farmerInterfaceService');
            await farmerInterfaceService.sendPaymentConfirmation(
                payment.orderId,
                payment.amount,
                transactionId
            );
        } else {
            // Payment failed
            await prisma.paymentTransaction.update({
                where: { id: payment.id },
                data: {
                    status: 'failed',
                    errorMessage: result.ResultDesc || 'Payment failed',
                },
            });

            // Attempt retry if under max retries
            if (payment.attempts < MAX_RETRIES) {
                await this.retryPayment(payment.id);
            }
        }
    }

    /**
     * Retry a failed payment with exponential backoff
     */
    async retryPayment(paymentId: string) {
        const payment = await prisma.paymentTransaction.findUnique({
            where: { id: paymentId },
        });

        if (!payment) throw ApiError.notFound('Payment');
        if (payment.attempts >= MAX_RETRIES) {
            throw ApiError.badRequest('Maximum retry attempts exceeded');
        }

        // Calculate delay
        const delay = calculateBackoff(payment.attempts);
        console.log(`Retrying payment ${paymentId} in ${delay}ms (attempt ${payment.attempts + 1}/${MAX_RETRIES})`);

        await prisma.paymentTransaction.update({
            where: { id: paymentId },
            data: {
                status: 'retrying',
                attempts: { increment: 1 },
                lastAttemptAt: new Date(),
            },
        });

        // Schedule retry (in production, use a message queue)
        setTimeout(async () => {
            try {
                await this.initiatePayment(
                    payment.orderId,
                    payment.amount,
                    payment.recipientPhone
                );
            } catch (error) {
                console.error(`Retry failed for payment ${paymentId}:`, error);
            }
        }, delay);
    }

    /**
     * Calculate wealth retention metric for a hotel
     */
    async calculateWealthRetention(hotelId: string, startDate: Date, endDate: Date): Promise<number> {
        const orders = await prisma.order.findMany({
            where: {
                hotelId,
                createdAt: { gte: startDate, lte: endDate },
                status: 'paid',
            },
            include: { payments: { where: { status: 'success' } } },
        });

        const totalOrderValue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
        const totalPaidToFarmers = orders.reduce(
            (sum, o) => sum + o.payments.reduce((pSum, p) => pSum + p.amount, 0),
            0
        );

        if (totalOrderValue === 0) return 0;
        return (totalPaidToFarmers / totalOrderValue) * 100;
    }

    /**
     * Get payment history for an order
     */
    async getPaymentHistory(orderId: string) {
        return prisma.paymentTransaction.findMany({
            where: { orderId },
            orderBy: { createdAt: 'desc' },
        });
    }
}

export const paymentService = new PaymentService();
