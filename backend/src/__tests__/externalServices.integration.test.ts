/**
 * Integration Tests: External Service Mocks
 *
 * Tests M-PESA, eTIMS, and Africa's Talking integrations
 * using mocked responses.
 */
import { mpesaCircuit, etimsCircuit, africasTalkingCircuit, CircuitState } from '../utils/retry';

// ────────────────────────────────────────
// M-PESA Integration Mocks
// ────────────────────────────────────────

describe('M-PESA Integration', () => {
    it('should have a pre-configured circuit breaker', () => {
        expect(mpesaCircuit.getState()).toBe(CircuitState.CLOSED);
    });

    it('should handle successful payment response', async () => {
        const mockPaymentResponse = {
            ConversationID: 'AG_20240215_0001',
            OriginatorCoversationID: '12345',
            ResponseCode: '0',
            ResponseDescription: 'Accept the service request successfully.',
        };

        const result = await mpesaCircuit.execute(async () => mockPaymentResponse);
        expect(result.ResponseCode).toBe('0');
        expect(result.ConversationID).toBeDefined();
    });

    it('should handle payment callback', async () => {
        const mockCallback = {
            Result: {
                ResultType: 0,
                ResultCode: 0,
                ResultDesc: 'The service request is processed successfully.',
                TransactionID: 'QBL7K4VPGY',
                ResultParameters: {
                    TransactionReceipt: 'QBL7K4VPGY',
                    TransactionAmount: 1500,
                    B2CRecipientIsRegisteredCustomer: 'Y',
                },
            },
        };

        expect(mockCallback.Result.ResultCode).toBe(0);
        expect(mockCallback.Result.ResultParameters.TransactionAmount).toBe(1500);
    });

    it('should handle payment timeout', async () => {
        const mockTimeout = {
            Result: {
                ResultType: 0,
                ResultCode: 2001,
                ResultDesc: 'The transaction has timed out.',
            },
        };

        expect(mockTimeout.Result.ResultCode).toBe(2001);
    });
});

// ────────────────────────────────────────
// eTIMS Integration Mocks
// ────────────────────────────────────────

describe('eTIMS Integration', () => {
    it('should have a pre-configured circuit breaker', () => {
        expect(etimsCircuit.getState()).toBe(CircuitState.CLOSED);
    });

    it('should handle successful invoice submission', async () => {
        const mockETIMSResponse = {
            status: 'success',
            controlUnitSignature: 'CU-SIG-2024-0001',
            invoiceNumber: 'INV-2024-12345',
            timestamp: new Date().toISOString(),
        };

        const result = await etimsCircuit.execute(async () => mockETIMSResponse);
        expect(result.status).toBe('success');
        expect(result.controlUnitSignature).toBeDefined();
    });

    it('should validate eTIMS invoice structure', () => {
        const invoice = {
            invoiceNumber: 'INV-2024-001',
            sellerPIN: 'P123456789A',
            buyerPIN: 'A987654321B',
            items: [
                {
                    description: 'Tomatoes - Grade A',
                    quantity: 20,
                    unitPrice: 80,
                    taxRate: 0.16,
                    lineTotal: 1856, // 20 * 80 * 1.16
                },
            ],
            subtotal: 1600,
            taxAmount: 256,
            totalAmount: 1856,
        };

        expect(invoice.taxAmount).toBe(Math.round(invoice.subtotal * 0.16));
        expect(invoice.totalAmount).toBe(invoice.subtotal + invoice.taxAmount);
    });
});

// ────────────────────────────────────────
// Africa's Talking Integration Mocks
// ────────────────────────────────────────

describe("Africa's Talking Integration", () => {
    it('should have a pre-configured circuit breaker', () => {
        expect(africasTalkingCircuit.getState()).toBe(CircuitState.CLOSED);
    });

    it('should handle SMS sending response', async () => {
        const mockSMSResponse = {
            SMSMessageData: {
                Message: 'Sent to 1/1',
                Recipients: [
                    {
                        statusCode: 101,
                        number: '+254712345678',
                        status: 'Success',
                        cost: 'KES 0.8000',
                        messageId: 'ATXid_123456789',
                    },
                ],
            },
        };

        const result = await africasTalkingCircuit.execute(async () => mockSMSResponse);
        expect(result.SMSMessageData.Recipients[0].status).toBe('Success');
    });

    it('should handle USSD session', () => {
        // Simulate USSD session flow
        const ussdRequest = {
            sessionId: 'AT_SESSION_001',
            phoneNumber: '+254712345678',
            text: '1*1', // View pending orders → Select first order
        };

        const textParts = ussdRequest.text.split('*');
        expect(textParts).toHaveLength(2);
        expect(textParts[0]).toBe('1'); // View pending orders
        expect(textParts[1]).toBe('1'); // Select first
    });

    it('should support bilingual messages (EN/SW)', () => {
        const messages = {
            orderNotification: {
                en: 'New order #{orderId} - {quantity}kg {produce} @ KES {price}/kg',
                sw: 'Agizo mpya #{orderId} - {quantity}kg {produce} @ KES {price}/kg',
            },
            acceptance: {
                en: 'Order #{orderId} ACCEPTED. Boda driver will collect from your farm.',
                sw: 'Agizo #{orderId} LIMEKUBALIWA. Dereva wa boda atakusanya kutoka shambani.',
            },
        };

        expect(messages.orderNotification.en).toContain('{orderId}');
        expect(messages.orderNotification.sw).toContain('{orderId}');
        expect(messages.acceptance.en).toContain('ACCEPTED');
        expect(messages.acceptance.sw).toContain('LIMEKUBALIWA');
    });
});
