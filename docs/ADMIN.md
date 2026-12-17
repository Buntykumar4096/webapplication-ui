# RoomKhojo administration

## Access and initial account

The dedicated entry is /admin/login. It is deliberately absent from public navigation. Use the complete email address, not a username. This deployment uses the previously requested owner email buntykumar4096@gmail.com. Passwords are BCrypt hashes in MySQL; no initial password is included in repository files.

The first successful password step requires adding the displayed private setup key to a TOTP authenticator (SHA1, six digits, 30 seconds). Enter a current code to finish enrollment. The setup key is displayed only during enrollment. Subsequent logins require password and a fresh code. A code already used cannot be replayed; wait for the next code before sensitive profile changes. MFA secrets are AES-256-GCM encrypted at rest.

Admin sessions are separate from public user JWTs: opaque HttpOnly, Secure in production, SameSite Strict cookies scoped to /api/v1/admin, expiring in 30 minutes. Public Bearer tokens and incomplete password/MFA challenges cannot access administrative endpoints. Account state, session version and current permissions are checked on every admin request.

## Environment and provisioning

Retain the existing database/JWT/photo configuration. Generate ADMIN_MFA_KEY once with openssl rand -base64 32. Store it as a secret environment variable and back it up securely with the database. Do not regenerate it on redeployment or migration. No default MFA encryption key is provided. COOKIE_SECURE must be true with HTTPS; use false only for local HTTP development. API_ORIGIN configures the frontend API proxy at build time. No administration hostname is hardcoded: the same frontend can also be served on an admin hostname, with its own same-origin proxy and TLS.

Build backend, export its database environment, then run:

    bash scripts/create-super-admin.sh

The script prompts for email and hides the password. It does not pass the password as a Java command argument. It runs a non-web provisioning process and exits. ADMIN_JAR overrides the jar path. With Docker Compose running, export ADMIN_USE_DOCKER=true first. The bootstrap transaction locks a singleton row, refuses a second bootstrap once any Super Admin exists, and can promote an existing matching public account. TENANT/OWNER roles remain intact. No bootstrap endpoint or public administrator signup exists.

Offline recovery, requiring trusted server/database access:

    bash scripts/recover-super-admin.sh

Enter an existing Super Admin email and new password. Recovery revokes sessions and clears MFA enrollment, then requires authenticator setup on next login. It records an audit event. Online Admin Management cannot deactivate, reset or demote any Super Admin, protecting the last active owner. To change your own owner password/MFA, use My Profile with current password and fresh TOTP.

## Permissions and workflows

SUPER_ADMIN has all modules and alone can create, reset, activate/deactivate or change ADMIN permissions. ADMIN receives any subset of USERS, LISTINGS, REPORTS and LOGS. Admin creation returns a random temporary password once; the new admin must enroll MFA and change that password in My Profile before managing data. Permission/status changes and explicit session revocation invalidate existing sessions. Password/MFA resets require Super Admin reauthentication. Deactivation uses the existing BLOCKED account status; no records are hard-deleted.

Users supports name/email/mobile search, account/type filters, server pagination, details and associated listings. Blocking requires a reason, revokes refresh/admin sessions and immediately invalidates public JWT use through the existing per-request active-user check. All of that owner's public listings are hidden. Unblocking restores only otherwise eligible listings; it does not approve pending/rejected rooms.

Listing moderation is separate from PUBLISHED/BOOKED availability. V9 marks existing rooms APPROVED, preserving existing data, then sets the new-row default to PENDING_REVIEW. New submissions require approval. Every owner edit/save (including note/contact/photo changes) resubmits for review and clears the previous decision reason. Availability toggles alone do not change approval.

Allowed moderation transitions:

- PENDING_REVIEW to APPROVED or REJECTED.
- APPROVED to UNPUBLISHED.
- REJECTED or UNPUBLISHED to PENDING_REVIEW for review again.

Rejection and unpublishing require reasons. Approving blocked owners is refused. Moderation locks the listing and compares the expected previous status, returning conflict for stale decisions. Search, room detail, saved listing details, saving and contact access require approved, active listings of active owners. Owner pages retain their pending/rejected listings and explain review status. Photos remain in the existing storage provider; owner access is preserved.

Feedback extends the existing table/API with categories and room context. Public forms never ask users to type a room ID: Report this room and Complain about owner links attach the room and owner automatically. Standalone feedback is general feedback; non-general complaint categories require an eligible room on the backend. Login preserves only a validated /feedback return path. Categories are GENERAL_FEEDBACK, FAKE_LISTING, INCORRECT_INFORMATION, MISLEADING_PHOTOS, ROOM_UNAVAILABLE and OWNER_COMPLAINT. Legacy NEW rows become OPEN. Reports support OPEN, IN_REVIEW, RESOLVED and DISMISSED; resolving/dismissing requires a reason. Users see their own paginated submissions in Profile → My feedback & complaints (GET /api/v1/feedback/mine). Statuses are shown as Submitted, Under review, Resolved or Dismissed. The resolution reason is the public admin reply only for closed reports; admin forms explicitly identify it as visible to the sender. Internal remarks are never selected or serialized in this API. Room context (GET /api/v1/feedback/context/{id}) exposes only title, locality and owner display name for public, owned, saved or already-reported listings. Internal remarks are visible only in the admin namespace. Related-listing links open the existing moderation workflow if the administrator has LISTINGS permission.

Audit records use the existing audit_logs table with actor, action, resource, previous/next state, reason and timestamp. Listing decisions also have dedicated moderation history. There is no audit update/delete API. Activity Logs provides search/date filters and pagination. No credentials, tokens or MFA keys are written to audit records.

## Portability and operation

V9 is additive and retains existing MySQL/JDBC architecture. Back up the whole database, including roles, admin_security, session versions, reports, moderation history and audit logs; retain ADMIN_MFA_KEY separately in the secret backup. Photo files/Cloudinary references keep the existing backup strategy. Root compose.yaml provides MySQL, API and frontend on one host with persistent database/photo volumes and loopback ports suitable for an HTTPS reverse proxy. Base images support AMD64/ARM64; no host-architecture-specific executable is shipped. Docker builds were not executed here because a Docker daemon is unavailable; platform builds should be verified on the target VPS. Existing Render/Vercel/Aiven deployment can run the same application. This change does not provision an Oracle VPS or require paid services.

## Validation

Backend: Maven test/package, including RFC TOTP vector, authenticated encryption, replay prevention, JWT purpose isolation, admin route isolation, request-header checks, and real MySQL transactional tests for permissions, admin creation, user blocking, moderation, stale decisions, reports, dashboard and audit queries. RUN_ADMIN_DB_TESTS=true enables the real-database test; its test-created records roll back.

Frontend: npm run lint, npm run typecheck, npm run build. RUN_ADMIN_E2E=true enables tests/admin.spec.ts against the local MySQL/API through the real frontend proxy. It creates a unique temporary account, assigns a fixture role, completes actual password/TOTP/cookie login, checks database dashboard and mobile navigation, logs out, then deletes that account, sessions and audit records. Existing public preference/gallery/responsive tests remain in place. No mock data/API is used by the production dashboard.

Main changed areas: backend admin controller/service/repository/security packages; TokenService and SecurityConfig; V9 migration; public listing visibility and response mapping; feedback request/service/repository; frontend app/admin routes, components/features/admin, lib/admin, shared native-select; owner review messages, feedback categories; scripts/create-super-admin.sh and recover-super-admin.sh; Docker/environment configuration; admin security/database/browser tests.
