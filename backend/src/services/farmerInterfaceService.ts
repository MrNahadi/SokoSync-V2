import prisma from '../lib/prisma';
import { config } from '../config';

// Message templates in English and Swahili
const TEMPLATES = {
    orderNotification: {
        en: (data: { orderId: string; produce: string; quantity: number; unit: string; price: number; total: number; hotel: string; deliveryDate: string }) =>
            `SokoSync: New order #${data.orderId.slice(0, 8)} - ${data.quantity}${data.unit} ${data.produce} @ KES ${data.price}/${data.unit}. Total: KES ${data.total.toLocaleString()}.\nDeliver to ${data.hotel} by ${data.deliveryDate}.\nReply *384*1*${data.orderId.slice(0, 8)}# to ACCEPT or *384*2*${data.orderId.slice(0, 8)}# to REJECT`,
        sw: (data: { orderId: string; produce: string; quantity: number; unit: string; price: number; total: number; hotel: string; deliveryDate: string }) =>
            `SokoSync: Agizo jipya #${data.orderId.slice(0, 8)} - ${data.quantity}${data.unit} ${data.produce} @ KES ${data.price}/${data.unit}. Jumla: KES ${data.total.toLocaleString()}.\nPeleka kwa ${data.hotel} ifikapo ${data.deliveryDate}.\nJibu *384*1*${data.orderId.slice(0, 8)}# KUKUBALI au *384*2*${data.orderId.slice(0, 8)}# KUKATAA`,
    },
    orderAccepted: {
        en: (data: { orderId: string; pickupDate: string }) =>
            `Order #${data.orderId.slice(0, 8)} ACCEPTED. Boda driver will collect from your farm on ${data.pickupDate}. Payment on delivery. Asante!`,
        sw: (data: { orderId: string; pickupDate: string }) =>
            `Agizo #${data.orderId.slice(0, 8)} LIMEKUBALIWA. Dereva wa boda atakuja shambani kwako ${data.pickupDate}. Malipo baada ya kufikisha. Asante!`,
    },
    orderRejected: {
        en: (orderId: string) =>
            `Order #${orderId.slice(0, 8)} REJECTED. We'll find another supplier. Thank you.`,
        sw: (orderId: string) =>
            `Agizo #${orderId.slice(0, 8)} LIMEKATALIWA. Tutampata mtoa huduma mwingine. Asante.`,
    },
    paymentConfirmation: {
        en: (data: { orderId: string; amount: number; transactionId: string }) =>
            `SokoSync: Payment received! KES ${data.amount.toLocaleString()} for order #${data.orderId.slice(0, 8)}. M-PESA Ref: ${data.transactionId}. Asante!`,
        sw: (data: { orderId: string; amount: number; transactionId: string }) =>
            `SokoSync: Malipo yamepokelewa! KES ${data.amount.toLocaleString()} kwa agizo #${data.orderId.slice(0, 8)}. M-PESA Kumb: ${data.transactionId}. Asante!`,
    },
    deliveryReminder: {
        en: (data: { orderId: string; hotel: string; time: string }) =>
            `SokoSync Reminder: Order #${data.orderId.slice(0, 8)} - Driver arriving at ${data.time} for pickup. Hotel: ${data.hotel}`,
        sw: (data: { orderId: string; hotel: string; time: string }) =>
            `SokoSync Kumbusho: Agizo #${data.orderId.slice(0, 8)} - Dereva anafika saa ${data.time} kuchukua. Hoteli: ${data.hotel}`,
    },
};

// USSD menu templates
const USSD_MENUS = {
    main: {
        en: `CON Welcome to SokoSync\n1. View Pending Orders\n2. Order History\n3. Trust Score\n4. Language (EN/SW)`,
        sw: `CON Karibu SokoSync\n1. Angalia Agizo Zinazosubiri\n2. Historia ya Agizo\n3. Alama ya Uaminifu\n4. Lugha (EN/SW)`,
    },
    noOrders: {
        en: `CON No pending orders.\n0. Back to Menu`,
        sw: `CON Hakuna agizo zinazosubiri.\n0. Rudi Menyu`,
    },
    languageChoice: {
        en: `CON Choose Language:\n1. English\n2. Kiswahili`,
        sw: `CON Chagua Lugha:\n1. English\n2. Kiswahili`,
    },
};

export class FarmerInterfaceService {
    /**
     * Send SMS via Africa's Talking API
     */
    async sendSMS(to: string, message: string): Promise<{ success: boolean; messageId?: string; error?: string }> {
        if (!config.africastalking.apiKey) {
            console.log(`[SMS Mock] To: ${to}\n${message}`);
            return { success: true, messageId: `mock-${Date.now()}` };
        }

        try {
            // Africa's Talking API call
            const response = await fetch('https://api.africastalking.com/version1/messaging', {
                method: 'POST',
                headers: {
                    'apiKey': config.africastalking.apiKey,
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Accept': 'application/json',
                },
                body: new URLSearchParams({
                    username: config.africastalking.username,
                    to,
                    message,
                }),
            });

            const data = await response.json() as any;
            const recipient = data.SMSMessageData?.Recipients?.[0];

            return {
                success: recipient?.statusCode === 101,
                messageId: recipient?.messageId,
                error: recipient?.status,
            };
        } catch (error: any) {
            console.error('SMS send failed:', error.message);
            return { success: false, error: error.message };
        }
    }

    /**
     * Send order notification to a farmer in their preferred language
     */
    async sendOrderNotification(orderId: string) {
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: {
                farmer: true,
                hotel: true,
                items: { include: { produce: true } },
            },
        });

        if (!order || !order.farmer) return;

        const lang = (order.farmer.language === 'sw' ? 'sw' : 'en') as 'en' | 'sw';
        const firstItem = order.items[0];
        const produce = firstItem?.produce;

        const message = TEMPLATES.orderNotification[lang]({
            orderId: order.id,
            produce: produce?.name || 'Produce',
            quantity: firstItem?.quantity || 0,
            unit: produce?.unit || 'kg',
            price: firstItem?.unitPrice || 0,
            total: order.totalAmount,
            hotel: order.hotel.name,
            deliveryDate: order.deliveryDate.toLocaleDateString('en-KE'),
        });

        return this.sendSMS(order.farmer.phoneNumber, message);
    }

    /**
     * Send order acceptance confirmation
     */
    async sendAcceptanceConfirmation(orderId: string) {
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: { farmer: true },
        });

        if (!order || !order.farmer) return;

        const lang = (order.farmer.language === 'sw' ? 'sw' : 'en') as 'en' | 'sw';
        const pickupDate = new Date(order.deliveryDate);
        pickupDate.setDate(pickupDate.getDate() - 1);

        const message = TEMPLATES.orderAccepted[lang]({
            orderId: order.id,
            pickupDate: pickupDate.toLocaleDateString('en-KE'),
        });

        return this.sendSMS(order.farmer.phoneNumber, message);
    }

    /**
     * Send order rejection acknowledgment
     */
    async sendRejectionAck(orderId: string) {
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: { farmer: true },
        });

        if (!order || !order.farmer) return;

        const lang = (order.farmer.language === 'sw' ? 'sw' : 'en') as 'en' | 'sw';
        const message = TEMPLATES.orderRejected[lang](order.id);

        return this.sendSMS(order.farmer.phoneNumber, message);
    }

    /**
     * Send payment confirmation
     */
    async sendPaymentConfirmation(orderId: string, amount: number, transactionId: string) {
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: { farmer: true, hotel: true },
        });

        if (!order || !order.farmer) return;

        const lang = (order.farmer.language === 'sw' ? 'sw' : 'en') as 'en' | 'sw';
        const message = TEMPLATES.paymentConfirmation[lang]({
            orderId: order.id,
            amount,
            transactionId,
        });

        // Send to farmer
        await this.sendSMS(order.farmer.phoneNumber, message);

        // Also notify hotel
        if (order.hotel.phoneNumber) {
            await this.sendSMS(
                order.hotel.phoneNumber,
                `SokoSync: Payment of KES ${amount.toLocaleString()} sent to farmer for order #${orderId.slice(0, 8)}. M-PESA Ref: ${transactionId}`
            );
        }
    }

    /**
     * Handle USSD session - returns response text
     */
    async handleUSSDSession(
        sessionId: string,
        phoneNumber: string,
        text: string
    ): Promise<string> {
        // Look up farmer by phone number
        const farmer = await prisma.farmer.findUnique({
            where: { phoneNumber },
        });

        const lang = farmer?.language === 'sw' ? 'sw' : 'en';
        const parts = (text || '').split('*').filter(Boolean);

        if (parts.length === 0) {
            return USSD_MENUS.main[lang as 'en' | 'sw'];
        }

        switch (parts[0]) {
            case '1': // Pending Orders
                return this.handlePendingOrdersMenu(phoneNumber, parts, lang);
            case '2': // Order History
                return this.handleOrderHistoryMenu(phoneNumber, parts, lang);
            case '3': // Trust Score
                return this.handleTrustScoreMenu(phoneNumber, farmer);
            case '4': // Language
                return this.handleLanguageMenu(phoneNumber, parts);
            default:
                return lang === 'sw' ? 'END Chaguo batili. Jaribu tena.' : 'END Invalid option. Please try again.';
        }
    }

    private async handlePendingOrdersMenu(phoneNumber: string, parts: string[], lang: string): Promise<string> {
        if (!phoneNumber) return USSD_MENUS.noOrders[lang as 'en' | 'sw'];

        const farmer = await prisma.farmer.findUnique({ where: { phoneNumber } });
        if (!farmer) return USSD_MENUS.noOrders[lang as 'en' | 'sw'];

        const pendingOrders = await prisma.order.findMany({
            where: { farmerId: farmer.id, status: 'assigned' },
            include: { items: { include: { produce: true } } },
            take: 5,
        });

        if (pendingOrders.length === 0) {
            return USSD_MENUS.noOrders[lang as 'en' | 'sw'];
        }

        if (parts.length === 1) {
            // Show list
            let response = lang === 'sw' ? 'CON Agizo Zinazosubiri:\n' : 'CON Pending Orders:\n';
            pendingOrders.forEach((order, i) => {
                const item = order.items[0]?.produce;
                response += `${i + 1}. #${order.id.slice(0, 8)} - ${item?.name || 'Order'}\n`;
            });
            return response;
        }

        if (parts.length === 2) {
            // Show order detail
            const orderIndex = parseInt(parts[1]) - 1;
            if (orderIndex < 0 || orderIndex >= pendingOrders.length) {
                return 'END Invalid selection';
            }
            const order = pendingOrders[orderIndex];
            const item = order.items[0];
            let response = `CON Order #${order.id.slice(0, 8)}\n`;
            response += `${item?.quantity || 0}${item?.produce?.unit || 'kg'} ${item?.produce?.name || 'Produce'} @ KES ${item?.unitPrice || 0}\n`;
            response += lang === 'sw' ? '1. Kubali\n2. Kataa' : '1. Accept\n2. Reject';
            return response;
        }

        if (parts.length === 3) {
            // Process accept/reject
            const orderIndex = parseInt(parts[1]) - 1;
            const order = pendingOrders[orderIndex];
            if (!order) return 'END Invalid selection';

            if (parts[2] === '1') {
                // Accept
                const { orderService } = await import('./orderService');
                await orderService.processFarmerResponse(order.id, true);
                return lang === 'sw' ? `END Agizo LIMEKUBALIWA!\nDereva atakuja shambani.` : `END Order ACCEPTED!\nDriver pickup will be arranged.`;
            } else {
                // Reject
                const { orderService } = await import('./orderService');
                await orderService.processFarmerResponse(order.id, false);
                return lang === 'sw' ? 'END Agizo LIMEKATALIWA.' : 'END Order REJECTED.';
            }
        }

        return 'END Invalid option';
    }

    private async handleOrderHistoryMenu(phoneNumber: string, parts: string[], lang: string): Promise<string> {
        const farmer = await prisma.farmer.findUnique({ where: { phoneNumber } });
        if (!farmer) return lang === 'sw' ? 'CON Hakuna historia.\n0. Rudi' : 'CON No history.\n0. Back';

        const recentOrders = await prisma.order.findMany({
            where: { farmerId: farmer.id },
            orderBy: { createdAt: 'desc' },
            take: 5,
        });

        if (recentOrders.length === 0) {
            return lang === 'sw' ? 'CON Hakuna historia ya agizo.\n0. Rudi' : 'CON No order history.\n0. Back';
        }

        let response = lang === 'sw' ? 'CON Historia ya Agizo:\n' : 'CON Order History:\n';
        recentOrders.forEach(o => {
            response += `#${o.id.slice(0, 8)} - ${o.status} - KES ${o.totalAmount}\n`;
        });
        return response;
    }

    private async handleTrustScoreMenu(phoneNumber: string, farmer: any): Promise<string> {
        if (!farmer) return 'END Farmer not found';
        return `END Trust Score: ${farmer.trustScore}/100\nFulfillment Rate: ${farmer.fulfillmentRate}%\nKeep fulfilling orders to improve!`;
    }

    private async handleLanguageMenu(phoneNumber: string, parts: string[]): Promise<string> {
        if (parts.length === 1) {
            return USSD_MENUS.languageChoice.en;
        }

        const lang = parts[1] === '2' ? 'sw' : 'en';
        const farmer = await prisma.farmer.findUnique({ where: { phoneNumber } });
        if (farmer) {
            await prisma.farmer.update({
                where: { phoneNumber },
                data: { language: lang },
            });
        }

        return lang === 'sw' ? 'END Lugha imebadilishwa kuwa Kiswahili' : 'END Language set to English';
    }
}

export const farmerInterfaceService = new FarmerInterfaceService();
