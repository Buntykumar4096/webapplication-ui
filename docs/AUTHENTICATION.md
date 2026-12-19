# Authentication setup and operations

The application uses Spring Security, Spring JDBC, MySQL and the existing Next.js UI. No paid identity provider or SMS gateway is required. Provider free tiers have quotas; sending pauses rather than purchasing an upgrade automatically.

## Data and compatibility

Flyway V16 is additive. Existing users, IDs, roles, profiles and listings are preserved. Existing emails and mobile numbers remain unverified; the migration never assumes ownership. Existing password logins remain usable. New password accounts have `registration_pending=true` and cannot obtain or refresh sessions until email verification succeeds. The mobile field is collected without SMS and is never marked verified by these flows.

Pending registrations do not activate their submitted password until OTP verification. A fresh registration invalidates the previous registration challenge. Verified or legacy accounts cannot have their password/name overwritten by a registration request. Public responses do not confirm whether an account exists.

Existing users verify email in My profile ? Account security, after entering the current password. An unverified legacy account cannot be recovered using email ownership alone: sign in with the existing password first, or request an offline identity review from the website owner. Do not use an unverified email as sufficient evidence to reset an existing account.

## SMTP configuration

Use the backend environment, never NEXT_PUBLIC variables, source files or Git commits:

```dotenv
AUTH_MAIL_ENABLED=true
AUTH_MAIL_TRANSPORT=smtp
AUTH_MAIL_FROM=Kamrawala <verified-sender@example.com>
AUTH_MAIL_DAILY_LIMIT=280
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USERNAME=copy-the-SMTP-Login-from-Brevo
SMTP_PASSWORD=copy-the-SMTP-key-from-Brevo
SMTP_AUTH=true
SMTP_STARTTLS=true
SMTP_SSL=false
AUTH_OTP_SECRET=independent-random-secret-of-at-least-32-characters
```

Create a free Brevo account, verify the sender/domain, and copy **SMTP Login** and a scoped SMTP key from Settings ? SMTP & API. SMTP Login may differ from the sender or account email. Authenticate the sending domain with the DNS records Brevo supplies. Do not disable TLS/hostname checks in production. The app supplies multipart plain-text/HTML Kamrawala templates; SMTP debugging stays off. Connection, read and write timeouts are bounded.

For Gmail, use `smtp.gmail.com`, port 587, STARTTLS, the Gmail login and an App Password where supported. Use a verified sender the provider permits. Switching SMTP provider requires environment changes only. Gmail standard account passwords are not SMTP app credentials. No mobile number is verified through email.

### Render free hosting

Render documents blocked outbound SMTP ports 25, 465 and 587 on free web services. Keep SMTP as the default for local/VPS/compatible hosting; use Brevo's HTTPS API on the current free Render service:

```dotenv
AUTH_MAIL_ENABLED=true
AUTH_MAIL_TRANSPORT=brevo-api
AUTH_MAIL_FROM=Kamrawala <verified-sender@example.com>
BREVO_API_KEY=Brevo-transactional-API-key
AUTH_MAIL_DAILY_LIMIT=280
```

Brevo also supports SMTP port 2525 as an alternative to 587. The current deployment tries this with TLS and an email-readiness startup check. Use it only after verifying connectivity from the actual hosting environment; if it is blocked, use the HTTPS transport above. Set `AUTH_MAIL_CHECK_ON_START=true` in production so a failed email connection fails the new deployment before it serves traffic.

A Brevo SMTP key is **not** a Brevo API key. No paid Render upgrade is necessary for this transport. Keep provider quotas below the account's free allowance; quota exhaustion or delivery failure does not trigger billing. A failed queued email records only a generic audit event, with no code or provider credential. Ask the user to resend after the cooldown or retry after the outage. Emails are queued in a bounded in-process executor after the DB commit; a restart can interrupt a queued delivery, so users can resend after 60 seconds. There is no additional queue server or plaintext OTP storage.

## Google sign-in

Create a Google Cloud project and configure Google Auth Platform branding/audience and a **Web application OAuth client**. Add exact JavaScript origins:

- `http://localhost:3000` (or the local port in use)
- `http://127.0.0.1:3100` for local browser testing
- `https://roomkhojo-beta.vercel.app`
- The future production domain, including the correct HTTPS scheme

Set backend `GOOGLE_CLIENT_ID=the-web-client-id.apps.googleusercontent.com`. The frontend obtains the public client ID from `/api/v1/auth/options`. This integration uses Google Identity Services' ID-token callback; it does not need a client secret or a redirect URI. Production consent-screen/domain verification and test-user restrictions must match the Google project status. Only request Google identity/email/profile scopes; no Gmail or contacts access is requested.

Google's SDK sends the credential to the backend. Spring Security Nimbus verifies RS256 signatures against Google's cached HTTPS JWK set; the backend also validates issuer, audience, authorized party, expiration, issued-at, verified email, subject and a 5-minute server-issued single-use nonce bound to an HttpOnly cookie. The existing same-origin request-header protection applies. Identity is keyed by Google `sub`, never by email alone. Matching existing emails require the existing sign-in method plus explicit profile linking with the current password. Google sign-in does not bypass administrator MFA or give administrator permissions. Google-created profiles are asked to supply a mobile number; that number remains unverified.

If Google setup is missing or its script cannot load, normal email/password sign-in remains available and the UI gives a retry/configuration message. Do not claim Google production sign-in is verified until a real configured client successfully completes the provider flow.

## OTP and recovery

- Six cryptographically random digits; valid for 5 minutes.
- 60-second email resend cooldown; new challenges replace older ones.
- Five attempts per challenge, with persistent IP/email/account request limits.
- Only HMAC-SHA256 OTP digests are stored, bound to the challenge, purpose and user ID. `AUTH_OTP_SECRET` defaults to the existing JWT secret for compatibility; set an independent high-entropy value in production.
- Successful OTPs and exhausted challenges are deleted; scheduled cleanup removes expired OTPs, nonces and reset grants every minute and old rate buckets after two days.
- Verified password accounts receive a recovery OTP. Unknown, suspended and unverified accounts receive the same public response. Google-only accounts get sign-in guidance rather than a password reset.
- OTP verification creates a random, five-minute, single-use reset authorization, stored only as a digest. The browser holds it in memory, never a URL or localStorage. Password and confirmation must match and respect BCrypt's 72-byte limit.
- Reset increments the user's session version, revokes refresh/admin sessions and pending chat tickets, closes current chat sockets after commit, and sends an essential security notice. Old JWTs without a version remain compatible at version zero until that user's sessions are revoked.
- No OTP, password, provider secret or token is logged. Disable reverse-proxy/body debugging for auth endpoints. Do not put SMTP keys or reset codes into support tickets.

## Deployment

1. Take a database backup using the existing backup procedure.
2. Configure and verify mail delivery and Google origins/client ID first. Do not release mandatory OTP signup while mail is unconfigured.
3. Set production `COOKIE_SECURE=true`, existing `APP_ORIGIN`, JWT/database settings, mail settings, and an independent `AUTH_OTP_SECRET` in Render/VPS secrets. Keep all secrets out of Vercel public variables.
4. Deploy the backend; Flyway applies V16. Confirm `/healthz`, existing password login, and old listings. Deploy the frontend against the same API.
5. Verify a new account with an actual delivered OTP, resend/cooldown, a verified-account reset, rejection of the previous login/refresh session, Google sign-in and linking, and profile completion. Keep administrator MFA enabled.
6. On a future VPS, change only the frontend API origin, public origins/cookie settings, and SMTP/environment configuration. No provider-managed authentication database migration is needed.

## Tests

Run backend `mvnw.cmd test` (or `./mvnw test`). Local MySQL integration tests require the existing local test database environment and `RUN_ADMIN_DB_TESTS=true`. Integration fixtures roll back and must run only against localhost. The local SMTP test uses an ephemeral loopback server and never emails a real user. Optional `RUN_LIVE_SMTP_CHECK=true` validates configured SMTP credentials without sending email.

For actual local SMTP-backed browser integration, run `node scripts/test-smtp.cjs`. Start the local API with `SMTP_HOST=127.0.0.1`, `SMTP_PORT=2526`, `SMTP_AUTH=false`, `SMTP_STARTTLS=false`, `SMTP_SSL=false`, `AUTH_MAIL_ENABLED=true`, `AUTH_MAIL_TRANSPORT=smtp`, and `AUTH_MAIL_FROM=Kamrawala <test@example.invalid>`. These settings are test-only. The mailbox listens only on loopback, keeps messages in memory, and accepts only the reserved `example.invalid` domain. Set `RUN_AUTH_E2E=true` for `password-recovery-integration.spec.ts` and `RUN_COMM_E2E=true` for real chat tests. No actual user email is sent by these fixtures.

Run frontend `npm run lint`, `npm run build`, and Playwright `authentication.spec.ts` with the existing configuration. Browser fixtures cover signup/OTP/resend, recovery/password confirmation, profile verification, Google callback/profile completion and explicit Google linking. Backend tests cover real MySQL transitions, reset/session invalidation, legacy compatibility, duplicate prevention, OTP attempts/expiry, generic recovery and identity claims. Provider-facing Google tests still require a real authorized Google project/account.

References: [Brevo SMTP](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP), [Render outbound ports](https://render.com/docs/outbound-connections), [Google token validation](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token), [Spring email](https://docs.spring.io/spring-boot/reference/io/email.html).
