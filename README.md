# SokoSync MVP

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)
![React](https://img.shields.io/badge/React-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Dart](https://img.shields.io/badge/Dart-0175C2?style=for-the-badge&logo=dart&logoColor=white)
![Flutter](https://img.shields.io/badge/Flutter-02569B?style=for-the-badge&logo=flutter&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)

**An offline-first, resilience-focused B2B marketplace connecting East African hotels with smallholder farmers.**

SokoSync enables hotels to source fresh produce from local farming communities through an antifragile supply chain architecture built for low-connectivity environments. The system coordinates hotel procurement, farmer order fulfillment via SMS/USSD, and last-mile delivery through Boda-Mule motorcycle couriers -- all designed to function reliably when network connectivity is intermittent or unavailable.

---

## Table of Contents

- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Component Overview](#component-overview)
- [Data Flow](#data-flow)
- [Order Lifecycle](#order-lifecycle)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [External Integrations](#external-integrations)
- [License](#license)

---

## System Architecture

The architecture follows a three-tier design: a web dashboard for hotel procurement teams, an SMS/USSD interface for farmers, and a Flutter mobile app for logistics drivers. All tiers communicate through a central REST API backed by PostgreSQL, Redis, and RabbitMQ.

```mermaid
graph TB
    subgraph "Hotel Layer"
        HD["Hotel Dashboard<br/>(React + TypeScript)"]
    end

    subgraph "Backend Services"
        API["REST API Gateway<br/>(Express + TypeScript)"]
        ORDER["Order Service"]
        TRUST["Trust Score Engine"]
        ALLOC["Allocation Engine"]
        SYNC["Sync Orchestrator"]
        PAY["Payment Service"]
        INV["Invoice Service"]
    end

    subgraph "External Integrations"
        AT["Africa's Talking<br/>SMS / USSD"]
        MPESA["M-PESA<br/>Daraja API"]
        ETIMS["eTIMS<br/>KRA API"]
    end

    subgraph "Farmer Layer"
        FARMER["Farmers<br/>(SMS / USSD)"]
    end

    subgraph "Logistics Layer"
        BMA["Boda-Mule App<br/>(Flutter)"]
    end

    subgraph "Data Layer"
        DB[("PostgreSQL<br/>+ PostGIS")]
        CACHE[("Redis")]
        QUEUE["RabbitMQ"]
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
    SYNC --> DB
    SYNC --> QUEUE

    ORDER --> PAY
    PAY --> MPESA
    ORDER --> INV
    INV --> ETIMS

    TRUST --> DB
    ALLOC --> DB
    API --> CACHE
```

The diagram above shows how each layer communicates through the API gateway. Hotels interact through the web dashboard, farmers respond through Africa's Talking SMS/USSD, and Boda-Mule drivers manage deliveries through the Flutter mobile app. The data layer consists of PostgreSQL for persistent storage (with PostGIS for geospatial queries), Redis for caching and session management, and RabbitMQ for asynchronous message processing.

---

## Project Structure

```
sokosync-mvp/
├── backend/                  # Node.js + Express API server
│   ├── prisma/               # Database schema and seed data
│   │   ├── schema.prisma     # Prisma ORM schema (14 models)
│   │   └── seed.ts           # Development seed data
│   └── src/
│       ├── config/           # Environment and app configuration
│       ├── middleware/       # Auth, audit, error, metrics, validation
│       ├── routes/           # Express route handlers (11 modules)
│       ├── services/         # Business logic layer (14 services)
│       ├── types/            # TypeScript type declarations
│       ├── utils/            # Shared utilities
│       └── index.ts          # Express server entry point
├── dashboard/                # React SPA for hotel procurement
│   └── src/
│       ├── api/              # API client / HTTP layer
│       ├── components/       # Shared UI components (Layout)
│       ├── pages/            # Route-level page components
│       │   ├── Dashboard     # System overview and KPIs
│       │   ├── Produce       # Browse farmer produce catalog
│       │   ├── Orders        # Order management and tracking
│       │   ├── CrisisMode    # Crisis controls and allocation
│       │   ├── Analytics     # Wealth retention and supply metrics
│       │   └── Login         # Authentication screen
│       ├── App.tsx           # Root component with routing
│       └── index.css         # Global design system
├── mobile/                   # Flutter app for Boda-Mule drivers
│   └── lib/
│       ├── models/           # Data models and serialization
│       ├── screens/          # UI screens (Home, Login, Delivery, Profile)
│       ├── services/         # API and sync services
│       ├── state/            # Provider-based state management
│       └── main.dart         # App entry point
├── docker-compose.yml        # PostgreSQL, Redis, RabbitMQ containers
├── package.json              # Monorepo workspace configuration
├── .env.example              # Environment variable template
├── design.md                 # Detailed architecture and design doc
└── requirements.md           # Formal requirements and acceptance criteria
```

---

## Component Overview

| Component | Technology | Purpose |
|---|---|---|
| **Backend API** | Node.js, Express, TypeScript, Prisma | Central REST API with 14 domain services |
| **Hotel Dashboard** | React 19, Vite, TypeScript, TanStack Query | Web SPA for hotel procurement teams |
| **Boda-Mule App** | Flutter, Dart, Provider, SQLite | Offline-first mobile app for delivery drivers |
| **Database** | PostgreSQL 15 + PostGIS | Persistent storage with geospatial support |
| **Cache** | Redis 7 | Session management and request caching |
| **Message Queue** | RabbitMQ 3.12 | Asynchronous job processing and event dispatch |

---

## Data Flow

The following diagram illustrates how a produce order flows through the system from placement by a hotel to delivery and payment.

```mermaid
sequenceDiagram
    participant Hotel as Hotel Dashboard
    participant API as Backend API
    participant DB as PostgreSQL
    participant Queue as RabbitMQ
    participant AT as Africa's Talking
    participant Farmer as Farmer (SMS)
    participant Driver as Boda-Mule App
    participant MPESA as M-PESA

    Hotel->>API: POST /api/v1/orders
    API->>DB: Create order record
    API->>Queue: Enqueue farmer notification
    Queue->>AT: Send SMS to farmer
    AT->>Farmer: "New order #123 - 20kg Tomatoes..."

    Farmer->>AT: USSD response *384*1*123#
    AT->>API: Webhook callback
    API->>DB: Update order status to "accepted"
    API->>Hotel: WebSocket: order accepted

    Driver->>API: GET /api/v1/orders (sync)
    API->>Driver: Assigned deliveries
    Driver->>Driver: QR scan at pickup
    Driver->>API: POST delivery confirmation
    API->>DB: Update to "delivered"

    API->>MPESA: Initiate B2B payment
    MPESA->>API: Payment callback
    API->>DB: Update to "paid"
    API->>AT: SMS payment confirmation
    AT->>Farmer: "Payment received KES 1,600"
```

This sequence shows the "Golden Thread" -- the complete lifecycle from a hotel placing an order to the farmer receiving payment. The farmer interacts entirely through SMS and USSD (no internet required), and the Boda-Mule driver can operate offline, syncing delivery data when connectivity is available.

---

## Order Lifecycle

Orders transition through a defined state machine managed by the Order Service.

```mermaid
stateDiagram-v2
    [*] --> Pending: Order created
    Pending --> Assigned: Farmer selected
    Assigned --> Accepted: Farmer accepts via USSD
    Assigned --> Reassigning: Farmer rejects
    Reassigning --> Assigned: New farmer found
    Reassigning --> Cancelled: No farmers available
    Accepted --> PickedUp: Driver scans QR code
    PickedUp --> InTransit: Driver departs farm
    InTransit --> Delivered: Hotel confirms receipt
    Delivered --> Paid: M-PESA payment succeeds
    Paid --> [*]

    Accepted --> Cancelled: Fulfillment timeout
    PickedUp --> Cancelled: Delivery failed
```

Each state transition triggers side effects: trust score updates for involved farmers and drivers, traceability record creation with GPS coordinates, notifications to affected parties, and audit log entries. Crisis mode can influence the Pending-to-Assigned transition by applying proportional allocation across hotels.

---

## Getting Started

### Prerequisites

- **Node.js** >= 18.0.0
- **npm** >= 9.0.0
- **Docker** and **Docker Compose** (for database and infrastructure services)
- **Flutter SDK** >= 3.x (for the mobile app)

### 1. Clone and install dependencies

```bash
git clone <repository-url>
cd sokosync-mvp
npm install
```

This installs dependencies for both the `backend` and `dashboard` workspaces using npm workspaces.

### 2. Start infrastructure services

```bash
docker compose up -d
```

This starts PostgreSQL (with PostGIS), Redis, and RabbitMQ. The database is accessible on port `5432`, Redis on `6379`, and the RabbitMQ management UI on `15672`.

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your credentials for Africa's Talking, M-PESA, eTIMS, and Mapbox. The defaults work for local development with the Docker containers.

### 4. Set up the database

```bash
cd backend
npx prisma generate
npx prisma db push
npm run prisma:seed
```

This generates the Prisma client, pushes the schema to PostgreSQL, and seeds it with development data.

### 5. Start the backend

```bash
npm run backend:dev
```

The API server starts on `http://localhost:3000`. Verify with:

```bash
curl http://localhost:3000/health
```

### 6. Start the dashboard

```bash
npm run dashboard:dev
```

The dashboard opens on `http://localhost:5173`.

### 7. Start the mobile app

```bash
cd mobile
flutter pub get
flutter run
```

See [mobile/README.md](mobile/README.md) for device setup and emulator instructions.

---

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://sokosync:sokosync_dev@localhost:5432/sokosync` |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |
| `RABBITMQ_URL` | RabbitMQ connection string | `amqp://sokosync:sokosync_dev@localhost:5672` |
| `JWT_SECRET` | Secret for JWT token signing | (must be set) |
| `JWT_EXPIRES_IN` | Token expiration duration | `24h` |
| `PORT` | API server port | `3000` |
| `NODE_ENV` | Runtime environment | `development` |
| `AT_API_KEY` | Africa's Talking API key | -- |
| `AT_USERNAME` | Africa's Talking username | -- |
| `MPESA_CONSUMER_KEY` | M-PESA Daraja API consumer key | -- |
| `MPESA_CONSUMER_SECRET` | M-PESA Daraja API consumer secret | -- |
| `ETIMS_API_URL` | Kenya Revenue Authority eTIMS endpoint | -- |
| `MAPBOX_ACCESS_TOKEN` | Mapbox token for map rendering | -- |

See [.env.example](.env.example) for the full template.

---

## Available Scripts

All scripts run from the monorepo root:

| Script | Description |
|---|---|
| `npm run backend:dev` | Start backend with hot reload |
| `npm run backend:build` | Compile TypeScript to JavaScript |
| `npm run backend:test` | Run backend test suite |
| `npm run backend:lint` | Lint backend source files |
| `npm run dashboard:dev` | Start dashboard dev server |
| `npm run dashboard:build` | Build dashboard for production |

---

## External Integrations

```mermaid
graph LR
    subgraph "SokoSync Backend"
        API["API Server"]
        PAY["Payment Service"]
        INV["Invoice Service"]
        SMS["Farmer Interface Service"]
    end

    subgraph "Africa's Talking"
        AT_SMS["SMS Gateway"]
        AT_USSD["USSD Gateway"]
    end

    subgraph "Safaricom"
        MPESA["M-PESA Daraja API<br/>B2B Payments"]
    end

    subgraph "Kenya Revenue Authority"
        ETIMS["eTIMS API<br/>Tax Invoicing"]
    end

    subgraph "Mapbox"
        MAP["Maps + Geocoding"]
    end

    SMS --> AT_SMS
    SMS --> AT_USSD
    PAY --> MPESA
    INV --> ETIMS
    API --> MAP
```

The system integrates with four external services. **Africa's Talking** handles SMS and USSD communication with farmers who do not have internet access. **M-PESA** (via Safaricom's Daraja API) processes B2B payments to farmers upon delivery confirmation. **eTIMS** (Kenya Revenue Authority) receives electronic tax invoices for compliance. **Mapbox** provides map rendering and geocoding for the farm cluster visualization on the hotel dashboard.

---

## License

This project is proprietary software. All rights reserved.
