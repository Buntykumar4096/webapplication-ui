# Render backend deployment

Only free Render compute is authorized. `render.yaml` declares one Free Docker web service, no paid service and no disk.

## Database

Existing Aiven MySQL 8.4.13 service `mysql-2615f988` has a separate `roomkhojo` database. All seven Flyway migrations completed successfully on 12 December 2026. The database-connected local API returned health UP and properties HTTP 200. Existing databases were not modified.

The Docker runtime imports the public Aiven CA into Java's trust store. The Blueprint specifies the JDBC endpoint with `sslMode=VERIFY_IDENTITY` and application user `roomkhojo_app`. Set Render `MYSQL_PASSWORD` from ignored `.local-mysql/aiven-app.env`. This user has privileges only on `roomkhojo`.

The Aiven dashboard showed 30-day trial credits. Permanent free status is not verified. No plan/billing changes were made.

## Photos

The Blueprint selects `PHOTO_STORAGE=cloudinary`. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` as Render environment secrets. For local cloud testing, fill ignored `.local-mysql/cloudinary.env`. Never put API secrets into frontend variables or Git.

The backend sanitizes photos to JPEG and sends signed HTTPS upload requests to Cloudinary. Aiven stores the Cloudinary URL and file metadata, not photo bytes. The existing image endpoint serves these photos; only URLs from the configured Cloudinary account and the application's generated path are allowed. Transaction rollback requests deletion of uploaded assets. Cleanup is best effort: interrupted requests or cleanup outages can leave orphaned assets for later review.

Local development defaults to `PHOTO_STORAGE=local`. Switching providers does not automatically migrate existing local file references. The new cloud database has no legacy photos. Live Cloudinary upload/persistence verification requires account credentials and remains pending.

## Deployment and checks

`backend/Dockerfile` builds Java 17 and runs Maven tests. Docker is unavailable locally; verify the image build on Render. The API honors Render's PORT, forwarded HTTPS headers and secure refresh cookies. `/healthz` checks database connectivity.

Use only `Buntykumar4096/roomkhojo-backend`. Authenticated Render access remains required. The native CLI was blocked by Windows Application Control; use an authorized connector or dashboard.

After supplying secrets and deploying:

1. Verify `/healthz` and `/api/v1/properties`.
2. Set Vercel production `API_ORIGIN` to the Render HTTPS origin and redeploy the existing frontend.
3. Verify signup/login, room/photo upload, logout and image loading through the Vercel hostname.
4. Restart Render and confirm uploaded photos still load from Cloudinary.

No local user data or photos are automatically copied to the cloud database. Render Free sleeps after inactivity, so the next request can have a cold-start delay.

References: https://render.com/docs/free and https://cloudinary.com/documentation/upload_images
Cloudinary live verification (12 December 2026): `roomkhojo` API key was assigned the Manager folder role through Admin API, then the owner changed its global role back to Media Library User. A signed upload specifying `asset_folder=roomkhojo` succeeded, CDN GET returned 200, and signed destroy returned `ok`. The temporary test image was removed. Folder roles must be assigned through Admin API; Console folder sharing manages users/groups, not API keys.