# Boda-Mule App

An offline-first Flutter mobile application for Boda-Mule logistics drivers who collect produce from farms and deliver it to hotels. The app is designed to function reliably in areas with intermittent or no network connectivity, storing all delivery data locally and synchronizing it when a connection becomes available.

---

## Table of Contents

- [Overview](#overview)
- [App Architecture](#app-architecture)
- [Offline-First Data Flow](#offline-first-data-flow)
- [Screens](#screens)
- [Dependencies](#dependencies)
- [Development](#development)
- [Project Structure](#project-structure)

---

## Overview

Boda-Mule drivers operate in rural areas across East Africa where network connectivity is unreliable. The app addresses this by implementing an offline-first architecture: all delivery data is stored in a local SQLite database, delivery actions can be performed without connectivity, and synchronization happens automatically when a connection is detected.

Key capabilities:

- **Offline Delivery Management** -- View assigned deliveries, record pickups, and confirm deliveries without internet
- **Location Tracking** -- GPS-based location capture at pickup and delivery points
- **Data Synchronization** -- Automatic sync with the backend when connectivity is restored
- **Authentication** -- JWT-based login with persistent session via SharedPreferences
- **Real-Time Status** -- Connectivity monitoring with visual indicators

---

## App Architecture

The app uses Provider for state management, with a central `AppState` class that coordinates between the API service, local SQLite database, and UI.

```mermaid
graph TD
    subgraph "UI Layer"
        LS["Login Screen"]
        HS["Home Screen<br/>Delivery Queue"]
        DS["Delivery Detail Screen<br/>Pickup and Delivery Actions"]
        PS["Profile Screen<br/>Driver Info and Stats"]
    end

    subgraph "State Management"
        AS["AppState<br/>(ChangeNotifier)"]
    end

    subgraph "Services"
        API["API Service<br/>(HTTP)"]
        DB["Local Database<br/>(SQLite via sqflite)"]
    end

    subgraph "Platform"
        GPS["Geolocator<br/>Location Services"]
        CONN["Connectivity Plus<br/>Network Detection"]
        PREFS["SharedPreferences<br/>Token Storage"]
    end

    subgraph "Backend"
        SERVER["SokoSync API<br/>localhost:3000"]
    end

    LS --> AS
    HS --> AS
    DS --> AS
    PS --> AS

    AS --> API
    AS --> DB
    AS --> GPS
    AS --> CONN
    AS --> PREFS

    API --> SERVER
```

This diagram shows the application's layered structure. All four screens observe and interact with `AppState` through Provider's `Consumer` and `context.read` patterns. `AppState` coordinates between the API Service (for backend communication), the local SQLite database (for offline storage), and platform services (GPS, connectivity monitoring, token persistence). The unidirectional data flow ensures predictable state updates.

---

## Offline-First Data Flow

The app follows a "local-first, sync-later" strategy for delivery operations.

```mermaid
sequenceDiagram
    participant Driver as Driver
    participant App as Boda-Mule App
    participant SQLite as Local SQLite DB
    participant Network as Connectivity Monitor
    participant API as Backend API

    Driver->>App: Opens delivery
    App->>SQLite: Load cached delivery data
    SQLite->>App: Return local data
    App->>Driver: Display delivery details

    Driver->>App: Confirm pickup
    App->>SQLite: Save pickup (synced=false)
    App->>Driver: Show "Pickup recorded"

    Note over Network: Connection restored

    Network->>App: Online event
    App->>SQLite: Query unsynced records
    SQLite->>App: Return pending deliveries
    App->>API: POST /sync/deliveries
    API->>App: Sync response
    App->>SQLite: Mark records as synced
    App->>Driver: Update sync indicator
```

This sequence diagram explains what happens when a driver operates offline. When the driver confirms a pickup, the data is saved to SQLite with a `synced=false` flag. The app does not require connectivity for this operation. The Connectivity Plus plugin monitors network state, and when a connection is detected, the app queries SQLite for all unsynced records and sends them to the backend in a batch. Once the backend confirms receipt, the local records are marked as synced. This ensures zero data loss even in extended offline periods.

---

## Screens

| Screen | File | Description |
|---|---|---|
| **Login** | `login_screen.dart` | Driver authentication with phone number and password. Stores JWT token in SharedPreferences for persistent sessions. |
| **Home** | `home_screen.dart` | Delivery queue showing assigned, in-progress, and completed deliveries. Pull-to-refresh triggers manual sync. Displays sync status and connectivity indicator. |
| **Delivery Detail** | `delivery_detail_screen.dart` | Full delivery view with pickup/delivery actions, GPS coordinate capture, status transitions, and delivery notes. All actions work offline. |
| **Profile** | `profile_screen.dart` | Driver profile with trust score, completed delivery count, and account management options. |

---

## Dependencies

| Package | Version | Purpose |
|---|---|---|
| `provider` | 6.x | State management via InheritedWidget pattern |
| `http` | 1.x | HTTP client for API communication |
| `sqflite` | 2.x | Local SQLite database for offline storage |
| `geolocator` | 14.x | GPS location services for pickup/delivery coordinates |
| `connectivity_plus` | 7.x | Network connectivity monitoring |
| `shared_preferences` | 2.x | Key-value storage for auth tokens and settings |
| `path_provider` | 2.x | Platform-specific file paths for database storage |
| `path` | 1.x | File path utilities |

---

## Development

### Prerequisites

- Flutter SDK >= 3.x (Dart SDK >= 3.11.0)
- Android Studio or Xcode (for emulators)
- Backend API running on the host machine

### Setup

```bash
cd mobile
flutter pub get
```

### Running on an emulator

```bash
flutter run
```

### Running on a physical device

```bash
flutter run -d <device-id>
```

Use `flutter devices` to list connected devices.

### API Connection

The app connects to the backend API. When running on an Android emulator, `10.0.2.2` maps to the host machine's `localhost`. Update the base URL in `lib/services/api_service.dart` if running on a different host or physical device.

---

## Project Structure

```
mobile/
├── android/                  # Android platform project
├── ios/                      # iOS platform project
├── lib/
│   ├── models/
│   │   └── models.dart       # Data model classes and JSON serialization
│   ├── screens/
│   │   ├── home_screen.dart           # Delivery queue and sync controls
│   │   ├── login_screen.dart          # Authentication screen
│   │   ├── delivery_detail_screen.dart# Delivery actions and GPS capture
│   │   └── profile_screen.dart        # Driver profile and stats
│   ├── services/
│   │   ├── api_service.dart           # HTTP client and API methods
│   │   └── database_service.dart      # SQLite local storage operations
│   ├── state/
│   │   └── app_state.dart             # Central ChangeNotifier state
│   └── main.dart             # App entry point and theme configuration
├── test/                     # Unit and widget tests
├── pubspec.yaml              # Dart dependencies and Flutter config
└── analysis_options.yaml     # Dart analyzer rules
```
