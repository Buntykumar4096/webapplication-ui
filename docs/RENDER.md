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
