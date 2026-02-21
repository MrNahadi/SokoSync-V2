# SokoSync Backend API

The backend is a RESTful API server built with Express and TypeScript that serves as the central hub connecting the hotel dashboard, farmer SMS/USSD interface, Boda-Mule mobile app, and external payment/tax systems.

---

## Table of Contents

- [Architecture](#architecture)
- [Service Layer](#service-layer)
- [Database Schema](#database-schema)
- [API Routes](#api-routes)
- [Middleware Pipeline](#middleware-pipeline)
- [Development](#development)
- [Testing](#testing)
- [Configuration](#configuration)

---

## Architecture

The backend follows a layered architecture: incoming requests pass through middleware (auth, audit, metrics), are routed to Express handlers, which delegate to domain services, and those services interact with the database through Prisma ORM.

```mermaid
graph TD
    REQ["Incoming Request"] --> HELMET["Helmet<br/>(Security Headers)"]
    HELMET --> CORS["CORS"]
    CORS --> PARSE["Body Parser<br/>(JSON, 10MB limit)"]
    PARSE --> LOG["Morgan Logger"]
    LOG --> RID["Request ID Injection"]
    RID --> AUDIT["Audit Middleware"]
    AUDIT --> METRICS["Metrics Middleware"]

    METRICS --> ROUTES["Route Handlers"]

    ROUTES --> AUTH_R["Auth Routes<br/>/api/v1/auth"]
    ROUTES --> PROD_R["Produce Routes<br/>/api/v1/produce"]
    ROUTES --> ORD_R["Order Routes<br/>/api/v1/orders"]
    ROUTES --> CRISIS_R["Crisis Routes<br/>/api/v1/crisis-mode"]
    ROUTES --> ANAL_R["Analytics Routes<br/>/api/v1/analytics"]
    ROUTES --> FARM_R["Farmer Routes<br/>/api/v1/farmers"]
    ROUTES --> DRV_R["Driver Routes<br/>/api/v1/drivers"]
    ROUTES --> INV_R["Invoice Routes<br/>/api/v1/invoices"]
    ROUTES --> TRACE_R["Traceability Routes<br/>/api/v1/traceability"]
    ROUTES --> ADMIN_R["Admin Routes<br/>/api/v1/admin"]
    ROUTES --> HOOK_R["Webhook Routes<br/>/webhooks"]

    AUTH_R --> SERVICES["Service Layer"]
    PROD_R --> SERVICES
    ORD_R --> SERVICES
    CRISIS_R --> SERVICES
    ANAL_R --> SERVICES
    FARM_R --> SERVICES
    DRV_R --> SERVICES
    INV_R --> SERVICES
    TRACE_R --> SERVICES
    ADMIN_R --> SERVICES
    HOOK_R --> SERVICES

    SERVICES --> PRISMA["Prisma ORM"]
    SERVICES --> REDIS["Redis Cache"]
    PRISMA --> DB[("PostgreSQL")]

    ROUTES --> ERR["Error Handler<br/>(Global Catch)"]
```

This diagram shows the full request lifecycle. Every request passes through security hardening (Helmet), CORS validation, body parsing, structured logging, request ID tagging, audit logging, and metrics collection before reaching route handlers. Route handlers delegate to the service layer, which encapsulates all business logic. The global error handler at the bottom catches any unhandled exceptions and returns structured error responses.

---

## Service Layer

The service layer contains 14 domain services, each responsible for a bounded context within the system.

```mermaid
graph LR
    subgraph "Core Domain"
        OS["Order Service<br/>Order lifecycle management"]
        TS["Trust Score Service<br/>Reputation calculations"]
        AS["Allocation Service<br/>Crisis mode proportional allocation"]
    end

    subgraph "Communication"
        FIS["Farmer Interface Service<br/>SMS/USSD via Africa's Talking"]
        NS["Notification Service<br/>Multi-channel notifications"]
    end

    subgraph "Financial"
        PS["Payment Service<br/>M-PESA B2B payments"]
        IS["Invoice Service<br/>eTIMS-compliant invoicing"]
    end

    subgraph "Governance"
        AUS["Audit Service<br/>Data access logging"]
        OVS["Override Service<br/>Admin allocation overrides"]
        DDS["Data Deletion Service<br/>GDPR/KDPA compliance"]
    end

    subgraph "Observability"
        MS["Metrics Service<br/>Request and business metrics"]
        ALS["Alert Service<br/>Threshold-based alerting"]
        ANS["Analytics Service<br/>Dashboards and reporting"]
    end

    subgraph "Supply Chain"
        TRS["Traceability Service<br/>Farm-to-fork chain of custody"]
    end

    OS --> TS
    OS --> FIS
    OS --> PS
    OS --> IS
    OS --> TRS
    AS --> OS
```

This diagram maps out the relationships between services. The Order Service is the central coordinator -- it triggers trust score updates on state changes, sends farmer notifications through the Farmer Interface Service, initiates payments through the Payment Service, generates invoices, and records traceability events. The Allocation Service feeds into the Order Service during crisis mode to apply proportional rules.

### Service Details

| Service | File | Responsibility |
|---|---|---|
| Order Service | `orderService.ts` | Full order lifecycle, state transitions, farmer assignment |
| Trust Score Service | `trustScoreService.ts` | Weighted reputation scoring (on-time, quality, acceptance, response) |
| Allocation Service | `allocationService.ts` | Proportional crisis allocation and farmer selection |
| Payment Service | `paymentService.ts` | M-PESA B2B integration with retry and reconciliation |
| Invoice Service | `invoiceService.ts` | eTIMS-compliant invoice generation and submission |
| Farmer Interface Service | `farmerInterfaceService.ts` | SMS/USSD session management via Africa's Talking |
| Analytics Service | `analyticsService.ts` | Wealth retention, fulfillment rates, carbon metrics |
| Traceability Service | `traceabilityService.ts` | QR code-linked chain of custody records |
| Notification Service | `notificationService.ts` | Dispatching notifications across channels |
| Alert Service | `alertService.ts` | Threshold monitoring and alert generation |
| Metrics Service | `metricsService.ts` | Request latency, error rates, business KPIs |
| Audit Service | `auditService.ts` | Immutable logging of data access and mutations |
| Override Service | `overrideService.ts` | Admin allocation overrides with approval workflow |
| Data Deletion Service | `dataDeletionService.ts` | PII deletion per Kenya Data Protection Act |

---

## Database Schema

The Prisma schema defines 14 models covering the full domain.

```mermaid
erDiagram
    User ||--o{ AuditLog : "creates"
    Hotel ||--o{ Order : "places"
    Farmer ||--o{ Produce : "grows"
    Farmer ||--o{ Order : "fulfills"
    FarmCluster ||--o{ Farmer : "contains"
    Driver ||--o{ Order : "delivers"
    Order ||--o{ OrderItem : "contains"
    Order ||--o{ TraceabilityRecord : "tracked by"
    Order ||--o{ PaymentTransaction : "paid via"
    Order ||--|| Invoice : "invoiced as"
    Invoice ||--o{ InvoiceItem : "itemizes"
    Produce ||--o{ OrderItem : "sold as"

    Hotel {
        uuid id PK
        string name
        string kra_pin
        float trust_score
        float crisis_allocation_weight
    }

    Farmer {
        uuid id PK
        string name
        string phone_number UK
        float trust_score
        float fulfillment_rate
    }

    Order {
        uuid id PK
        uuid hotel_id FK
        uuid farmer_id FK
        uuid driver_id FK
        string status
        float total_amount
        boolean crisis_mode_active
    }

    Produce {
        uuid id PK
        string name
        string category
        float price_per_unit
        float available_quantity
        string qr_code UK
    }

    Driver {
        uuid id PK
        string name
        string phone_number UK
        float trust_score
        string device_id UK
    }
```

This entity-relationship diagram shows the core data model. Hotels place Orders, which are fulfilled by Farmers and delivered by Drivers. Each Order has OrderItems linked to Produce entries. TraceabilityRecords capture the chain of custody at each stage, and PaymentTransactions track M-PESA disbursements. The trust score on Hotels, Farmers, and Drivers is continuously updated by the Trust Score Service based on fulfillment events.

---

## API Routes

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/auth/register` | Register a new user |
| POST | `/api/v1/auth/login` | Authenticate and receive JWT |

### Produce Catalog

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/produce` | Browse available produce (filterable) |
| GET | `/api/v1/produce/:id` | Get produce details |
| POST | `/api/v1/produce` | List new produce (farmer) |

### Orders

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/orders` | Place a new order |
| GET | `/api/v1/orders` | List orders (filtered by role) |
| GET | `/api/v1/orders/:id` | Get order details |
| PATCH | `/api/v1/orders/:id/status` | Update order status |

### Crisis Mode

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/crisis-mode/status` | Get current crisis mode state |
| POST | `/api/v1/crisis-mode/toggle` | Activate/deactivate crisis mode |

### Analytics

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/analytics/dashboard` | Dashboard summary metrics |
| GET | `/api/v1/analytics/wealth-retention` | Wealth retention calculations |

### System

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Health check (no auth) |
| GET | `/metrics` | Prometheus-style metrics (no auth) |
| GET | `/alerts` | Active system alerts (no auth) |

### Webhooks (no auth)

| Method | Endpoint | Description |
|---|---|---|
| POST | `/webhooks/sms` | Africa's Talking SMS callback |
| POST | `/webhooks/ussd` | Africa's Talking USSD callback |
| POST | `/webhooks/mpesa/result` | M-PESA payment result callback |
| POST | `/webhooks/mpesa/timeout` | M-PESA timeout callback |

---

## Middleware Pipeline

Requests pass through middleware in this order:

1. **Helmet** -- Sets security-related HTTP headers (CSP, HSTS, X-Frame-Options)
2. **CORS** -- Restricts origins to `localhost:5173` in development, `dashboard.sokosync.com` in production
3. **Body Parser** -- Parses JSON payloads up to 10MB
4. **Morgan** -- HTTP request logging (`dev` format locally, `combined` in production)
5. **Request ID** -- Injects a unique 12-character ID into each request for tracing
6. **Audit Middleware** -- Logs data-modifying requests (POST, PUT, PATCH, DELETE) to the audit trail
7. **Metrics Middleware** -- Records request latency and counts for monitoring
8. **Error Handler** -- Catches unhandled errors and returns structured JSON responses

---

## Development

### Prerequisites

- Node.js >= 18.0.0
- Docker (for PostgreSQL, Redis, RabbitMQ)

### Setup

```bash
# From the monorepo root
docker compose up -d
npm install
cd backend
npx prisma generate
npx prisma db push
npm run prisma:seed
```

### Running

```bash
# From monorepo root
npm run backend:dev

# Or from backend directory
npm run dev
```

The server starts on `http://localhost:3000` with hot reload via `ts-node-dev`.

### Prisma Commands

| Command | Description |
|---|---|
| `npm run prisma:generate` | Regenerate Prisma client after schema changes |
| `npm run prisma:push` | Push schema changes to the database |
| `npm run prisma:seed` | Seed the database with development data |
| `npm run prisma:studio` | Open Prisma Studio (visual database browser) |

---

## Testing

```bash
npm run test              # Run all tests
npm run test:watch        # Run tests in watch mode
npm run test:coverage     # Run tests with coverage report
```

The test suite uses Jest with `ts-jest` for TypeScript support and `fast-check` for property-based testing.

---

## Configuration

All configuration is loaded through `src/config/index.ts` from environment variables. See the root [.env.example](../.env.example) for the complete variable list.

Key configuration groups:

- **Database**: PostgreSQL connection via `DATABASE_URL`
- **Cache**: Redis connection via `REDIS_URL`
- **Auth**: JWT signing via `JWT_SECRET` and `JWT_EXPIRES_IN`
- **Africa's Talking**: SMS/USSD via `AT_API_KEY`, `AT_USERNAME`, `AT_SHORTCODE`
- **M-PESA**: Payment processing via `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`
- **eTIMS**: Tax invoicing via `ETIMS_API_URL`, `ETIMS_API_KEY`
