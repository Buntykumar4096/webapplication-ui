# Messaging, notifications and PWA

The application uses authenticated room-specific messaging. Rent is discussed directly in chat; there is no separate negotiation form.

## User flows

- Room ads and details offer Message. Login is required. Owners cannot start a conversation with themselves. Each owner/seeker/room combination has exactly one conversation.
- /messages: responsive inbox with name, existing room photo, listing link, preview, timestamp, unread and room/search filters; archive, mute, block and report. Latest 30 messages load first; older pages use the message ID cursor. Messages support Unicode/emoji, sent/delivered/seen, typing and current presence. Failed sends retry with the same UUID, without saving message bodies to local storage.
- /notifications: one message group per conversation, grouped unread count, read/delete/mute, mark-all-read and preferences. /negotiations redirects to /messages for old bookmarks. Navigation exposes separate Messages and Notifications badges.
- Room highlights are optional multi-select badges, including Negotiable as a label only. V15 persists the selected labels and carries forward existing owner-selected Negotiable labels. No badge is mandatory or selected for a new listing.
- New structured rent-offer requests return HTTP 410, directing outdated clients to chat. Existing offer records remain readable as previous discussions until normal retention cleanup; no new form, acceptance control, or offer-alert preference is exposed.

## Account loading and navigation

- Account identity is shared between the header, pages and communication provider. In-flight reads are deduplicated and reused for 30 seconds in client memory only; no user profile or token is persisted to browser storage. Server authorization remains enforced on every protected request. Login/logout and rejected refresh sessions invalidate the shared snapshot immediately.
- Login can return the safe user DTO with the access token, avoiding a separate /auth/me round trip. Older responses still use a single shared profile read. Pending refresh requests settle before switching sessions.
- Notification binding reuses the existing worker instead of registering it again during sign-in. Logout no longer waits indefinitely for a service worker that does not exist.
- The non-blocking 1-100 indicator is estimated, capped at 95 while work is pending, and completes only when tracked work finishes. Reduced motion is respected; no minimum loading delay is imposed. Main API connection requests time out after 150 seconds, allowing time for a sleeping free server to start. Free hosting cold starts can still delay the first request.

## Architecture and security

- V14 adds the negotiable column and JDBC communication tables; previous migrations and listing data remain intact.
- Spring raw WebSocket /ws/communications carries small authenticated invalidation, typing and presence events. Normal authenticated REST endpoints handle durable writes and paginated reads. There is no frontend polling loop or external broker.
- POST /api/v1/communications/ticket issues a single-use, hashed, 30-second ticket. The browser sends it as the first WebSocket frame, never in a URL or logs. Allowed origins are explicit. Inactive accounts are denied, participants are checked before viewing/typing, unauthenticated sockets time out, and socket count/frame size/session lifetime are bounded. Sockets reconnect with backoff; API reads repair missed events.
- Text is rendered as React text, never HTML. JDBC parameters protect queries; inputs and UUIDs are bounded. The existing application request header, authentication and account suspension checks are reused. Message retries and offer creation have unique client IDs. Per-user command limits apply.
- Presence and typing are memory-only. The current transport targets the existing single backend instance. Multiple backend replicas would require a shared event mechanism before horizontal scaling; none is added here.
- Chat reports reach the existing admin Reports & Feedback screen with the room, conversation and reported participant references. Blocking stops both parties sending; suspension hides public listings and prevents communications access.

## PWA and Web Push

- /manifest.webmanifest, branded 192/512 PNG icons, maskable icon, standalone display, green theme, Android/Desktop install prompt and iOS manual instructions are included. Installation controls hide in standalone mode. Waiting worker updates require Update app.
- /sw.js caches only an explicit allowlist of public icons, logo and offline.html. Navigations use the network with a generic offline fallback; no private route HTML, messages, offers, API responses or auth tokens are put into Cache Storage.
- Standard Web Push/VAPID uses the open-source web-push encryption library with Java HTTP, no paid provider. Enabling push requires a user click and permission. Unsupported browsers keep in-app notifications.
- Up to ten subscriptions per user support multiple devices. A browser subscription can be rebound to the next account; old queued pushes are removed. A random, non-authentication device binding in the worker's small IndexedDB store suppresses old-account pushes, including after logout/account switching. It contains no user profile or communication history. Logout clears binding and unsubscribes this device; login clears a previous binding before authentication.
- Push payloads contain a generic update by default; opt-in previews show only the event title. Tags group by conversation. Active visible conversations suppress push. Delivery uses a bounded queue, 5-second request timeout, three attempts, invalid endpoint cleanup and a short 60-second browser-provider TTL. Endpoints are restricted to supported HTTPS browser push service hosts; redirects and arbitrary/internal endpoints are rejected.

## Retention and backups

- Every message and offer has an indexed expiry timestamp fixed at its creation plus 30 days. New activity never extends old record expiry. Every notification has a fixed creation-plus-30-day ceiling; read shortens expiry to at most read-time plus 24 hours. Push queue records have the same 30-day ceiling. Tickets expire after 30 seconds.
- APIs immediately exclude expired data, including message previews/counts and computed offer statuses. Open screens use expiry-boundary timers as well as WebSocket events. Cleanup runs on application readiness and hourly through @Scheduled, in indexed hard-delete batches, then removes empty conversations. Foreign keys preserve integrity; a deleted listing/account is never made public through communications.
- Use scripts/backup-without-communications.sh for future application backups: it retains all schema but excludes communication history, subscriptions and transient data. It refuses to overwrite existing backups and keeps credentials out of command arguments. It has not been run against production.
- Provider-managed snapshots/binlogs are outside application control. Before production rollout, configure their retention/deletion policy consistently. Restoring an older snapshot must run migrations/startup cleanup before access; original expiry timestamps are preserved, and APIs exclude expired rows even before cleanup. Existing pre-communications backups contain none of these new tables' data. Do not keep indefinite dumps of communication data.

## Main changed files

- backend/src/main/resources/db/migration/V14__communications.sql.
- backend/src/main/java/com/roomkhojo/communication/: JDBC repository, messaging/offer service, REST controllers, authenticated WebSocket transport, privacy headers, push queue and retention scheduler.
- Existing PropertyCreateRequest, PropertyResponse, PropertyRowMapper and PropertyRepository for the negotiable setting; SecurityConfig for the WebSocket handshake; RoomKhojoApplication enables scheduling.
- frontend/components/features/communication/, app/messages/, app/notifications/, app/negotiations/ and shared/communication-provider.tsx and communication-links.tsx.
- Existing owner listing form/hook, room details, authentication lifecycle, workspace/discovery navigation and root layout integrate the feature.
- frontend/app/manifest.ts, public/sw.js, public/offline.html, public/icons/, lib/pwa.ts and shared/pwa-controls.tsx implement installation, offline fallback and device-bound push.
- .env.example, scripts/generate-vapid-keys.mjs, scripts/backup-without-communications.sh and this guide.
- backend/src/test/java/com/roomkhojo/communication/ and frontend/tests/communications.spec.ts; existing regression selectors/fixture cleanup updated for the current UI.

## Environment and deployment, when authorized

Backend secrets/settings:

- VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY: stable P-256 base64url keys. Local values are in the ignored .local-mysql/push.env file. Never commit them or rotate them on every deploy. To generate a different pair once, set VAPID_SUBJECT and run node scripts/generate-vapid-keys.mjs <ignored-private-output.env>; it refuses overwrite and does not print keys.
- VAPID_SUBJECT: mailto contact or HTTPS contact URL.
- COMMUNICATION_ALLOWED_ORIGINS: comma-separated exact frontend origins, e.g. https://roomkhojo-beta.vercel.app and the future canonical HTTPS domain. Local defaults cover ports 3000 and 3100 on localhost/127.0.0.1.
- Existing database, JWT, MFA, photo storage and cookie settings remain required.

Frontend build setting:

- NEXT_PUBLIC_WS_URL: direct ws://127.0.0.1:8080/ws/communications locally; wss://<backend-host>/ws/communications in production. Vercel's HTTP rewrite is not used as a WebSocket proxy. No private key goes in NEXT_PUBLIC variables.

When the user authorizes deployment: retain existing VAPID keys in backend secret settings, set HTTPS origins and wss URL, deploy the backend with V14, then rebuild/deploy the frontend. Future VPS reverse proxies must forward WebSocket Upgrade headers and use a suitable idle timeout. Free hosting may sleep; reconnect/backoff handles wakeup, and in-app history remains in MySQL. Background push cannot be sent while a free backend is asleep; queued messages are processed when it wakes. No paid instance is provisioned.

## Verification

Automated coverage includes real local MySQL messaging/grouping/pagination/receipts, participant isolation, blocked accounts, offer idempotency/versions/fixed-rent/price invariants, expiry/cleanup, MVC authorization, actual VAPID/AES128GCM payload generation, push rebind/retry/410 cleanup, two real browser users exchanging WebSocket events and discussing rent in ordinary messages, responsive layout, PWA manifest/offline cache privacy, and existing regression suites. Browser fixtures are local and removed after the test; database tests roll back, except the parallel transaction test which deletes its own exact fixtures in finally. Parallel send/read/reopen uses a consistent conversation lock order; reopening an existing conversation does not rewrite member records.

Physical Android/iOS installation, OS background delivery from a real push subscription, production HTTPS/proxy origins and provider-managed backup settings require verification on the actual devices/hosting after deployment is authorized. Encryption/queue logic and worker safeguards are tested locally; these device checks are not claimed as completed.

### Final local validation (19 December 2026)

- Backend: 63 tests, zero failures/errors/skips; Maven package succeeded. The six communications database tests also passed again after the final expiry notification change.
- Frontend: ESLint and production build passed. All 55 browser scenarios have passed across the full run and targeted reruns (49 initially passed; the six corrected regression scenarios passed in subsequent runs). This is combined coverage, not a single clean 55-test run.
- Real local admin/MFA, suspension appeals, two-user WebSocket chat/receipts/offer acceptance, PWA offline privacy and worker device binding passed. The final owner/seeker marketplace flow and all five location scenarios passed.
- No Git push, cloud migration or deployment was performed. Actual device installation/background push and hosting backup retention remain deployment-stage checks.
