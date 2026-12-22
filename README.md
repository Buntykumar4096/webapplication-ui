# RoomKhojo

Next.js frontend and Spring Boot / MySQL backend. Registration, login, room creation with photos, location search, contact and saved rooms use the database. This is an initial implementation, not production-ready. Earlier browser-only demo accounts and rooms are not migrated automatically.

## Setup

Requires Java 17, Maven 3.9+, Node.js 20+ and MySQL 8.4. Copy `.env.example` to `.env`, replace passwords and set a random JWT secret of at least 32 bytes. Start MySQL using `docker compose --env-file .env up -d`, or create the database and user in an existing MySQL server.

On this workspace, a local MySQL instance and private configuration have been initialized under `.local-mysql`. To restart the local database and packaged API after a reboot, run `powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1`. Start the frontend separately. The local credentials are in `.local-mysql/local.env`; keep this file private and do not commit it. This local instance is for development only.

In PowerShell set `MYSQL_USER`, `MYSQL_PASSWORD`, `JWT_SECRET`, and `COOKIE_SECURE=false` for local HTTP. Run `mvn spring-boot:run` from `backend`. Flyway creates the schema. Set `DATABASE_URL` if your database is not on localhost.

In another terminal run `npm.cmd install` then `npm.cmd run dev` from `frontend`. Open the printed URL. The frontend proxies `/api` to localhost:8080 by default; set `API_ORIGIN` to change it. Swagger UI is at http://localhost:8080/swagger-ui/index.html. API writes require `X-Requested-With: RoomKhojo`.

## Limitations

Images are re-encoded and stored as files in the directory configured by `UPLOAD_DIR` (default `backend/uploads` when the API is started from `backend`). MySQL stores only their storage keys; the API serves image URLs. Back up the photo directory together with the database and use persistent shared storage in multi-server deployments. Existing database image blobs are migrated to files on startup. Phone numbers are shown to signed-in users only when the owner consents. Nearby distances are straight-line estimates. Exact coordinates are not returned publicly.

OTP, email verification, password recovery, listing editing, moderation, enquiries, visits, rate limiting, production storage, backups and full security and integration testing remain to be implemented. Do not deploy publicly before those controls, HTTPS and a security review are in place.

Run `.\mvnw.cmd test` in backend and `npm.cmd run typecheck` in frontend. Broader backend integration coverage is still required.

Backend structure and coding conventions are documented in [docs/BACKEND.md](docs/BACKEND.md). It follows the supplied Plasmit feature/layer pattern with controllers, services, named-parameter JDBC repositories, request/response DTOs, row mappers and shared security/storage code.

The local database now follows conventions inspected from the live Pimed schema: descriptive unsigned IDs, audit columns, microsecond timestamps, named relationships and photo file metadata. See [docs/DATABASE.md](docs/DATABASE.md).

Start the integrated frontend, backend and local database together:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-local.ps1 -IncludeFrontend
```

Open `http://localhost:3000`. The script checks API readiness and the frontend API proxy. Use `-FrontendPort 3001` if needed. Browser requests use the same-origin `/api/v1` proxy; the API stores account/listing data in local MySQL and serves uploaded photo files.

Frontend organization and commands are documented in [docs/FRONTEND.md](docs/FRONTEND.md). The frontend has a database-backed browser workflow test (`npm test` after `npm run build`) covering signup/login, owner photo upload, profile cards, location/budget search, saved rooms and owner contact. This test cleans up its own accounts and photos.

Upcoming vacancy lifecycle, availability filters, owner controls and notification integration are documented in [docs/UPCOMING_VACANCY.md](docs/UPCOMING_VACANCY.md).
>>>>>>> origin/main
