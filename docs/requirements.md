# Requirements Document: SokoSync MVP

## Introduction

SokoSync is a B2B tourism supply chain marketplace connecting high-end hotels with local smallholder farmers in East Africa. The system prioritizes resilience over efficiency through an "antifragile" architecture designed for low-connectivity environments. The Phase 1 MVP enables hotels to source fresh produce from smallholder farmers via an offline-first logistics network powered by Boda-Mule drivers.

## Glossary

- **Hotel_Dashboard**: Web application used by hotel chefs to browse produce, place orders, and monitor supply chain resilience
- **Farmer_Interface**: SMS/USSD-based system enabling farmers to receive and respond to orders without internet connectivity
- **Boda_Mule_App**: Flutter mobile application used by logistics drivers for offline order fulfillment and delivery
- **Crisis_Mode**: System state activated during supply disruptions to prioritize resilience and proportional allocation
- **Trust_Score**: Reputation metric (0-100) tracking reliability of farmers and drivers based on fulfillment history
- **Boda_Mesh**: Offline-first synchronization protocol enabling data exchange in low-connectivity zones
- **Golden_Thread**: End-to-end order lifecycle from hotel request to farmer acceptance to delivery confirmation
- **Farm_Cluster**: Geographic grouping of nearby farms for visualization and allocation optimization
- **eTIMS**: Kenya Revenue Authority electronic Tax Invoice Management System
- **M_PESA**: Mobile money payment system for B2B transactions
- **Wealth_Retention_Metric**: Percentage of transaction value retained within local farming communities

## Requirements

### Requirement 1: Crisis Mode and Supply Resilience

**User Story:** As a hotel procurement manager, I want to activate crisis mode during supply disruptions, so that the system prioritizes resilience and ensures proportional allocation across all hotels.

#### Acceptance Criteria

1. WHEN a user toggles crisis mode on the Hotel_Dashboard, THE System SHALL activate proportional allocation algorithms and display crisis indicators
2. WHEN crisis mode is active, THE System SHALL prevent any single hotel from monopolizing available supply
3. WHEN supply falls below threshold levels, THE System SHALL automatically generate supply alerts visible on the Hotel_Dashboard
4. WHEN viewing the farm cluster map, THE Hotel_Dashboard SHALL display real-time availability status for each geographic cluster
5. WHERE crisis mode is enabled, THE System SHALL allocate produce proportionally based on hotel order history and current inventory levels

### Requirement 2: Marketplace Browse and Order Placement

**User Story:** As a hotel chef, I want to browse available produce and place orders through the dashboard, so that I can source fresh ingredients from local farmers.

#### Acceptance Criteria

1. WHEN a chef accesses the Hotel_Dashboard, THE System SHALL display available produce with pricing, quantities, and farmer trust scores
2. WHEN a chef places an order, THE System SHALL validate inventory availability and generate an order confirmation
3. WHEN displaying produce listings, THE System SHALL show estimated delivery times and farmer location clusters
4. THE Hotel_Dashboard SHALL filter produce by category, availability, trust score, and delivery zone
5. WHEN an order is placed, THE System SHALL persist the order data and initiate farmer notification within 30 seconds

### Requirement 3: Farmer SMS/USSD Order Management

**User Story:** As a smallholder farmer, I want to receive order notifications via SMS and respond using USSD codes, so that I can participate without internet access.

#### Acceptance Criteria

1. WHEN an order is assigned to a farmer, THE Farmer_Interface SHALL send an SMS notification with order details and USSD response codes
2. WHEN a farmer sends an acceptance USSD code, THE System SHALL update order status to "accepted" and notify the hotel
3. WHEN a farmer sends a rejection USSD code, THE System SHALL reassign the order to the next available farmer in the cluster
4. THE Farmer_Interface SHALL support English and Swahili language options for all messages
5. WHEN a farmer responds, THE System SHALL confirm receipt via SMS within 10 seconds

### Requirement 4: Trust Score System

**User Story:** As a system administrator, I want trust scores to reflect farmer and driver reliability, so that the marketplace rewards consistent performance.

#### Acceptance Criteria

1. WHEN a farmer fulfills an order on time, THE System SHALL increment their Trust_Score based on order value and timeliness
2. WHEN a farmer rejects or fails to fulfill an order, THE System SHALL decrement their Trust_Score proportionally
3. WHEN a Boda_Mule driver completes a delivery, THE System SHALL update their Trust_Score based on delivery time and condition
4. THE System SHALL calculate Trust_Score values between 0 and 100 using a weighted algorithm
5. WHEN displaying farmers or drivers, THE System SHALL show their current Trust_Score alongside historical performance metrics

### Requirement 5: Boda-Mule Offline Order Fulfillment

**User Story:** As a Boda-Mule driver, I want to scan QR codes and manage deliveries offline, so that I can operate in areas without network connectivity.

#### Acceptance Criteria

1. WHEN a driver scans a QR code on a produce package, THE Boda_Mule_App SHALL capture order details and store them locally
2. WHILE the device is offline, THE Boda_Mule_App SHALL store all delivery actions in local storage
3. WHEN network connectivity is restored, THE Boda_Mule_App SHALL automatically synchronize all offline data with the backend
4. THE Boda_Mule_App SHALL display pending deliveries, pickup locations, and delivery destinations with offline maps
5. WHEN a delivery is completed offline, THE Boda_Mule_App SHALL record timestamp, location, and recipient signature locally

### Requirement 6: Boda-Mesh Synchronization Protocol

**User Story:** As a system architect, I want the Boda-Mesh protocol to ensure reliable data sync in low-connectivity zones, so that no delivery data is lost.

#### Acceptance Criteria

1. WHEN two Boda_Mule_App instances are within Bluetooth range, THE System SHALL initiate peer-to-peer data exchange
2. WHEN synchronizing data, THE Boda_Mesh SHALL achieve a 99.9% handshake success rate for data integrity
3. WHEN offline data is synced, THE System SHALL validate data integrity and resolve conflicts using timestamp-based resolution
4. THE Boda_Mesh SHALL support asynchronous synchronization without blocking the user interface
5. WHEN sync completes, THE Boda_Mule_App SHALL notify the driver and update the local database

### Requirement 7: M-PESA Payment Integration

**User Story:** As a farmer, I want to receive payments via M-PESA after delivery confirmation, so that I get paid quickly and securely.

#### Acceptance Criteria

1. WHEN a delivery is confirmed by the hotel, THE System SHALL initiate an M_PESA B2B payment to the farmer's registered phone number
2. WHEN a payment is processed, THE System SHALL send SMS confirmation to both farmer and hotel
3. THE System SHALL retry failed M_PESA transactions up to 3 times with exponential backoff
4. WHEN a payment succeeds, THE System SHALL update the order status to "paid" and record the transaction ID
5. THE System SHALL calculate and display Wealth_Retention_Metric showing percentage of value retained locally

### Requirement 8: eTIMS Tax-Compliant Invoicing

**User Story:** As a hotel finance manager, I want eTIMS-compliant invoices for all purchases, so that the hotel meets Kenya Revenue Authority requirements.

#### Acceptance Criteria

1. WHEN an order is completed, THE System SHALL generate an eTIMS-compliant electronic invoice
2. THE System SHALL include all required KRA fields: seller PIN, buyer PIN, item details, tax breakdown, and invoice serial number
3. WHEN an invoice is generated, THE System SHALL submit it to the eTIMS API and receive a control unit signature
4. THE Hotel_Dashboard SHALL allow users to download invoices in PDF format
5. THE System SHALL maintain an audit trail of all invoices for compliance reporting

### Requirement 9: Performance and Latency Requirements

**User Story:** As a hotel chef, I want the dashboard to respond quickly, so that I can make time-sensitive ordering decisions during peak hours.

#### Acceptance Criteria

1. WHEN loading the farm cluster map, THE Hotel_Dashboard SHALL render within 2 seconds for up to 500 farm markers
2. WHEN filtering produce listings, THE Hotel_Dashboard SHALL return results within 500 milliseconds
3. WHEN a farmer accepts an order via USSD, THE System SHALL complete the Golden_Thread loop (request to confirmation) within 10 seconds
4. WHEN crisis mode is activated, THE System SHALL recalculate allocations and notify affected hotels within 45 minutes
5. THE Boda_Mule_App SHALL load offline data and display the delivery queue within 1 second of app launch

### Requirement 10: Data Security and Compliance

**User Story:** As a data protection officer, I want the system to comply with Kenya Data Protection Act requirements, so that user privacy is protected.

#### Acceptance Criteria

1. WHEN storing or transmitting sensitive data, THE System SHALL use AES-256 encryption at rest and TLS 1.3 in transit
2. THE System SHALL mask personally identifiable information (PII) in logs and error messages
3. WHEN a user requests data deletion, THE System SHALL remove all personal data within 30 days while retaining anonymized transaction records
4. THE System SHALL implement role-based access control (RBAC) with separate permissions for hotel staff, farmers, drivers, and administrators
5. THE System SHALL maintain audit logs of all data access and modifications for compliance reporting

### Requirement 11: Food Traceability

**User Story:** As a hotel quality manager, I want to trace produce from farm-gate to delivery, so that I can verify food safety and origin.

#### Acceptance Criteria

1. WHEN a farmer packages produce, THE System SHALL generate a unique QR code linking to farm origin, harvest date, and farmer identity
2. WHEN a driver scans the QR code, THE System SHALL record pickup timestamp, location, and driver identity
3. WHEN produce is delivered, THE System SHALL record delivery timestamp, recipient signature, and final location
4. THE Hotel_Dashboard SHALL display complete traceability history for any delivered order
5. THE System SHALL retain traceability records for a minimum of 12 months for food safety audits

### Requirement 12: Offline Data Integrity

**User Story:** As a Boda-Mule driver, I want my offline actions to sync reliably, so that I never lose delivery records or payment eligibility.

#### Acceptance Criteria

1. WHEN the Boda_Mule_App operates offline, THE System SHALL guarantee zero data loss during subsequent synchronization
2. WHEN conflicting data exists between offline and server records, THE System SHALL resolve conflicts using last-write-wins with timestamp validation
3. THE Boda_Mule_App SHALL validate data integrity using checksums before and after synchronization
4. WHEN sync fails, THE Boda_Mule_App SHALL queue data for retry and notify the driver of pending sync operations
5. THE System SHALL maintain a sync status indicator showing last successful sync timestamp and pending operations count

### Requirement 13: Admin Allocation Overrides

**User Story:** As a system administrator, I want to manually override automatic allocations during emergencies, so that I can respond to exceptional circumstances.

#### Acceptance Criteria

1. WHERE admin privileges are granted, THE Hotel_Dashboard SHALL display allocation override controls
2. WHEN an admin overrides an allocation, THE System SHALL log the action with timestamp, reason, and admin identity
3. WHEN an override is applied, THE System SHALL notify affected hotels and farmers via their respective interfaces
4. THE System SHALL validate that overrides do not violate minimum allocation thresholds for any hotel
5. WHEN crisis mode is active, THE System SHALL require additional confirmation for allocation overrides

### Requirement 14: Multi-Language Support

**User Story:** As a farmer in rural Kenya, I want to interact with the system in Swahili, so that I can understand order details clearly.

#### Acceptance Criteria

1. THE Farmer_Interface SHALL support both English and Swahili for all SMS and USSD messages
2. WHEN a farmer registers, THE System SHALL allow language preference selection
3. THE Boda_Mule_App SHALL support English and Swahili UI localization
4. WHEN sending notifications, THE System SHALL use the recipient's preferred language
5. THE System SHALL maintain translation accuracy for all domain-specific terminology (produce names, order statuses, payment terms)

### Requirement 15: Dashboard Analytics and Reporting

**User Story:** As a hotel procurement manager, I want to view supply chain analytics, so that I can optimize ordering patterns and track sustainability metrics.

#### Acceptance Criteria

1. THE Hotel_Dashboard SHALL display weekly and monthly order history with spend analysis
2. THE Hotel_Dashboard SHALL show Wealth_Retention_Metric trends over time
3. WHEN viewing analytics, THE Hotel_Dashboard SHALL display average delivery times, fulfillment rates, and trust score distributions
4. THE Hotel_Dashboard SHALL allow export of reports in CSV and PDF formats
5. THE System SHALL calculate and display carbon footprint estimates based on delivery distances and volumes
