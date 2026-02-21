# Implementation Plan: SokoSync MVP

## Overview

This implementation plan breaks down the SokoSync MVP into discrete, incremental coding tasks. The approach prioritizes building core functionality first, then adding resilience features, and finally integrating external services. Each task builds on previous work to ensure continuous integration and early validation.

## Tasks

- [ ] 1. Set up project structure and development environment
  - Create monorepo structure with backend (Node.js/TypeScript) and mobile app (Flutter) workspaces
  - Configure PostgreSQL database with PostGIS extension
  - Set up Redis for caching
  - Configure message queue (RabbitMQ or AWS SQS)
  - Initialize testing frameworks (Jest for backend, flutter_test for mobile)
  - Set up fast-check for property-based testing
  - Create environment configuration files for development, staging, and production
  - _Requirements: All (foundational)_

- [ ] 2. Implement database schema and core data models
  - [ ] 2.1 Create PostgreSQL database schema
    - Execute SQL schema creation script with all tables and indexes
    - Set up database migrations framework (e.g., TypeORM migrations or Knex)
    - Create seed data for development and testing
    - _Requirements: All (data foundation)_
  
  - [ ] 2.2 Implement TypeScript data models and interfaces
    - Create TypeScript interfaces for all core entities (Hotel, Farmer, Driver, Order, Produce, etc.)
    - Implement database access layer with TypeORM or Prisma
    - Create repository pattern implementations for each entity
    - _Requirements: All (data foundation)_
  
  - [ ]* 2.3 Write property tests for data model invariants
    - **Property 11: Trust Score Bounds Invariant**
    - **Validates: Requirements 4.4**

- [ ] 3. Implement Order Service and state machine
  - [ ] 3.1 Create Order Service with core operations
    - Implement createOrder method with inventory validation
    - Implement order state machine transitions
    - Implement assignToFarmer method with farmer selection logic
    - Implement processFarmerResponse for accept/reject handling
    - Implement updateDeliveryStatus for driver updates
    - _Requirements: 2.1, 2.2, 3.2, 3.3_
  
  - [ ]* 3.2 Write property tests for order operations
    - **Property 4: Order Inventory Validation**
    - **Validates: Requirements 2.2**
  
  - [ ]* 3.3 Write property tests for state transitions
    - **Property 9: Farmer Acceptance State Transition**
    - **Validates: Requirements 3.2**
  
  - [ ]* 3.4 Write property tests for reassignment logic
    - **Property 10: Farmer Rejection Reassignment**
    - **Validates: Requirements 3.3**
  
  - [ ]* 3.5 Write unit tests for order service edge cases
    - Test order creation with invalid data
    - Test state transitions with invalid states
    - Test concurrent order updates
    - _Requirements: 2.1, 2.2, 3.2, 3.3_

- [ ] 4. Implement Trust Score Engine
  - [ ] 4.1 Create Trust Score calculation algorithm
    - Implement calculateTrustScore function with weighted metrics
    - Implement updateScoreOnEvent for real-time updates
    - Create trust event recording system
    - _Requirements: 4.1, 4.2, 4.3, 4.4_
  
  - [ ]* 4.2 Write property tests for trust score invariants
    - **Property 11: Trust Score Bounds Invariant**
    - **Validates: Requirements 4.4**
  
  - [ ]* 4.3 Write property tests for trust score impact direction
    - **Property 12: Trust Score Impact Direction**
    - **Validates: Requirements 4.1, 4.2, 4.3**
  
  - [ ]* 4.4 Write unit tests for trust score edge cases
    - Test score calculation with empty history
    - Test score calculation with extreme values
    - Test concurrent score updates
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

- [ ] 5. Implement Allocation Engine for crisis mode
  - [ ] 5.1 Create proportional allocation algorithm
    - Implement calculateProportionalAllocation function
    - Implement selectFarmer for optimal farmer selection
    - Implement applyManualOverride for admin overrides
    - Create crisis mode toggle logic
    - _Requirements: 1.1, 1.2, 1.5, 13.1, 13.2, 13.3, 13.4, 13.5_
  
  - [ ]* 5.2 Write property tests for proportional allocation
    - **Property 1: Crisis Mode Proportional Allocation**
    - **Validates: Requirements 1.2, 1.5**
  
  - [-]* 5.3 Write property tests for override validation
    - **Property 33: Override Validation**
    - **Validates: Requirements 13.4**
  
  - [ ]* 5.4 Write property tests for crisis mode override confirmation
    - **Property 34: Crisis Mode Override Confirmation**
    - **Validates: Requirements 13.5**
  
  - [ ]* 5.5 Write unit tests for allocation edge cases
    - Test allocation with zero supply
    - Test allocation with single hotel
    - Test allocation with equal demands
    - _Requirements: 1.1, 1.2, 1.5_

- [ ] 6. Checkpoint - Ensure core services are functional
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 7. Implement REST API Gateway and endpoints
  - [ ] 7.1 Create API Gateway with Express/Fastify
    - Set up Express or Fastify server
    - Implement authentication middleware (JWT)
    - Implement authorization middleware (RBAC)
    - Implement request validation middleware
    - Implement error handling middleware
    - _Requirements: 10.4_
  
  - [ ] 7.2 Implement produce catalog endpoints
    - GET /api/v1/produce with filtering
    - Implement pagination and sorting
    - Integrate with Redis caching
    - _Requirements: 2.1, 2.3, 2.4_
  
  - [ ] 7.3 Implement order management endpoints
    - POST /api/v1/orders for order creation
    - GET /api/v1/orders/:id for order details
    - GET /api/v1/orders for order history
    - _Requirements: 2.2, 2.5_
  
  - [ ] 7.4 Implement crisis mode endpoints
    - POST /api/v1/crisis-mode for toggling crisis mode
    - GET /api/v1/farms/clusters for farm cluster map data
    - _Requirements: 1.1, 1.3, 1.4_
  
  - [ ] 7.5 Implement analytics endpoints
    - GET /api/v1/analytics/hotel/:hotelId for hotel analytics
    - Implement wealth retention metric calculation
    - Implement carbon footprint calculation
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5_
  
  - [ ]* 7.6 Write property tests for API data completeness
    - **Property 5: Produce Listing Completeness**
    - **Validates: Requirements 2.1, 2.3**
  
  - [ ]* 7.7 Write property tests for filtering correctness
    - **Property 6: Produce Filtering Correctness**
    - **Validates: Requirements 2.4**
  
  - [ ]* 7.8 Write property tests for RBAC
    - **Property 27: Role-Based Access Control**
    - **Validates: Requirements 10.4**
  
  - [ ]* 7.9 Write unit tests for API endpoints
    - Test authentication failures
    - Test authorization failures
    - Test validation errors
    - Test error response formats
    - _Requirements: 2.1, 2.2, 2.4, 10.4_

- [ ] 8. Implement Africa's Talking SMS/USSD integration
  - [ ] 8.1 Create Farmer Interface service
    - Implement SMS sending via Africa's Talking API
    - Implement USSD session handling
    - Create message templates in English and Swahili
    - Implement language preference handling
    - _Requirements: 3.1, 3.4, 3.5, 14.1, 14.2, 14.4_
  
  - [ ] 8.2 Implement webhook handlers
    - POST /webhooks/ussd for incoming USSD sessions
    - POST /webhooks/sms for incoming SMS responses
    - Implement USSD menu navigation logic
    - Integrate with Order Service for farmer responses
    - _Requirements: 3.2, 3.3, 3.5_
  
  - [ ]* 8.3 Write property tests for SMS content completeness
    - **Property 8: SMS Notification Content Completeness**
    - **Validates: Requirements 3.1, 3.4, 14.1, 14.4**
  
  - [ ]* 8.4 Write property tests for multi-language support
    - **Property 35: Multi-Language Message Support**
    - **Validates: Requirements 14.1, 14.2, 14.4**
  
  - [ ]* 8.5 Write unit tests for USSD session handling
    - Test USSD menu navigation
    - Test session timeout handling
    - Test invalid input handling
    - _Requirements: 3.1, 3.2, 3.3_

- [ ] 9. Implement M-PESA payment integration
  - [ ] 9.1 Create Payment Service
    - Implement initiatePayment method with M-PESA API integration
    - Implement handleCallback for M-PESA result processing
    - Implement retryFailedPayment with exponential backoff
    - Implement calculateWealthRetention metric
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_
  
  - [ ] 9.2 Implement payment webhook handlers
    - POST /webhooks/mpesa/result for payment results
    - POST /webhooks/mpesa/timeout for payment timeouts
    - Integrate with Order Service for status updates
    - _Requirements: 7.1, 7.4_
  
  - [ ]* 9.3 Write property tests for payment triggers
    - **Property 19: Delivery Confirmation Payment Trigger**
    - **Validates: Requirements 7.1**
  
  - [ ]* 9.4 Write property tests for payment retry logic
    - **Property 21: Payment Retry Logic**
    - **Validates: Requirements 7.3**
  
  - [ ]* 9.5 Write property tests for payment state updates
    - **Property 22: Payment Success State Update**
    - **Validates: Requirements 7.4**
  
  - [ ]* 9.6 Write unit tests for payment edge cases
    - Test payment with invalid phone number
    - Test payment with insufficient funds response
    - Test payment timeout handling
    - _Requirements: 7.1, 7.3, 7.4_

- [ ] 10. Implement eTIMS invoice integration
  - [ ] 10.1 Create Invoice Service
    - Implement generateInvoice method
    - Implement submitToETIMS for KRA submission
    - Implement generatePDF for invoice downloads
    - Create invoice number generation logic
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_
  
  - [ ]* 10.2 Write property tests for invoice completeness
    - **Property 23: eTIMS Invoice Completeness**
    - **Validates: Requirements 8.1, 8.2, 8.3**
  
  - [ ]* 10.3 Write property tests for invoice audit trail
    - **Property 24: Invoice Audit Trail**
    - **Validates: Requirements 8.5**
  
  - [ ]* 10.4 Write unit tests for invoice generation
    - Test invoice with missing KRA PIN
    - Test invoice with invalid items
    - Test eTIMS API failure handling
    - _Requirements: 8.1, 8.2, 8.3_

- [ ] 11. Checkpoint - Ensure backend integrations are functional
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 12. Implement Hotel Dashboard (React web app)
  - [ ] 12.1 Set up React project with TypeScript
    - Initialize React app with Vite or Create React App
    - Configure TanStack Query for data fetching
    - Set up React Router for navigation
    - Configure Mapbox GL for map visualization
    - Set up authentication context and protected routes
    - _Requirements: 2.1, 2.2, 1.4_
  
  - [ ] 12.2 Implement produce catalog UI
    - Create produce listing component with filters
    - Implement category, trust score, and zone filters
    - Implement pagination and sorting
    - Create produce detail view
    - _Requirements: 2.1, 2.3, 2.4_
  
  - [ ] 12.3 Implement order management UI
    - Create order placement form
    - Implement order confirmation flow
    - Create order history view
    - Implement order detail view with traceability
    - _Requirements: 2.2, 2.5, 11.4_
  
  - [ ] 12.4 Implement farm cluster map
    - Integrate Mapbox GL for map rendering
    - Display farm clusters with availability status
    - Implement crisis mode indicators
    - Add map filtering and zoom controls
    - _Requirements: 1.3, 1.4_
  
  - [ ] 12.5 Implement crisis mode controls
    - Create crisis mode toggle UI
    - Display allocation overrides for admins
    - Implement supply alert notifications
    - _Requirements: 1.1, 1.2, 13.1, 13.3_
  
  - [ ] 12.6 Implement analytics dashboard
    - Create analytics charts for order history
    - Display wealth retention metrics
    - Show fulfillment rates and delivery times
    - Implement report export (CSV/PDF)
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5_
  
  - [ ]* 12.7 Write unit tests for React components
    - Test produce listing rendering
    - Test filter interactions
    - Test order form validation
    - Test map rendering
    - _Requirements: 2.1, 2.2, 2.4, 1.4_

- [ ] 13. Implement Boda-Mule App (Flutter mobile)
  - [ ] 13.1 Set up Flutter project
    - Initialize Flutter project with null safety
    - Configure Hive for local storage
    - Set up Dio for HTTP requests
    - Configure QR code scanner package
    - Set up offline map package (e.g., flutter_map with cached tiles)
    - Implement state management (Provider or Riverpod)
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_
  
  - [ ] 13.2 Implement offline data models
    - Create Hive type adapters for OfflineDelivery
    - Implement local database initialization
    - Create data access layer for offline operations
    - _Requirements: 5.2, 5.5_
  
  - [ ] 13.3 Implement QR code scanning
    - Create QR scanner screen
    - Implement QR code parsing logic
    - Store scanned order details locally
    - Handle offline scanning
    - _Requirements: 5.1, 11.1, 11.2_
  
  - [ ] 13.4 Implement delivery management UI
    - Create delivery queue screen
    - Implement delivery detail view
    - Create delivery confirmation screen with signature capture
    - Display offline maps with pickup/delivery locations
    - _Requirements: 5.4, 5.5, 11.3_
  
  - [ ] 13.5 Implement sync orchestrator
    - Create background sync service
    - Implement connectivity monitoring
    - Implement automatic sync on connectivity restore
    - Create sync status indicator UI
    - _Requirements: 5.3, 12.1, 12.4, 12.5_
  
  - [ ]* 13.6 Write property tests for offline storage
    - **Property 13: Offline QR Scan Local Storage**
    - **Validates: Requirements 5.1, 5.2**
  
  - [ ]* 13.7 Write property tests for offline data completeness
    - **Property 14: Offline Delivery Data Completeness**
    - **Validates: Requirements 5.5**
  
  - [ ]* 13.8 Write property tests for automatic sync
    - **Property 15: Automatic Sync on Connectivity**
    - **Validates: Requirements 5.3**
  
  - [ ]* 13.9 Write unit tests for Flutter widgets
    - Test QR scanner screen
    - Test delivery queue rendering
    - Test signature capture
    - Test offline mode indicators
    - _Requirements: 5.1, 5.4, 5.5_

- [ ] 14. Implement Boda-Mesh P2P synchronization
  - [ ] 14.1 Create Boda-Mesh service
    - Implement Bluetooth service discovery
    - Implement peer-to-peer handshake protocol
    - Implement data exchange logic
    - Implement conflict resolution with timestamp validation
    - _Requirements: 6.3, 12.2_
  
  - [ ]* 14.2 Write property tests for sync conflict resolution
    - **Property 16: Sync Conflict Resolution**
    - **Validates: Requirements 6.3, 12.1, 12.2**
  
  - [ ]* 14.3 Write property tests for sync data integrity
    - **Property 17: Sync Data Integrity**
    - **Validates: Requirements 12.3**
  
  - [ ]* 14.4 Write property tests for sync retry queue
    - **Property 18: Sync Failure Retry Queue**
    - **Validates: Requirements 12.4**
  
  - [ ]* 14.5 Write unit tests for Boda-Mesh protocol
    - Test Bluetooth discovery
    - Test handshake failures
    - Test data exchange with large payloads
    - _Requirements: 6.3, 12.1, 12.2, 12.3_

- [ ] 15. Implement security and compliance features
  - [ ] 15.1 Implement PII masking in logs
    - Create logging utility with PII detection
    - Mask phone numbers, names, addresses, KRA PINs
    - Apply to all log statements
    - _Requirements: 10.2_
  
  - [ ] 15.2 Implement data deletion functionality
    - Create data deletion service
    - Implement personal data removal logic
    - Retain anonymized transaction records
    - _Requirements: 10.3_
  
  - [ ] 15.3 Implement audit logging
    - Create audit log service
    - Log all data access and modifications
    - Include timestamp, user ID, action type, affected resources
    - _Requirements: 10.5, 13.2_
  
  - [ ]* 15.4 Write property tests for PII masking
    - **Property 25: PII Masking in Logs**
    - **Validates: Requirements 10.2**
  
  - [ ]* 15.5 Write property tests for data deletion
    - **Property 26: Data Deletion Completeness**
    - **Validates: Requirements 10.3**
  
  - [ ]* 15.6 Write property tests for audit logging
    - **Property 28: Audit Log Creation**
    - **Validates: Requirements 10.5**
  
  - [ ]* 15.7 Write unit tests for security features
    - Test PII masking with various formats
    - Test data deletion with related records
    - Test audit log integrity
    - _Requirements: 10.2, 10.3, 10.5_

- [ ] 16. Implement traceability system
  - [ ] 16.1 Create traceability service
    - Implement QR code generation for produce packages
    - Implement traceability record creation
    - Create traceability history retrieval
    - _Requirements: 11.1, 11.2, 11.3, 11.4_
  
  - [ ]* 16.2 Write property tests for QR code uniqueness
    - **Property 29: QR Code Uniqueness and Traceability**
    - **Validates: Requirements 11.1**
  
  - [ ]* 16.3 Write property tests for traceability chain
    - **Property 30: Traceability Record Chain**
    - **Validates: Requirements 11.2, 11.3, 11.4**
  
  - [ ]* 16.4 Write unit tests for traceability
    - Test QR code generation
    - Test traceability record creation
    - Test history retrieval with missing records
    - _Requirements: 11.1, 11.2, 11.3, 11.4_

- [ ] 17. Implement admin override and notification features
  - [ ] 17.1 Create admin override functionality
    - Implement allocation override UI in dashboard
    - Implement override validation logic
    - Implement crisis mode confirmation requirement
    - _Requirements: 13.1, 13.4, 13.5_
  
  - [ ] 17.2 Implement notification system
    - Create notification service for affected parties
    - Implement SMS notifications for farmers
    - Implement dashboard notifications for hotels
    - _Requirements: 13.3, 7.2_
  
  - [ ]* 17.3 Write property tests for override audit logging
    - **Property 31: Admin Override Audit Logging**
    - **Validates: Requirements 13.2**
  
  - [ ]* 17.4 Write property tests for override notifications
    - **Property 32: Admin Override Notifications**
    - **Validates: Requirements 13.3**
  
  - [ ]* 17.5 Write unit tests for admin features
    - Test override with invalid thresholds
    - Test notification delivery failures
    - Test crisis mode confirmation flow
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5_

- [ ] 18. Implement analytics and reporting
  - [ ] 18.1 Create analytics calculation service
    - Implement order history aggregation
    - Implement wealth retention metric calculation
    - Implement fulfillment rate calculation
    - Implement carbon footprint estimation
    - _Requirements: 15.1, 15.2, 15.3, 15.5_
  
  - [ ] 18.2 Implement report export functionality
    - Create CSV export for analytics data
    - Create PDF export for reports
    - _Requirements: 15.4_
  
  - [ ]* 18.3 Write property tests for analytics accuracy
    - **Property 36: Analytics Calculation Accuracy**
    - **Validates: Requirements 15.1, 15.2, 15.3**
  
  - [ ]* 18.4 Write property tests for carbon footprint
    - **Property 37: Carbon Footprint Calculation**
    - **Validates: Requirements 15.5**
  
  - [ ]* 18.5 Write unit tests for analytics
    - Test analytics with empty data
    - Test analytics with edge dates
    - Test export format validation
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5_

- [ ] 19. Implement error handling and resilience
  - [ ] 19.1 Implement retry logic with exponential backoff
    - Create retry utility function
    - Apply to external API calls (M-PESA, eTIMS, Africa's Talking)
    - Implement circuit breaker pattern
    - _Requirements: 7.3_
  
  - [ ] 19.2 Implement graceful degradation
    - Handle offline mode in Boda-Mule app
    - Handle external service unavailability
    - Implement Redis cache fallback for database issues
    - _Requirements: 5.2, 5.3_
  
  - [ ] 19.3 Implement error response formatting
    - Create standardized error response structure
    - Implement error code mapping
    - Add request ID for tracing
    - _Requirements: All (error handling)_
  
  - [ ]* 19.4 Write unit tests for error handling
    - Test retry logic with various failure scenarios
    - Test circuit breaker state transitions
    - Test error response formatting
    - _Requirements: 7.3_

- [ ] 20. Checkpoint - Ensure all features are integrated
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 21. Set up monitoring and observability
  - [ ] 21.1 Implement metrics collection
    - Set up DataDog or New Relic APM
    - Track order fulfillment rate
    - Track average delivery time
    - Track payment success rate
    - Track sync success rate
    - Track API latency (p50, p95, p99)
    - _Requirements: All (monitoring)_
  
  - [ ] 21.2 Configure alerts
    - Alert on payment failure rate > 5%
    - Alert on sync failure rate > 1%
    - Alert on API latency p95 > 3 seconds
    - Alert on crisis mode activation
    - Alert on external service unavailability
    - _Requirements: All (monitoring)_
  
  - [ ] 21.3 Implement structured logging
    - Configure JSON structured logs
    - Implement request/response logging with PII masking
    - Log error stack traces
    - Maintain audit trail for compliance
    - _Requirements: 10.2, 10.5_

- [ ] 22. Perform integration testing
  - [ ]* 22.1 Write end-to-end integration tests
    - Test complete order flow: placement → notification → acceptance → pickup → delivery → payment
    - Test crisis mode flow: activation → allocation → notifications
    - Test offline delivery flow: offline actions → sync → payment → invoice
    - _Requirements: All (integration)_
  
  - [ ]* 22.2 Write external integration tests
    - Mock M-PESA API responses
    - Mock eTIMS API responses
    - Mock Africa's Talking webhooks
    - Test webhook handling and callbacks
    - _Requirements: 3.1, 7.1, 8.1_

- [ ] 23. Perform performance and security testing
  - [ ]* 23.1 Conduct load testing
    - Simulate 100 concurrent hotel users
    - Simulate 500 farmers responding simultaneously
    - Simulate 50 drivers syncing concurrently
    - _Requirements: 9.1, 9.2_
  
  - [ ]* 23.2 Conduct security testing
    - Test authentication bypass attempts
    - Test authorization escalation
    - Test SQL injection vulnerabilities
    - Test XSS vulnerabilities
    - Verify PII masking in logs
    - Verify encryption at rest and in transit
    - _Requirements: 10.1, 10.2, 10.4_

- [ ] 24. Final checkpoint - Production readiness
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP delivery
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation and allow for user feedback
- Property tests validate universal correctness properties across all inputs
- Unit tests validate specific examples, edge cases, and error conditions
- Integration tests validate end-to-end flows and external service integrations
- The implementation follows an incremental approach: core services → API → integrations → UI → resilience features
