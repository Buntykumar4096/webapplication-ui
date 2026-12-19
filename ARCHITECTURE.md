# Architecture decisions

RoomKhojo starts as a modular monolith: Next.js App Router renders the consumer experience; a Java 17 Spring Boot API owns business rules and accesses MySQL through parameterized JDBC. Flyway owns schema changes. Monetary values in subsequent property migrations will be integer paise; timestamps are UTC. Availability and moderation will be separate state machines. Public location data must be approximate until disclosure is authorized.

Phase 1 implements identity with BCrypt password hashing, short-lived signed access tokens and opaque, hashed, rotating refresh tokens. Refresh tokens are sent as HttpOnly cookies, with SameSite=Lax and configurable Secure. The API validates ownership and roles in each future resource module. Database-backed authentication is used; there is no production mock data. Configure a high-entropy JWT secret and secure cookies outside local development. Registration grants TENANT; owner onboarding will add OWNER without removing TENANT.

The browser communicates with the API through same-origin Next.js rewrites. Production deployments should terminate TLS at a trusted reverse proxy, configure the public origin, and deploy only after rate limiting, email/phone verification, account recovery, monitoring and security review are complete. Flyway migrations should be run by a restricted deployment identity.

## Planned data relationships

```mermaid
erDiagram
 USERS ||--o{ USER_ROLES : has
 ROLES ||--o{ USER_ROLES : grants
 USERS ||--o| USER_PROFILES : has
 USERS ||--o| OWNER_PROFILES : has
 USERS ||--o| TENANT_PROFILES : has
 USERS ||--o{ REFRESH_TOKENS : holds
 USERS ||--o{ OTP_VERIFICATIONS : requests
 STATES ||--o{ DISTRICTS : contains
 DISTRICTS ||--o{ CITIES : contains
 CITIES ||--o{ LOCALITIES : contains
 LOCALITIES ||--o{ LANDMARKS : contains
 USERS ||--o{ PROPERTIES : owns
 PROPERTY_CATEGORIES ||--o{ PROPERTIES : classifies
 PROPERTIES ||--|| PROPERTY_LOCATIONS : has
 PROPERTIES ||--|| PROPERTY_PRICING : has
 PROPERTIES ||--o{ PROPERTY_UNITS : contains
 PROPERTIES ||--o{ PROPERTY_IMAGES : has
 PROPERTIES ||--o{ PROPERTY_VIDEOS : has
 PROPERTIES ||--o{ PROPERTY_AMENITIES : has
 AMENITIES ||--o{ PROPERTY_AMENITIES : describes
 PROPERTIES ||--o{ PROPERTY_RULES : has
 PROPERTIES ||--|| PROPERTY_AVAILABILITY : has
 PROPERTIES ||--o{ PROPERTY_AVAILABILITY_HISTORY : records
 USERS ||--o{ SAVED_PROPERTIES : saves
 PROPERTIES ||--o{ SAVED_PROPERTIES : saved
 USERS ||--o{ SAVED_SEARCHES : saves
 USERS ||--o{ RECENTLY_VIEWED_PROPERTIES : views
 PROPERTIES ||--o{ RECENTLY_VIEWED_PROPERTIES : viewed
 USERS ||--o{ PROPERTY_ENQUIRIES : sends
 PROPERTIES ||--o{ PROPERTY_ENQUIRIES : receives
 USERS ||--o{ PROPERTY_VISITS : requests
 PROPERTIES ||--o{ PROPERTY_VISITS : schedules
 USERS ||--o{ PROPERTY_REVIEWS : writes
 PROPERTIES ||--o{ PROPERTY_REVIEWS : receives
 USERS ||--o{ PROPERTY_REPORTS : files
 PROPERTIES ||--o{ PROPERTY_REPORTS : concerns
 USERS ||--o{ OWNER_VERIFICATIONS : undergoes
 PROPERTIES ||--o{ PROPERTY_VERIFICATIONS : undergoes
 USERS ||--o{ NOTIFICATIONS : receives
 PROPERTIES ||--o{ PROPERTY_VIEWS : records
 SUBSCRIPTION_PLANS ||--o{ OWNER_SUBSCRIPTIONS : offers
 USERS ||--o{ OWNER_SUBSCRIPTIONS : subscribes
 PROPERTIES ||--o{ FEATURED_LISTINGS : promotes
 USERS ||--o{ AUDIT_LOGS : acts
```

The current schema implements users, roles, user roles, refresh tokens, properties, property images, saved properties and audit logs. The other relationships in this diagram remain planned. See [docs/DATABASE.md](docs/DATABASE.md) for implemented table conventions and migration details.
