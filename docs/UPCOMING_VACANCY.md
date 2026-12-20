# Upcoming Vacancy

This extends existing properties, owner listings, room search, messaging, notifications and Web Push. There are no paid services, reservations, payments, rental agreements or duplicate room records.

## Owner and seeker flows

Create/edit a room and choose Available Now, Upcoming Vacancy or Occupied. Upcoming requires an expected future date. Advance enquiries default on; advance visits default off. A single owner toggle enables advance visits; the owner is responsible for coordinating visits privately with the current occupant's consent. There is no separate consent checkbox. Availability remarks are optional (500 characters).

My Listings > room actions > Manage availability changes the same listing. Select a status and use Save availability to confirm, reschedule or cancel; there are no separate confirm/cancel shortcuts. Empty interest counts are hidden. The panel shows subscriber names/counts, an enquiry count linking to existing messages and private visit requests. Owners can confirm, decline or cancel visits; seekers can cancel their own requests. Visit times are explicitly India time. Changes to the vacancy date/status, or disabling visits, cancel existing active visit requests and notify affected seekers.

Search offers All Rooms, Available Now, within 7/15/30 days, and ready by the selected move-in date. Windows include currently available rooms and upcoming rooms with a future expected date within the window. Location/fuzzy matching, budget, room type, optional GPS radius, moderation and active-owner rules still apply. All Rooms includes overdue vacancies with a pending-confirmation label; confirmed/window filters exclude them. Occupied rooms do not appear in public search. The existing login requirement for detailed room pages remains.

Expected dates are never a promise of confirmed availability. When the date arrives, the label becomes Availability Confirmation Pending. Only an explicit owner action confirms availability.

## Database and compatibility

Flyway V18__upcoming_vacancy.sql adds availability status/date, enquiry/visit flags, occupant consent, remarks, lifecycle version and reminder markers to properties. Existing BOOKED listings are backfilled to OCCUPIED; other existing listings retain AVAILABLE_NOW. PUBLISHED/BOOKED lifecycle fields are retained for older clients. Old create/edit payloads continue to work, and the existing boolean availability endpoint delegates to the same lifecycle service.

New tables: vacancy_subscriptions (unique property/user) and property_visit_requests (private, 30-day retention). Existing communication_notifications and communication_push_queue gain optional property/event/link fields; conversation-based notifications retain their original indexes and behavior. Unique event indexes and per-property row locks prevent duplicate subscriptions and lifecycle notifications. Availability/date and subscription/visit indexes support filtering and owner access.

Lifecycle requests are transactional, ownership checked and serialized on the property row. New/rescheduled dates must be future dates, within two years; an unchanged overdue date may be retained while editing other settings. All business-date calculations use Asia/Kolkata. Subscriptions do not expose seeker identities to other seekers. Hidden, deleted and suspended-owner listings cannot be subscribed to or visited. Public previews do not add phone numbers, occupant details, detailed addresses or coordinates.

## APIs

All paths are below /api/v1. Existing auth and request-header rules apply.

- POST /owner/properties and PUT /owner/properties/{id}: existing multipart property data accepts an optional availability object.
- PUT /owner/properties/{id}/availability: accepts { availability: { status, expectedDate, advanceEnquiries, advanceVisits, occupantConsent, remarks } }; legacy { available: boolean } remains valid.
- GET /properties: optional availability=ALL|NOW|DAYS_7|DAYS_15|DAYS_30|DATE and moveInDate=YYYY-MM-DD (required for DATE).
- GET /properties/{id}/vacancy: the authenticated seeker's subscription/visit state, or owner indicator.
- PUT /properties/{id}/vacancy/subscription: idempotent subscribe.
- DELETE /properties/{id}/vacancy/subscription: unsubscribe, including after cancellation/removal.
- GET /owner/properties/{id}/interest: owner-only interested seekers, counts and visits.
- POST /properties/{id}/visits: { requestedFor: YYYY-MM-DDTHH:mm:ss } in India time. Returns an existing open request for duplicate submissions.
- PUT /properties/{id}/visits/{visit}: { status: CONFIRMED|DECLINED|CANCELLED }, with actor and consent checks.

Room responses include availability with expectedDate, confirmationPending and daysRemaining. The permanent room ID/QR URL is unchanged.

## Reminders, notifications and retention

The existing hourly CommunicationRetention scheduler also checks vacancies, in Asia/Kolkata, and catches up at application startup. It reminds owners within the three-day lead window and once the expected date arrives. Versioned persistent markers make each reminder idempotent, including after its notification is cleaned up. Seekers receive date-change, cancellation and owner-confirmation alerts. The existing in-app counters, websocket refresh, push preferences/device binding, queue and sender are reused. The PWA allows only same-origin messages, profile and numeric room routes for notification navigation.

Unread notifications expire after 30 days; read notifications expire within 24 hours. Visit requests follow 30-day cleanup. Subscriptions remain until explicitly removed or the listing is deleted. A visit request never changes room availability or reserves a room.

On the current free Render service, scheduled work cannot run while the instance sleeps. Reminders catch up on its next startup; exact wall-clock delivery requires an always-running host. No new paid service or infrastructure is added.

## Deployment and verification

1. Back up MySQL using the existing private backup workflow.
2. Deploy the backend first; Flyway applies V18. Confirm /healthz and migration success before publishing the frontend.
3. Deploy the frontend/PWA update. No new credentials, providers, dependencies or environment variables are required. Existing VAPID configuration is used for optional browser push; in-app alerts work independently.
4. Keep existing data and account tables. Do not run destructive schema resets. A rollback should use a forward fix or restore the backup; do not drop the new columns after users have scheduled vacancies.

Automated coverage: real-MySQL lifecycle, validation, filters, moderation/ownership, subscriptions, enquiry restrictions, consent, visit privacy, reminder deduplication, existing retention, actual queue delivery through the existing sender with mocked transport; browser create/edit, search/date filters, notification subscription/unsubscription, visits, owner controls, overdue labels and responsive navigation; service-worker route/binding checks. No real user data or production push endpoints are needed for these tests.
