# Design Document: SokoSync MVP

## Overview

SokoSync is an offline-first, resilience-focused B2B marketplace connecting East African hotels with smallholder farmers. The system architecture prioritizes data integrity and availability in low-connectivity environments through a three-tier design:

1. **Hotel Dashboard (Web)**: React-based SPA for hotel procurement teams
2. **Farmer Interface (SMS/USSD)**: Stateless integration with Africa's Talking API
3. **Boda-Mule App (Flutter)**: Offline-first mobile app with peer-to-peer sync capabilities

The design emphasizes asynchronous operations, eventual consistency, and graceful degradation to ensure the system remains functional even when network connectivity is intermittent or unavailable.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "Hotel Layer"
        HD[Hotel Dashboard - React SPA]
    end
    
    subgraph "Backend Services"
        API[REST API Gateway]
        ORDER[Order Service]
        TRUST[Trust Score Engine]
        ALLOC[Allocation Engine]
        SYNC[Sync Orchestrator]
        PAYMENT[Payment Service]
        INVOICE[Invoice Service]
    end
    
    subgraph "External Integrations"
        AT[Africa's Talking SMS/USSD]
        MPESA[M-PESA API]
        ETIMS[eTIMS/KRA API]
    end
    
    subgraph "Farmer Layer"
        FARMER[Farmers - SMS/USSD]
    end
    
    subgraph "Logistics Layer"
        BMA[Boda-Mule App - Flutter]
        MESH[Boda-Mesh P2P Protocol]
    end
    
    subgraph "Data Layer"
        DB[(PostgreSQL)]
        CACHE[(Redis Cache)]
        QUEUE[Message Queue]
    end
    
    HD --> API
    API --> ORDER
    API --> TRUST
    API --> ALLOC
    ORDER --> DB
    ORDER --> QUEUE
    QUEUE --> AT
    AT --> FARMER
    FARMER --> AT
    AT --> QUEUE
    QUEUE --> ORDER
    
    BMA --> SYNC
    BMA --> MESH
    MESH --> BMA
    SYNC --> DB
    SYNC --> QUEUE
    
    ORDER --> PAYMENT
    PAYMENT --> MPESA
    ORDER --> INVOICE
    INVOICE --> ETIMS
    
    TRUST --> DB
    ALLOC --> DB
    API --> CACHE
```

### Technology Stack

**Frontend:**
- Hotel Dashboard: React 18+ with TypeScript, TanStack Query for data fetching, Mapbox GL for farm cluster visualization
- Boda-Mule App: Flutter 3.x with offline-first architecture (Hive for local storage, Dio for HTTP)

**Backend:**
- API Gateway: Node.js with Express or Fastify
- Services: Microservices architecture with Node.js/TypeScript
- Database: PostgreSQL 15+ with PostGIS extension for geospatial queries
- Cache: Redis 7+ for session management and real-time data
- Message Queue: RabbitMQ or AWS SQS for asynchronous processing

**Integrations:**
- SMS/USSD: Africa's Talking API
- Payments: M-PESA Daraja API (B2B)
- Invoicing: eTIMS API (Kenya Revenue Authority)

**Infrastructure:**
- Hosting: AWS or Azure with multi-region support
- CDN: CloudFront or Azure CDN for static assets
- Monitoring: DataDog or New Relic for APM

## Components and Interfaces

### 1. Hotel Dashboard (Web Application)

**Purpose:** Provide hotel procurement teams with real-time visibility into produce availability, order management, and supply chain resilience.

**Key Components:**

- **Produce Catalog Module**: Displays available produce with filtering by category, trust score, location, and availability
- **Order Management Module**: Handles order creation, tracking, and history
- **Farm Cluster Map**: Interactive map showing farm locations, availability status, and crisis indicators
- **Crisis Mode Controller**: Toggle for activating proportional allocation during supply disruptions
- **Analytics Dashboard**: Displays wealth retention metrics, fulfillment rates, and sustainability reports

**API Endpoints:**

```typescript
// Produce Catalog
GET /api/v1/produce?category={category}&zone={zone}&minTrustScore={score}
Response: { items: Produce[], totalCount: number, filters: FilterOptions }

// Order Placement
POST /api/v1/orders
Body: { hotelId: string, items: OrderItem[], deliveryDate: string }
Response: { orderId: string, status: string, estimatedDelivery: string }

// Farm Cluster Map
GET /api/v1/farms/clusters?bounds={lat1,lng1,lat2,lng2}
Response: { clusters: FarmCluster[], crisisMode: boolean }

// Crisis Mode Toggle
POST /api/v1/crisis-mode
Body: { enabled: boolean, reason: string }
Response: { status: string, affectedOrders: number }

// Analytics
GET /api/v1/analytics/hotel/{hotelId}?period={week|month}
Response: { wealthRetention: number, fulfillmentRate: number, orders: OrderSummary[] }
```

**Performance Requirements:**
- Map rendering: < 2 seconds for 500 markers
- Filter operations: < 500ms response time
- Real-time updates via WebSocket for order status changes

### 2. Farmer Interface (SMS/USSD)

**Purpose:** Enable farmers to receive order notifications and respond without internet connectivity.

**Message Flow:**

```
Order Notification (SMS):
"SokoSync: New order #12345 - 20kg Tomatoes @ KES 80/kg. Total: KES 1,600. 
Deliver to Serena Hotel by 15-Feb 8AM. 
Reply *384*1*12345# to ACCEPT or *384*2*12345# to REJECT"

Acceptance Confirmation (SMS):
"Order #12345 ACCEPTED. Boda driver will collect from your farm on 14-Feb 3PM. 
Payment on delivery. Asante!"

Rejection Acknowledgment (SMS):
"Order #12345 REJECTED. We'll find another supplier. Thank you."
```

**USSD Session Flow:**

```
User dials: *384#
> Welcome to SokoSync
> 1. View Pending Orders
> 2. Order History
> 3. Trust Score
> 4. Language (EN/SW)

User selects: 1
> Pending Orders:
> 1. #12345 - 20kg Tomatoes
> 2. #12346 - 10kg Spinach

User selects: 1
> Order #12345
> 20kg Tomatoes @ KES 80/kg
> Deliver: 15-Feb 8AM
> 1. Accept
> 2. Reject

User selects: 1
> Order ACCEPTED!
> Driver pickup: 14-Feb 3PM
```

**Integration Points:**

```typescript
// Africa's Talking Webhook (Incoming USSD)
POST /webhooks/ussd
Body: { sessionId: string, phoneNumber: string, text: string }
Response: { text: string, continueSession: boolean }

// Africa's Talking Webhook (Incoming SMS)
POST /webhooks/sms
Body: { from: string, text: string, date: string }
Response: { status: "processed" }

// Outgoing SMS (via Africa's Talking API)
POST https://api.africastalking.com/version1/messaging
Body: { username: string, to: string[], message: string }
```

### 3. Boda-Mule App (Flutter Mobile)

**Purpose:** Enable logistics drivers to manage deliveries offline with automatic synchronization.

**Key Features:**

- **Offline Order Queue**: Local storage of assigned deliveries with offline maps
- **QR Code Scanner**: Capture produce package details at pickup
- **Delivery Confirmation**: Record timestamp, location, and signature
- **Boda-Mesh Sync**: Peer-to-peer data exchange via Bluetooth
- **Payment Notifications**: Display pending and completed payouts

**Local Data Schema (Hive):**

```dart
@HiveType(typeId: 0)
class OfflineDelivery {
  @HiveField(0)
  String orderId;
  
  @HiveField(1)
  String farmerId;
  
  @HiveField(2)
  String hotelId;
  
  @HiveField(3)
  List<DeliveryItem> items;
  
  @HiveField(4)
  GeoPoint pickupLocation;
  
  @HiveField(5)
  GeoPoint deliveryLocation;
  
  @HiveField(6)
  DeliveryStatus status; // pending, picked_up, delivered
  
  @HiveField(7)
  DateTime? pickupTimestamp;
  
  @HiveField(8)
  DateTime? deliveryTimestamp;
  
  @HiveField(9)
  String? recipientSignature; // base64 encoded
  
  @HiveField(10)
  bool synced;
  
  @HiveField(11)
  int syncAttempts;
}
```

**Sync Protocol:**

```typescript
// Sync Endpoint
POST /api/v1/sync/deliveries
Body: { 
  driverId: string, 
  deliveries: OfflineDelivery[], 
  lastSyncTimestamp: string,
  deviceId: string
}
Response: { 
  accepted: string[], 
  conflicts: Conflict[], 
  serverUpdates: OfflineDelivery[],
  newSyncTimestamp: string
}

// Conflict Resolution Strategy
interface Conflict {
  orderId: string;
  clientVersion: OfflineDelivery;
  serverVersion: OfflineDelivery;
  resolution: "client_wins" | "server_wins" | "manual_review";
  reason: string;
}
```

**Boda-Mesh P2P Protocol:**

The Boda-Mesh protocol enables drivers to exchange delivery data when they encounter each other in the field, even without internet connectivity.

```dart
// Bluetooth Service Discovery
class BodaMeshService {
  static const String SERVICE_UUID = "550e8400-e29b-41d4-a716-446655440000";
  
  Future<void> startAdvertising() {
    // Advertise device as Boda-Mesh node
  }
  
  Future<List<BodaMeshPeer>> discoverPeers() {
    // Scan for nearby Boda-Mesh nodes
  }
  
  Future<SyncResult> exchangeData(BodaMeshPeer peer) {
    // 1. Handshake with peer
    // 2. Compare sync timestamps
    // 3. Exchange delta updates
    // 4. Validate checksums
    // 5. Update local database
  }
}
```

### 4. Order Service

**Purpose:** Core service managing the order lifecycle from placement to completion.

**State Machine:**

```mermaid
stateDiagram-v2
    [*] --> Pending: Order Created
    Pending --> Assigned: Farmer Assigned
    Assigned --> Accepted: Farmer Accepts
    Assigned --> Reassigning: Farmer Rejects
    Reassigning --> Assigned: New Farmer Found
    Reassigning --> Cancelled: No Farmers Available
    Accepted --> PickedUp: Driver Scans QR
    PickedUp --> InTransit: Driver Departs
    InTransit --> Delivered: Hotel Confirms
    Delivered --> Paid: M-PESA Success
    Paid --> [*]
    
    Accepted --> Cancelled: Timeout
    PickedUp --> Cancelled: Delivery Failed
```

**Key Operations:**

```typescript
interface OrderService {
  // Create new order
  createOrder(request: CreateOrderRequest): Promise<Order>;
  
  // Assign order to farmer based on availability and trust score
  assignToFarmer(orderId: string, farmerId?: string): Promise<Assignment>;
  
  // Handle farmer response (accept/reject)
  processFarmerResponse(orderId: string, response: FarmerResponse): Promise<void>;
  
  // Update order status from Boda-Mule app
  updateDeliveryStatus(orderId: string, status: DeliveryStatus, metadata: DeliveryMetadata): Promise<void>;
  
  // Trigger payment after delivery
  initiatePayment(orderId: string): Promise<PaymentResult>;
  
  // Generate invoice
  generateInvoice(orderId: string): Promise<Invoice>;
}
```

### 5. Trust Score Engine

**Purpose:** Calculate and maintain reputation scores for farmers and drivers.

**Algorithm:**

```typescript
interface TrustScoreEngine {
  calculateFarmerScore(farmerId: string): Promise<number>;
  calculateDriverScore(driverId: string): Promise<number>;
  updateScoreOnEvent(entityId: string, event: TrustEvent): Promise<void>;
}

// Trust Score Calculation
function calculateTrustScore(history: TrustEvent[]): number {
  const weights = {
    onTimeDelivery: 0.4,
    orderAcceptance: 0.2,
    qualityRating: 0.3,
    responseTime: 0.1
  };
  
  const metrics = {
    onTimeRate: history.filter(e => e.type === 'delivery' && e.onTime).length / history.length,
    acceptanceRate: history.filter(e => e.type === 'response' && e.accepted).length / history.length,
    avgQuality: average(history.filter(e => e.qualityRating).map(e => e.qualityRating)),
    avgResponseTime: average(history.filter(e => e.responseTime).map(e => e.responseTime))
  };
  
  const score = 
    metrics.onTimeRate * weights.onTimeDelivery * 100 +
    metrics.acceptanceRate * weights.orderAcceptance * 100 +
    metrics.avgQuality * weights.qualityRating +
    normalizeResponseTime(metrics.avgResponseTime) * weights.responseTime * 100;
  
  return Math.min(100, Math.max(0, score));
}
```

### 6. Allocation Engine

**Purpose:** Manage proportional allocation during crisis mode and optimize farmer selection.

**Crisis Mode Allocation:**

```typescript
interface AllocationEngine {
  // Calculate proportional allocation for all hotels
  calculateProportionalAllocation(availableSupply: Supply[], hotelDemands: Demand[]): Allocation[];
  
  // Select optimal farmer for an order
  selectFarmer(order: Order, availableFarmers: Farmer[]): Farmer;
  
  // Handle admin overrides
  applyManualOverride(override: AllocationOverride): Promise<void>;
}

// Proportional Allocation Algorithm
function allocateProportionally(supply: Supply[], demands: Demand[]): Allocation[] {
  const totalDemand = sum(demands.map(d => d.quantity));
  const totalSupply = sum(supply.map(s => s.quantity));
  
  if (totalSupply >= totalDemand) {
    // Sufficient supply - fulfill all demands
    return demands.map(d => ({ hotelId: d.hotelId, allocated: d.quantity }));
  }
  
  // Insufficient supply - proportional allocation
  const allocationRatio = totalSupply / totalDemand;
  
  return demands.map(d => ({
    hotelId: d.hotelId,
    allocated: Math.floor(d.quantity * allocationRatio),
    shortfall: d.quantity - Math.floor(d.quantity * allocationRatio)
  }));
}
```

### 7. Payment Service

**Purpose:** Handle M-PESA B2B payments with retry logic and reconciliation.

**Payment Flow:**

```typescript
interface PaymentService {
  // Initiate payment to farmer
  initiatePayment(orderId: string, amount: number, recipientPhone: string): Promise<PaymentResult>;
  
  // Handle M-PESA callback
  handleCallback(callbackData: MPESACallback): Promise<void>;
  
  // Retry failed payments
  retryFailedPayment(paymentId: string): Promise<PaymentResult>;
  
  // Calculate wealth retention metric
  calculateWealthRetention(hotelId: string, period: DateRange): Promise<number>;
}

// M-PESA Integration
async function initiatePayment(order: Order): Promise<PaymentResult> {
  const payload = {
    InitiatorName: config.mpesa.initiator,
    SecurityCredential: config.mpesa.credential,
    CommandID: "BusinessPayment",
    Amount: order.totalAmount,
    PartyA: config.mpesa.shortcode,
    PartyB: order.farmer.phoneNumber,
    Remarks: `Payment for order ${order.id}`,
    QueueTimeOutURL: `${config.baseUrl}/webhooks/mpesa/timeout`,
    ResultURL: `${config.baseUrl}/webhooks/mpesa/result`,
    Occasion: order.id
  };
  
  const response = await axios.post(
    "https://api.safaricom.co.ke/mpesa/b2b/v1/paymentrequest",
    payload,
    { headers: { Authorization: `Bearer ${await getAccessToken()}` } }
  );
  
  return {
    transactionId: response.data.ConversationID,
    status: "pending",
    orderId: order.id
  };
}
```

### 8. Invoice Service

**Purpose:** Generate eTIMS-compliant invoices for tax compliance.

**Invoice Generation:**

```typescript
interface InvoiceService {
  // Generate invoice for completed order
  generateInvoice(orderId: string): Promise<Invoice>;
  
  // Submit to eTIMS
  submitToETIMS(invoice: Invoice): Promise<ETIMSResponse>;
  
  // Generate PDF
  generatePDF(invoiceId: string): Promise<Buffer>;
}

// eTIMS Invoice Structure
interface ETIMSInvoice {
  invoiceNumber: string;
  invoiceDate: string;
  sellerPIN: string; // Farmer KRA PIN
  sellerName: string;
  buyerPIN: string; // Hotel KRA PIN
  buyerName: string;
  items: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    taxRate: number; // 16% VAT
    totalAmount: number;
  }>;
  totalBeforeTax: number;
  totalTax: number;
  totalAmount: number;
  controlUnitSignature?: string; // Received from eTIMS
}
```

## Data Models

### Core Entities

```typescript
// Hotel
interface Hotel {
  id: string;
  name: string;
  kraPin: string;
  location: GeoPoint;
  contactPerson: string;
  phoneNumber: string;
  email: string;
  trustScore: number;
  orderHistory: OrderSummary[];
  crisisAllocationWeight: number; // Based on historical orders
  createdAt: Date;
  updatedAt: Date;
}

// Farmer
interface Farmer {
  id: string;
  name: string;
  kraPin?: string;
  phoneNumber: string; // M-PESA registered
  language: "en" | "sw";
  location: GeoPoint;
  farmClusterId: string;
  trustScore: number;
  availableProduce: ProduceInventory[];
  responseTimeAvg: number; // seconds
  fulfillmentRate: number; // percentage
  createdAt: Date;
  updatedAt: Date;
}

// Produce
interface Produce {
  id: string;
  name: string;
  category: "vegetables" | "fruits" | "herbs" | "dairy" | "eggs";
  unit: "kg" | "piece" | "liter";
  pricePerUnit: number;
  availableQuantity: number;
  farmerId: string;
  harvestDate?: Date;
  expiryDate?: Date;
  qrCode: string; // Generated unique code
  createdAt: Date;
  updatedAt: Date;
}

// Order
interface Order {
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
  traceability: TraceabilityRecord[];
  paymentStatus: PaymentStatus;
  invoiceId?: string;
  createdAt: Date;
  updatedAt: Date;
}

enum OrderStatus {
  PENDING = "pending",
  ASSIGNED = "assigned",
  ACCEPTED = "accepted",
  REJECTED = "rejected",
  REASSIGNING = "reassigning",
  PICKED_UP = "picked_up",
  IN_TRANSIT = "in_transit",
  DELIVERED = "delivered",
  PAID = "paid",
  CANCELLED = "cancelled"
}

interface OrderItem {
  produceId: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

// Driver (Boda-Mule)
interface Driver {
  id: string;
  name: string;
  phoneNumber: string;
  vehicleRegistration: string;
  trustScore: number;
  currentLocation?: GeoPoint;
  activeDeliveries: string[]; // Order IDs
  completedDeliveries: number;
  lastSyncTimestamp: Date;
  deviceId: string;
  createdAt: Date;
  updatedAt: Date;
}

// Traceability Record
interface TraceabilityRecord {
  timestamp: Date;
  event: "harvested" | "packaged" | "picked_up" | "in_transit" | "delivered";
  location: GeoPoint;
  actorId: string; // Farmer, Driver, or Hotel ID
  actorType: "farmer" | "driver" | "hotel";
  metadata?: Record<string, any>;
}

// Farm Cluster
interface FarmCluster {
  id: string;
  name: string;
  centerPoint: GeoPoint;
  radius: number; // meters
  farmerIds: string[];
  totalAvailableSupply: Record<string, number>; // produceId -> quantity
  crisisStatus: "normal" | "warning" | "critical";
  lastUpdated: Date;
}

// Payment Transaction
interface PaymentTransaction {
  id: string;
  orderId: string;
  amount: number;
  recipientPhone: string;
  mpesaTransactionId?: string;
  status: "pending" | "success" | "failed" | "retrying";
  attempts: number;
  lastAttemptAt?: Date;
  completedAt?: Date;
  errorMessage?: string;
  createdAt: Date;
}

// Invoice
interface Invoice {
  id: string;
  orderId: string;
  invoiceNumber: string;
  sellerPIN: string;
  sellerName: string;
  buyerPIN: string;
  buyerName: string;
  items: InvoiceItem[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  etimsControlSignature?: string;
  pdfUrl?: string;
  createdAt: Date;
}

interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  lineTotal: number;
}
```

### Database Schema (PostgreSQL)

```sql
-- Enable PostGIS for geospatial queries
CREATE EXTENSION IF NOT EXISTS postgis;

-- Hotels table
CREATE TABLE hotels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  kra_pin VARCHAR(20) NOT NULL,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  contact_person VARCHAR(255),
  phone_number VARCHAR(20) NOT NULL,
  email VARCHAR(255),
  trust_score DECIMAL(5,2) DEFAULT 50.00,
  crisis_allocation_weight DECIMAL(5,2) DEFAULT 1.00,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Farmers table
CREATE TABLE farmers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  kra_pin VARCHAR(20),
  phone_number VARCHAR(20) NOT NULL UNIQUE,
  language VARCHAR(2) DEFAULT 'en',
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  farm_cluster_id UUID,
  trust_score DECIMAL(5,2) DEFAULT 50.00,
  response_time_avg INTEGER DEFAULT 0,
  fulfillment_rate DECIMAL(5,2) DEFAULT 0.00,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Produce table
CREATE TABLE produce (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  category VARCHAR(50) NOT NULL,
  unit VARCHAR(20) NOT NULL,
  price_per_unit DECIMAL(10,2) NOT NULL,
  available_quantity DECIMAL(10,2) NOT NULL,
  farmer_id UUID REFERENCES farmers(id),
  harvest_date DATE,
  expiry_date DATE,
  qr_code VARCHAR(255) UNIQUE NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Orders table
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID REFERENCES hotels(id) NOT NULL,
  farmer_id UUID REFERENCES farmers(id),
  driver_id UUID REFERENCES drivers(id),
  status VARCHAR(50) NOT NULL,
  total_amount DECIMAL(10,2) NOT NULL,
  delivery_date TIMESTAMP NOT NULL,
  delivery_location GEOGRAPHY(POINT, 4326) NOT NULL,
  pickup_location GEOGRAPHY(POINT, 4326),
  crisis_mode_active BOOLEAN DEFAULT FALSE,
  payment_status VARCHAR(50) DEFAULT 'pending',
  invoice_id UUID,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Order Items table
CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  produce_id UUID REFERENCES produce(id),
  quantity DECIMAL(10,2) NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  subtotal DECIMAL(10,2) NOT NULL
);

-- Drivers table
CREATE TABLE drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  phone_number VARCHAR(20) NOT NULL UNIQUE,
  vehicle_registration VARCHAR(50),
  trust_score DECIMAL(5,2) DEFAULT 50.00,
  current_location GEOGRAPHY(POINT, 4326),
  completed_deliveries INTEGER DEFAULT 0,
  last_sync_timestamp TIMESTAMP,
  device_id VARCHAR(255) UNIQUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Traceability Records table
CREATE TABLE traceability_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  timestamp TIMESTAMP NOT NULL,
  event VARCHAR(50) NOT NULL,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  actor_id UUID NOT NULL,
  actor_type VARCHAR(20) NOT NULL,
  metadata JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Farm Clusters table
CREATE TABLE farm_clusters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  center_point GEOGRAPHY(POINT, 4326) NOT NULL,
  radius INTEGER NOT NULL,
  crisis_status VARCHAR(20) DEFAULT 'normal',
  last_updated TIMESTAMP DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Payment Transactions table
CREATE TABLE payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  recipient_phone VARCHAR(20) NOT NULL,
  mpesa_transaction_id VARCHAR(255),
  status VARCHAR(50) NOT NULL,
  attempts INTEGER DEFAULT 0,
  last_attempt_at TIMESTAMP,
  completed_at TIMESTAMP,
  error_message TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Invoices table
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) NOT NULL,
  invoice_number VARCHAR(50) UNIQUE NOT NULL,
  seller_pin VARCHAR(20) NOT NULL,
  seller_name VARCHAR(255) NOT NULL,
  buyer_pin VARCHAR(20) NOT NULL,
  buyer_name VARCHAR(255) NOT NULL,
  subtotal DECIMAL(10,2) NOT NULL,
  tax_amount DECIMAL(10,2) NOT NULL,
  total_amount DECIMAL(10,2) NOT NULL,
  etims_control_signature TEXT,
  pdf_url TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Invoice Items table
CREATE TABLE invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE,
  description VARCHAR(255) NOT NULL,
  quantity DECIMAL(10,2) NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  tax_rate DECIMAL(5,2) NOT NULL,
  line_total DECIMAL(10,2) NOT NULL
);

-- Trust Events table (for score calculation)
CREATE TABLE trust_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id UUID NOT NULL,
  entity_type VARCHAR(20) NOT NULL,
  event_type VARCHAR(50) NOT NULL,
  on_time BOOLEAN,
  accepted BOOLEAN,
  quality_rating DECIMAL(3,2),
  response_time INTEGER,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_orders_hotel_id ON orders(hotel_id);
CREATE INDEX idx_orders_farmer_id ON orders(farmer_id);
CREATE INDEX idx_orders_driver_id ON orders(driver_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_delivery_date ON orders(delivery_date);
CREATE INDEX idx_produce_farmer_id ON produce(farmer_id);
CREATE INDEX idx_produce_category ON produce(category);
CREATE INDEX idx_farmers_phone ON farmers(phone_number);
CREATE INDEX idx_drivers_device_id ON drivers(device_id);
CREATE INDEX idx_traceability_order_id ON traceability_records(order_id);
CREATE INDEX idx_trust_events_entity ON trust_events(entity_id, entity_type);

-- Geospatial indexes
CREATE INDEX idx_hotels_location ON hotels USING GIST(location);
CREATE INDEX idx_farmers_location ON farmers USING GIST(location);
CREATE INDEX idx_farm_clusters_center ON farm_clusters USING GIST(center_point);
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Crisis Mode Proportional Allocation

*For any* set of hotels and available supply during crisis mode, no single hotel should receive more than their proportional share based on historical order patterns, and the sum of all allocations should not exceed total available supply.

**Validates: Requirements 1.2, 1.5**

### Property 2: Supply Alert Generation

*For any* produce category, when available quantity falls below the defined threshold, the system should generate a supply alert that is visible on the Hotel Dashboard.

**Validates: Requirements 1.3**

### Property 3: Farm Cluster Availability Display

*For any* farm cluster query with geographic bounds, the response should include availability status for all clusters within those bounds.

**Validates: Requirements 1.4**

### Property 4: Order Inventory Validation

*For any* order placement request, if the requested quantity exceeds available inventory, the order should be rejected; otherwise, an order confirmation should be generated.

**Validates: Requirements 2.2**

### Property 5: Produce Listing Completeness

*For any* produce listing response, each item should include pricing, quantity, farmer trust score, estimated delivery time, and location cluster information.

**Validates: Requirements 2.1, 2.3**

### Property 6: Produce Filtering Correctness

*For any* filter criteria (category, availability, trust score, delivery zone), all returned produce items should match the specified criteria, and no matching items should be excluded.

**Validates: Requirements 2.4**

### Property 7: Order Persistence and Notification

*For any* successfully placed order, the order data should be persisted in the database and a farmer notification should be initiated.

**Validates: Requirements 2.5**

### Property 8: SMS Notification Content Completeness

*For any* order assigned to a farmer, the SMS notification should include order ID, produce details, quantity, price, total amount, delivery location, delivery date, and response codes in the farmer's preferred language.

**Validates: Requirements 3.1, 3.4, 14.1, 14.4**

### Property 9: Farmer Acceptance State Transition

*For any* order in "assigned" status, when a farmer sends an acceptance code, the order status should transition to "accepted" and a hotel notification should be sent.

**Validates: Requirements 3.2**

### Property 10: Farmer Rejection Reassignment

*For any* order in "assigned" status, when a farmer sends a rejection code, the order should be reassigned to another available farmer in the same cluster.

**Validates: Requirements 3.3**

### Property 11: Trust Score Bounds Invariant

*For any* sequence of trust events (fulfillments, rejections, deliveries), the calculated trust score for farmers and drivers should always remain between 0 and 100 inclusive.

**Validates: Requirements 4.4**

### Property 12: Trust Score Impact Direction

*For any* farmer or driver, successful fulfillments and on-time deliveries should increase or maintain their trust score, while rejections and failures should decrease or maintain their trust score.

**Validates: Requirements 4.1, 4.2, 4.3**

### Property 13: Offline QR Scan Local Storage

*For any* QR code scanned while the Boda-Mule app is offline, the order details should be stored in local storage and marked as unsynced.

**Validates: Requirements 5.1, 5.2**

### Property 14: Offline Delivery Data Completeness

*For any* delivery completed offline, the local record should include timestamp, location, recipient signature, and all order details.

**Validates: Requirements 5.5**

### Property 15: Automatic Sync on Connectivity

*For any* offline data stored in the Boda-Mule app, when network connectivity is restored, the data should be automatically synchronized with the backend.

**Validates: Requirements 5.3**

### Property 16: Sync Conflict Resolution

*For any* conflicting data between offline client and server during synchronization, the system should resolve conflicts using last-write-wins based on timestamp validation, and no data should be lost.

**Validates: Requirements 6.3, 12.1, 12.2**

### Property 17: Sync Data Integrity

*For any* data synchronized from the Boda-Mule app, checksums should be validated before and after synchronization to ensure data integrity.

**Validates: Requirements 12.3**

### Property 18: Sync Failure Retry Queue

*For any* failed synchronization attempt, the data should be queued for retry and the driver should be notified of pending sync operations.

**Validates: Requirements 12.4**

### Property 19: Delivery Confirmation Payment Trigger

*For any* order in "delivered" status, when the hotel confirms delivery, an M-PESA payment should be initiated to the farmer's registered phone number.

**Validates: Requirements 7.1**

### Property 20: Payment Success Notifications

*For any* successful M-PESA payment, SMS confirmations should be sent to both the farmer and the hotel.

**Validates: Requirements 7.2**

### Property 21: Payment Retry Logic

*For any* failed M-PESA payment, the system should retry up to 3 times with exponential backoff before marking the payment as permanently failed.

**Validates: Requirements 7.3**

### Property 22: Payment Success State Update

*For any* successful payment, the order status should be updated to "paid" and the M-PESA transaction ID should be recorded.

**Validates: Requirements 7.4**

### Property 23: eTIMS Invoice Completeness

*For any* completed order, the generated invoice should include all required KRA fields: seller PIN, buyer PIN, item details, tax breakdown, invoice serial number, and eTIMS control signature.

**Validates: Requirements 8.1, 8.2, 8.3**

### Property 24: Invoice Audit Trail

*For any* generated invoice, a record should be maintained in the audit trail with timestamp, order ID, and invoice number.

**Validates: Requirements 8.5**

### Property 25: PII Masking in Logs

*For any* log entry or error message, personally identifiable information (phone numbers, names, addresses, KRA PINs) should be masked or excluded.

**Validates: Requirements 10.2**

### Property 26: Data Deletion Completeness

*For any* user data deletion request, all personal data should be removed while anonymized transaction records are retained.

**Validates: Requirements 10.3**

### Property 27: Role-Based Access Control

*For any* API request, users should only be able to access resources and perform actions appropriate to their role (hotel staff, farmer, driver, administrator).

**Validates: Requirements 10.4**

### Property 28: Audit Log Creation

*For any* data access or modification operation, an audit log entry should be created with timestamp, user ID, action type, and affected resources.

**Validates: Requirements 10.5**

### Property 29: QR Code Uniqueness and Traceability

*For any* produce package, the generated QR code should be unique and contain farm origin, harvest date, and farmer identity.

**Validates: Requirements 11.1**

### Property 30: Traceability Record Chain

*For any* delivered order, the traceability history should include records for packaging (farmer), pickup (driver), and delivery (hotel) with timestamps and locations.

**Validates: Requirements 11.2, 11.3, 11.4**

### Property 31: Admin Override Audit Logging

*For any* allocation override performed by an administrator, an audit log should be created with timestamp, reason, admin identity, and affected orders.

**Validates: Requirements 13.2**

### Property 32: Admin Override Notifications

*For any* applied allocation override, notifications should be sent to all affected hotels and farmers via their respective interfaces.

**Validates: Requirements 13.3**

### Property 33: Override Validation

*For any* allocation override, the system should validate that the override does not violate minimum allocation thresholds for any hotel.

**Validates: Requirements 13.4**

### Property 34: Crisis Mode Override Confirmation

*For any* allocation override attempted during crisis mode, additional confirmation should be required before the override is applied.

**Validates: Requirements 13.5**

### Property 35: Multi-Language Message Support

*For any* SMS or USSD message sent to farmers or drivers, the message should be available in both English and Swahili, and the recipient's preferred language should be used.

**Validates: Requirements 14.1, 14.2, 14.4**

### Property 36: Analytics Calculation Accuracy

*For any* hotel analytics request, the calculated metrics (wealth retention, fulfillment rate, average delivery time, trust score distribution) should accurately reflect the underlying order data for the specified period.

**Validates: Requirements 15.1, 15.2, 15.3**

### Property 37: Carbon Footprint Calculation

*For any* set of deliveries, the carbon footprint estimate should be calculated based on delivery distances and volumes using a consistent formula.

**Validates: Requirements 15.5**

## Error Handling

### Error Categories

**1. Network Errors**
- Offline operation in Boda-Mule app: Queue operations locally, sync when connectivity restored
- API timeout: Retry with exponential backoff (max 3 attempts)
- External service unavailable (M-PESA, eTIMS, Africa's Talking): Queue for retry, notify administrators

**2. Data Validation Errors**
- Invalid order quantity: Return 400 error with specific validation message
- Insufficient inventory: Return 409 conflict with available quantity
- Invalid phone number format: Return 400 error with format requirements
- Missing required fields: Return 400 error listing missing fields

**3. Business Logic Errors**
- Order assignment to unavailable farmer: Automatically reassign to next available farmer
- Payment failure: Retry up to 3 times, then mark for manual review
- Allocation override violating thresholds: Reject override with explanation
- QR code already scanned: Return 409 conflict with existing scan details

**4. Authentication/Authorization Errors**
- Invalid credentials: Return 401 unauthorized
- Insufficient permissions: Return 403 forbidden with required role
- Expired session: Return 401 with refresh token instructions

**5. External Integration Errors**
- M-PESA API error: Log error, queue for retry, notify farmer of delay
- eTIMS API error: Log error, generate invoice without signature, retry submission
- Africa's Talking SMS failure: Queue for retry, log failure for monitoring

### Error Response Format

```typescript
interface ErrorResponse {
  error: {
    code: string; // Machine-readable error code
    message: string; // Human-readable error message
    details?: any; // Additional context
    timestamp: string;
    requestId: string; // For tracing
  };
}

// Example
{
  "error": {
    "code": "INSUFFICIENT_INVENTORY",
    "message": "Requested quantity (50kg) exceeds available inventory (30kg)",
    "details": {
      "requested": 50,
      "available": 30,
      "produceId": "abc-123"
    },
    "timestamp": "2024-02-15T10:30:00Z",
    "requestId": "req-xyz-789"
  }
}
```

### Retry Strategies

**Exponential Backoff:**
```typescript
function calculateBackoff(attempt: number): number {
  const baseDelay = 1000; // 1 second
  const maxDelay = 30000; // 30 seconds
  return Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
}
```

**Circuit Breaker Pattern:**
- After 5 consecutive failures to external service, open circuit for 60 seconds
- During open circuit, fail fast without attempting requests
- After timeout, attempt single request (half-open state)
- If successful, close circuit; if failed, reopen circuit

### Graceful Degradation

**Offline Mode (Boda-Mule App):**
- All features remain functional with local data
- Sync indicator shows pending operations
- User can continue working without interruption

**External Service Unavailable:**
- M-PESA down: Queue payments, notify users of delay
- eTIMS down: Generate invoices without signature, retry submission later
- SMS service down: Store notifications, send when service restored

**Database Connection Issues:**
- Use Redis cache for read operations
- Queue write operations for retry
- Return cached data with staleness indicator

## Testing Strategy

### Dual Testing Approach

SokoSync requires both unit testing and property-based testing to ensure comprehensive coverage:

**Unit Tests** focus on:
- Specific examples and edge cases
- Integration points between components
- Error conditions and boundary cases
- External API mocking and contract testing

**Property-Based Tests** focus on:
- Universal properties that hold for all inputs
- Comprehensive input coverage through randomization
- Invariants that must always be maintained
- State machine transitions

Together, these approaches provide comprehensive coverage where unit tests catch concrete bugs and property tests verify general correctness.

### Property-Based Testing Configuration

**Framework Selection:**
- TypeScript/Node.js backend: **fast-check** library
- Flutter/Dart mobile app: **test** package with custom property test helpers

**Test Configuration:**
- Minimum 100 iterations per property test (due to randomization)
- Each property test must reference its design document property
- Tag format: `Feature: sokosync-mvp, Property {number}: {property_text}`
- Each correctness property must be implemented by a single property-based test

**Example Property Test (TypeScript with fast-check):**

```typescript
import fc from 'fast-check';

describe('Feature: sokosync-mvp, Property 1: Crisis Mode Proportional Allocation', () => {
  it('should allocate proportionally without any hotel exceeding their share', () => {
    fc.assert(
      fc.property(
        fc.array(hotelArbitrary(), { minLength: 2, maxLength: 10 }),
        fc.array(supplyArbitrary(), { minLength: 1, maxLength: 20 }),
        (hotels, supply) => {
          const allocations = allocateProportionally(supply, hotels);
          const totalSupply = sum(supply.map(s => s.quantity));
          const totalAllocated = sum(allocations.map(a => a.allocated));
          
          // Total allocated should not exceed total supply
          expect(totalAllocated).toBeLessThanOrEqual(totalSupply);
          
          // No hotel should receive more than proportional share
          const totalDemand = sum(hotels.map(h => h.demand));
          allocations.forEach(allocation => {
            const hotel = hotels.find(h => h.id === allocation.hotelId);
            const maxShare = (hotel.demand / totalDemand) * totalSupply;
            expect(allocation.allocated).toBeLessThanOrEqual(maxShare * 1.01); // 1% tolerance
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Unit Testing Strategy

**Backend Services:**
- Test each service method with specific inputs
- Mock external dependencies (M-PESA, eTIMS, Africa's Talking)
- Test error handling and retry logic
- Test database transactions and rollbacks

**API Endpoints:**
- Test request validation
- Test authentication and authorization
- Test response formats
- Test error responses

**Flutter App:**
- Test widget rendering
- Test offline storage operations
- Test sync logic
- Test QR code scanning
- Test state management

**Coverage Targets:**
- Backend services: 80% code coverage
- API endpoints: 90% code coverage
- Flutter app: 70% code coverage (UI excluded)

### Integration Testing

**End-to-End Flows:**
1. Order placement → Farmer notification → Acceptance → Driver pickup → Delivery → Payment
2. Crisis mode activation → Allocation recalculation → Hotel notifications
3. Offline delivery → Sync → Payment trigger → Invoice generation

**External Integration Tests:**
- Mock M-PESA API responses
- Mock eTIMS API responses
- Mock Africa's Talking webhooks
- Test webhook handling and callbacks

### Performance Testing

**Load Testing:**
- Simulate 100 concurrent hotel users browsing produce
- Simulate 500 farmers responding to orders simultaneously
- Simulate 50 drivers syncing offline data concurrently

**Latency Testing:**
- Measure dashboard map rendering time (target: < 2 seconds)
- Measure filter response time (target: < 500ms)
- Measure Golden Thread loop time (target: < 10 seconds)

**Stress Testing:**
- Test system behavior under crisis mode with limited supply
- Test sync performance with large offline datasets
- Test payment retry logic under high failure rates

### Security Testing

**Penetration Testing:**
- Test authentication bypass attempts
- Test authorization escalation attempts
- Test SQL injection vulnerabilities
- Test XSS vulnerabilities in dashboard

**Data Protection Testing:**
- Verify PII masking in logs
- Verify encryption at rest and in transit
- Verify data deletion completeness
- Verify audit log integrity

### Monitoring and Observability

**Metrics to Track:**
- Order fulfillment rate
- Average delivery time
- Trust score distributions
- Payment success rate
- Sync success rate
- API latency (p50, p95, p99)
- Error rates by category

**Alerts:**
- Payment failure rate > 5%
- Sync failure rate > 1%
- API latency p95 > 3 seconds
- Crisis mode activation
- External service unavailability

**Logging:**
- Structured JSON logs
- Request/response logging with PII masking
- Error stack traces
- Audit trail for compliance

