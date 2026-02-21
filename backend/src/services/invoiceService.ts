import prisma from '../lib/prisma';
import { config } from '../config';
import { ApiError } from '../middleware';

const VAT_RATE = 0.16; // 16% Kenya VAT

export class InvoiceService {
    /**
     * Generate an eTIMS-compliant invoice for a completed order
     */
    async generateInvoice(orderId: string) {
        const order = await prisma.order.findUnique({
            where: { id: orderId },
            include: {
                hotel: true,
                farmer: true,
                items: { include: { produce: true } },
            },
        });

        if (!order) throw ApiError.notFound('Order');
        if (!order.farmer) throw ApiError.badRequest('Order has no assigned farmer');
        if (!['delivered', 'paid'].includes(order.status)) {
            throw ApiError.badRequest('Invoice can only be generated for delivered/paid orders');
        }

        // Check if invoice already exists
        const existing = await prisma.invoice.findUnique({ where: { orderId } });
        if (existing) return existing;

        // Generate invoice number (format: INV-YYYYMMDD-NNNN)
        const today = new Date();
        const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
        const count = await prisma.invoice.count({
            where: {
                createdAt: {
                    gte: new Date(today.getFullYear(), today.getMonth(), today.getDate()),
                },
            },
        });
        const invoiceNumber = `INV-${dateStr}-${String(count + 1).padStart(4, '0')}`;

        // Calculate line items with tax
        const invoiceItems = order.items.map(item => ({
            description: item.produce.name,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            taxRate: VAT_RATE * 100,
            lineTotal: item.subtotal,
        }));

        const subtotal = order.totalAmount;
        const taxAmount = subtotal * VAT_RATE;
        const totalAmount = subtotal + taxAmount;

        // Create invoice
        const invoice = await prisma.invoice.create({
            data: {
                orderId,
                invoiceNumber,
                sellerPin: order.farmer.kraPin || 'PENDING',
                sellerName: order.farmer.name,
                buyerPin: order.hotel.kraPin,
                buyerName: order.hotel.name,
                subtotal,
                taxAmount: Math.round(taxAmount * 100) / 100,
                totalAmount: Math.round(totalAmount * 100) / 100,
                items: {
                    create: invoiceItems,
                },
            },
            include: { items: true },
        });

        // Update order with invoice reference
        await prisma.order.update({
            where: { id: orderId },
            data: { invoiceId: invoice.id },
        });

        // Create audit log
        await prisma.auditLog.create({
            data: {
                action: 'invoice_generated',
                resourceType: 'invoice',
                resourceId: invoice.id,
                details: {
                    invoiceNumber: invoice.invoiceNumber,
                    orderId,
                    totalAmount,
                },
            },
        });

        // Submit to eTIMS (async - don't block invoice generation)
        this.submitToETIMS(invoice).catch(err => {
            console.error(`eTIMS submission failed for invoice ${invoice.invoiceNumber}:`, err);
        });

        return invoice;
    }

    /**
     * Submit invoice to eTIMS (Kenya Revenue Authority)
     */
    async submitToETIMS(invoice: any): Promise<{ success: boolean; controlSignature?: string }> {
        if (!config.etims.apiUrl) {
            console.log(`[eTIMS Mock] Submit invoice ${invoice.invoiceNumber}`);

            // Mock: generate a fake control signature
            const mockSignature = `ETIMS-${Date.now()}-${invoice.invoiceNumber}`;
            await prisma.invoice.update({
                where: { id: invoice.id },
                data: { etimsControlSignature: mockSignature },
            });

            return { success: true, controlSignature: mockSignature };
        }

        try {
            const response = await fetch(`${config.etims.apiUrl}/invoices`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${config.etims.apiKey}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    invoiceNumber: invoice.invoiceNumber,
                    invoiceDate: invoice.createdAt,
                    sellerPIN: invoice.sellerPin,
                    sellerName: invoice.sellerName,
                    buyerPIN: invoice.buyerPin,
                    buyerName: invoice.buyerName,
                    items: invoice.items?.map((item: any) => ({
                        description: item.description,
                        quantity: item.quantity,
                        unitPrice: item.unitPrice,
                        taxRate: item.taxRate,
                        lineTotal: item.lineTotal,
                    })),
                    subtotal: invoice.subtotal,
                    taxAmount: invoice.taxAmount,
                    totalAmount: invoice.totalAmount,
                }),
            });

            const data = await response.json() as any;

            if (data.controlSignature) {
                await prisma.invoice.update({
                    where: { id: invoice.id },
                    data: { etimsControlSignature: data.controlSignature },
                });

                return { success: true, controlSignature: data.controlSignature };
            }

            return { success: false };
        } catch (error: any) {
            console.error('eTIMS submission failed:', error.message);
            return { success: false };
        }
    }

    /**
     * Generate PDF for invoice download
     * Returns invoice data formatted for PDF generation
     */
    async getInvoiceForPDF(invoiceId: string) {
        const invoice = await prisma.invoice.findUnique({
            where: { id: invoiceId },
            include: {
                items: true,
                order: {
                    include: {
                        hotel: true,
                        farmer: true,
                    },
                },
            },
        });

        if (!invoice) throw ApiError.notFound('Invoice');

        return {
            invoiceNumber: invoice.invoiceNumber,
            date: invoice.createdAt,
            seller: {
                name: invoice.sellerName,
                pin: invoice.sellerPin,
            },
            buyer: {
                name: invoice.buyerName,
                pin: invoice.buyerPin,
            },
            items: invoice.items.map(item => ({
                description: item.description,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                taxRate: `${item.taxRate}%`,
                lineTotal: item.lineTotal,
            })),
            subtotal: invoice.subtotal,
            taxAmount: invoice.taxAmount,
            totalAmount: invoice.totalAmount,
            etimsSignature: invoice.etimsControlSignature || 'Pending',
        };
    }

    /**
     * Get invoices for a hotel
     */
    async getHotelInvoices(hotelId: string, page = 1, limit = 20) {
        const skip = (page - 1) * limit;

        const [invoices, total] = await Promise.all([
            prisma.invoice.findMany({
                where: { order: { hotelId } },
                include: { items: true },
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
            }),
            prisma.invoice.count({ where: { order: { hotelId } } }),
        ]);

        return {
            items: invoices,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        };
    }
}

export const invoiceService = new InvoiceService();
