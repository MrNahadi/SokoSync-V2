// ============================
// Enums
// ============================

export enum OrderStatus {
    PENDING = 'pending',
    ASSIGNED = 'assigned',
    ACCEPTED = 'accepted',
    REJECTED = 'rejected',
    REASSIGNING = 'reassigning',
    PICKED_UP = 'picked_up',
    IN_TRANSIT = 'in_transit',
    DELIVERED = 'delivered',
    PAID = 'paid',
    CANCELLED = 'cancelled',
}

export enum PaymentStatus {
    PENDING = 'pending',
    SUCCESS = 'success',
    FAILED = 'failed',
    RETRYING = 'retrying',
}

export enum CrisisStatus {
    NORMAL = 'normal',
    WARNING = 'warning',
    CRITICAL = 'critical',
}

export enum UserRole {
    ADMIN = 'admin',
    HOTEL_STAFF = 'hotel_staff',
    FARMER = 'farmer',
    DRIVER = 'driver',
}

export enum Language {
    ENGLISH = 'en',
    SWAHILI = 'sw',
}

export enum ProduceCategory {
    VEGETABLES = 'vegetables',
    FRUITS = 'fruits',
    HERBS = 'herbs',
    DAIRY = 'dairy',
    EGGS = 'eggs',
}

export enum ProduceUnit {
    KG = 'kg',
    PIECE = 'piece',
    LITER = 'liter',
}

export enum TraceabilityEvent {
    HARVESTED = 'harvested',
    PACKAGED = 'packaged',
    PICKED_UP = 'picked_up',
    IN_TRANSIT = 'in_transit',
    DELIVERED = 'delivered',
}

export enum ActorType {
    FARMER = 'farmer',
    DRIVER = 'driver',
    HOTEL = 'hotel',
}

// ============================
// GeoPoint
// ============================

export interface GeoPoint {
    latitude: number;
    longitude: number;
}

// ============================
// Core Entity Interfaces
// ============================

export interface Hotel {
    id: string;
    name: string;
    kraPin: string;
    location: GeoPoint;
    contactPerson: string;
    phoneNumber: string;
    email: string;
    trustScore: number;
    crisisAllocationWeight: number;
    createdAt: Date;
    updatedAt: Date;
}

export interface Farmer {
    id: string;
    name: string;
    kraPin?: string;
    phoneNumber: string;
    language: Language;
    location: GeoPoint;
    farmClusterId: string;
    trustScore: number;
    responseTimeAvg: number;
    fulfillmentRate: number;
    createdAt: Date;
    updatedAt: Date;
}

export interface Produce {
    id: string;
    name: string;
    category: ProduceCategory;
    unit: ProduceUnit;
    pricePerUnit: number;
    availableQuantity: number;
    farmerId: string;
    harvestDate?: Date;
    expiryDate?: Date;
    qrCode: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface Order {
    id: string;
    hotelId: string;
    farmerId?: string;
    driverId?: string;
    status: OrderStatus;
    items: OrderItem[];
    totalAmount: number;
    deliveryDate: Date;
    deliveryLocation: GeoPoint;
    pickupLocation?: GeoPoint;
    crisisModeActive: boolean;
    paymentStatus: PaymentStatus;
    invoiceId?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface OrderItem {
    id: string;
    orderId: string;
    produceId: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
}

export interface Driver {
    id: string;
    name: string;
    phoneNumber: string;
    vehicleRegistration?: string;
    trustScore: number;
    currentLocation?: GeoPoint;
    completedDeliveries: number;
    lastSyncTimestamp?: Date;
    deviceId: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface TraceabilityRecord {
    id: string;
    orderId: string;
    timestamp: Date;
    event: TraceabilityEvent;
    location: GeoPoint;
    actorId: string;
    actorType: ActorType;
    metadata?: Record<string, unknown>;
    createdAt: Date;
}

export interface FarmCluster {
    id: string;
    name: string;
    centerPoint: GeoPoint;
    radius: number;
    crisisStatus: CrisisStatus;
    lastUpdated: Date;
    createdAt: Date;
}

export interface PaymentTransaction {
    id: string;
    orderId: string;
    amount: number;
    recipientPhone: string;
    mpesaTransactionId?: string;
    status: PaymentStatus;
    attempts: number;
    lastAttemptAt?: Date;
    completedAt?: Date;
    errorMessage?: string;
    createdAt: Date;
}

export interface Invoice {
    id: string;
    orderId: string;
    invoiceNumber: string;
    sellerPin: string;
    sellerName: string;
    buyerPin: string;
    buyerName: string;
    items: InvoiceItem[];
    subtotal: number;
    taxAmount: number;
    totalAmount: number;
    etimsControlSignature?: string;
    pdfUrl?: string;
    createdAt: Date;
}

export interface InvoiceItem {
    id: string;
    invoiceId: string;
    description: string;
    quantity: number;
    unitPrice: number;
    taxRate: number;
    lineTotal: number;
}

export interface TrustEvent {
    id: string;
    entityId: string;
    entityType: ActorType;
    eventType: string;
    onTime?: boolean;
    accepted?: boolean;
    qualityRating?: number;
    responseTime?: number;
    createdAt: Date;
}

// ============================
// Request / Response Types
// ============================

export interface CreateOrderRequest {
    hotelId: string;
    items: { produceId: string; quantity: number }[];
    deliveryDate: string;
    deliveryLocation?: GeoPoint;
}

export interface FarmerResponse {
    farmerId: string;
    orderId: string;
    accepted: boolean;
}

export interface DeliveryMetadata {
    timestamp: Date;
    location: GeoPoint;
    recipientSignature?: string;
    driverId: string;
}

export interface Supply {
    produceId: string;
    farmerId: string;
    quantity: number;
}

export interface Demand {
    hotelId: string;
    produceId: string;
    quantity: number;
}

export interface Allocation {
    hotelId: string;
    allocated: number;
    shortfall?: number;
}

export interface AllocationOverride {
    adminId: string;
    hotelId: string;
    produceId: string;
    newAllocation: number;
    reason: string;
    crisisModeConfirmed?: boolean;
}

export interface JwtPayload {
    userId: string;
    role: UserRole;
    entityId: string; // hotelId, farmerId, or driverId
}

export interface ErrorResponse {
    error: {
        code: string;
        message: string;
        details?: unknown;
        timestamp: string;
        requestId: string;
    };
}
