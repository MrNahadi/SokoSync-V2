# SokoSync Hotel Dashboard

A single-page web application built with React and TypeScript that provides hotel procurement teams with tools for browsing produce, managing orders, monitoring supply chain resilience, and analyzing sustainability metrics.

---

## Table of Contents

- [Overview](#overview)
- [Application Architecture](#application-architecture)
- [Pages](#pages)
- [Tech Stack](#tech-stack)
- [Development](#development)
- [Build](#build)
- [Project Structure](#project-structure)

---

## Overview

The Hotel Dashboard is the primary interface for hotel procurement teams using SokoSync. It connects to the backend REST API and provides real-time visibility into produce availability, order tracking, crisis mode management, and wealth retention analytics.

Key capabilities:

- **Produce Catalog** -- Browse farmer produce filtered by category, availability, and trust score
- **Order Management** -- Place, track, and manage orders through their lifecycle
- **Crisis Mode Controls** -- Toggle crisis mode and view proportional allocation status
- **Analytics** -- Monitor wealth retention, fulfillment rates, and supply chain sustainability
- **Authentication** -- JWT-based login with protected route access

---

## Application Architecture

The dashboard follows a standard React SPA pattern with route-level code splitting and centralized server state management through TanStack Query.

```mermaid
graph TD
    subgraph "Browser"
        ENTRY["main.tsx<br/>React DOM Mount"]
        APP["App.tsx<br/>Router + Query Provider"]

        subgraph "Authentication"
            LOGIN["Login Page"]
            GUARD["ProtectedRoute<br/>JWT Check"]
        end

        subgraph "Layout Shell"
            LAYOUT["Layout Component<br/>Sidebar + Header"]
        end

        subgraph "Pages"
            DASH["Dashboard<br/>KPIs and Overview"]
            PROD["Produce<br/>Catalog Browser"]
            ORD["Orders<br/>Order Management"]
            CRISIS["Crisis Mode<br/>Allocation Controls"]
            ANAL["Analytics<br/>Metrics and Charts"]
        end

        subgraph "Data Layer"
            QUERY["TanStack Query<br/>Server State Cache"]
            AXIOS["Axios<br/>HTTP Client"]
        end
    end

    subgraph "Backend"
        API["SokoSync API<br/>localhost:3000"]
    end

    ENTRY --> APP
    APP --> LOGIN
    APP --> GUARD
    GUARD --> LAYOUT
    LAYOUT --> DASH
    LAYOUT --> PROD
    LAYOUT --> ORD
    LAYOUT --> CRISIS
    LAYOUT --> ANAL

    DASH --> QUERY
    PROD --> QUERY
    ORD --> QUERY
    CRISIS --> QUERY
    ANAL --> QUERY
    QUERY --> AXIOS
    AXIOS --> API
```

This diagram shows the component hierarchy and data flow. When a user visits the app, `main.tsx` mounts the root `App` component, which sets up React Router and TanStack Query. Unauthenticated users are redirected to the Login page. Authenticated users see the Layout shell (sidebar navigation + header), which renders the active page. All pages fetch data through TanStack Query, which handles caching (30-second stale time), retries (2 attempts), and background refetching. Axios handles the actual HTTP calls to the backend API.

---

## Pages

| Page | Route | Description |
|---|---|---|
| **Dashboard** | `/` | System overview with key performance indicators, recent orders, and supply status summaries |
| **Produce** | `/produce` | Browse the produce catalog with category/availability filters and trust score indicators |
| **Orders** | `/orders` | Full order management: create, view, track status transitions, filter by state |
| **Crisis Mode** | `/crisis` | Toggle crisis mode, view allocation ratios, monitor supply disruption indicators |
| **Analytics** | `/analytics` | Wealth retention trends, fulfillment rate charts, delivery time distributions via Recharts |
| **Login** | `/login` | Email/password authentication with JWT token storage |

---

## Tech Stack

| Library | Version | Purpose |
|---|---|---|
| React | 19.x | UI component framework |
| React Router DOM | 7.x | Client-side routing |
| TanStack Query | 5.x | Server state management, caching, and synchronization |
| Axios | 1.x | HTTP client for API communication |
| Recharts | 3.x | Charting library for analytics visualizations |
| Lucide React | 0.574.x | Icon library |
| Vite | 7.x | Build tool and dev server |
| TypeScript | 5.9.x | Static type checking |

---

## Development

### Prerequisites

- Node.js >= 18.0.0
- Backend API running on `http://localhost:3000`

### Running

```bash
# From the monorepo root
npm run dashboard:dev

# Or from this directory
npm run dev
```

The dev server starts on `http://localhost:5173` with hot module replacement.

### Linting

```bash
npm run lint
```

Uses ESLint with TypeScript and React-specific rules.

---

## Build

```bash
# From the monorepo root
npm run dashboard:build

# Or from this directory
npm run build
```

This runs TypeScript compilation followed by Vite's production build. Output goes to the `dist/` directory.

To preview the production build locally:

```bash
npm run preview
```

---

## Project Structure

```
dashboard/
├── public/               # Static assets served as-is
├── src/
│   ├── api/              # API client configuration and endpoint functions
│   ├── assets/           # Images and static resources
│   ├── components/
│   │   └── Layout.tsx    # Shared layout shell (sidebar navigation, header)
│   ├── pages/
│   │   ├── Analytics.tsx # Wealth retention charts and supply metrics
│   │   ├── CrisisMode.tsx# Crisis toggle and allocation controls
│   │   ├── Dashboard.tsx # KPI overview and order summaries
│   │   ├── Login.tsx     # Authentication form
│   │   ├── Orders.tsx    # Order list, creation, and status tracking
│   │   └── Produce.tsx   # Produce catalog with filters
│   ├── App.tsx           # Root component: routing and providers
│   ├── index.css         # Global design system and utilities
│   └── main.tsx          # React DOM entry point
├── index.html            # HTML shell template
├── vite.config.ts        # Vite build configuration
├── tsconfig.json         # TypeScript project references
├── tsconfig.app.json     # App-level TypeScript config
├── tsconfig.node.json    # Node-level TypeScript config (Vite config)
└── package.json          # Dependencies and scripts
```
