# Render free backend deployment

The account owner authorized free services only. The root `render.yaml` now declares one Free Docker web service and no paid services or disks.

## Remaining prerequisites

Deployment is not ready for real room uploads yet. Render Free has an ephemeral filesystem: uploaded photos disappear on restart, redeploy or idle shutdown. An external persistent photo-storage adapter must be configured and tested before enabling uploads online. The current backend still uses local file storage.

An external persistent MySQL database is also required. Supply `DATABASE_URL` as a JDBC MySQL URL with the provider-required TLS options, plus `MYSQL_USER` and `MYSQL_PASSWORD`, using Render secret environment settings. Do not commit credentials. Validate Flyway migrations against the chosen provider before deployment; a MySQL-compatible provider must not be assumed fully compatible without testing.

Render Free Postgres is not a replacement for this MySQL application and expires after 30 days. No paid fallback is authorized.

## Build and integration

`backend/Dockerfile` builds Java 17 with Maven and runs tests. The API honors Render's `PORT`, forwarded HTTPS headers and secure refresh cookies. `/healthz` checks database connectivity. The Docker image has not been built locally because Docker is unavailable.

Use only the `Buntykumar4096` GitHub account for the private source repository. Render access must be connected before provisioning. The native Render CLI was blocked by Windows Application Control; use an authorized connection or dashboard.

After external storage is configured and the service is healthy:

1. Verify `/healthz` and `/api/v1/properties`.
2. Set Vercel production `API_ORIGIN` to the Render HTTPS origin and redeploy the existing frontend.
3. Verify signup/login, listing/photo upload, logout and photo persistence after a service restart through the Vercel hostname.

No local accounts, photos or database backups are automatically migrated.

Render Free limitations: https://render.com/docs/free

## Existing Aiven service verified on 12 December 2026

Service `mysql-2615f988` (MySQL 8.4.13) now has a separate `roomkhojo` database. All seven Flyway migrations completed successfully; nine tables including migration history exist. The API connected with `sslMode=VERIFY_IDENTITY`; `/healthz` returned UP and the properties endpoint returned HTTP 200. Existing databases were not modified.

The Docker runtime imports the supplied public Aiven CA into Java's trust store. The Blueprint contains the nonsecret JDBC endpoint and application username. Set Render `MYSQL_PASSWORD` from the ignored local `.local-mysql/aiven-app.env`, not from the Aiven administrator account. This generated user has privileges only on `roomkhojo`.

The supplied dashboard showed an active 30-day trial with trial credits. This service has not been verified as permanently free. No plan or billing changes were made. Review the Aiven service cost before relying on it beyond the trial.

The successful cloud-database API test ran locally; the backend is not yet deployed on Render. Persistent photo storage and authenticated Render access remain prerequisites. Credentials and trust-store files remain ignored; only the public CA certificate is committed.