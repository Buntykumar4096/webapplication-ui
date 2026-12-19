# Vercel frontend deployment

Production frontend: https://roomkhojo-beta.vercel.app

Vercel project: https://vercel.com/buntykumar4096s-projects/roomkhojo

Production API: https://roomkhojo-backend-zyhl.onrender.com (Render). MySQL is hosted on Aiven; room photos use Cloudinary. The frontend proxies authenticated API requests to the API using its production `API_ORIGIN`.

Deploy only `frontend/` to the Vercel scope `buntykumar4096s-projects`. The repository root contains local database credentials, database backups and uploaded photos and must not be uploaded as a frontend project.

The frontend has a Next.js Vercel configuration and upload exclusions. Build with `npm ci` and `npm run build`; use the supported default Node.js runtime. For a Git import, set Root Directory to `frontend`.

For a CLI deployment, run from `frontend`:

```powershell
npm.cmd exec --yes --package=vercel -- vercel login
npm.cmd exec --yes --package=vercel -- vercel deploy --prod --yes --scope buntykumar4096s-projects
```

Use the RoomKhojo project, not another existing application. The Vercel CLI stores the resulting link in ignored `.vercel/` metadata.

Set Vercel environment variable `API_ORIGIN` to the public HTTPS origin of the RoomKhojo Java API before building the connected site. Do not use localhost: it refers to Vercel's own server, not this development computer. Until a public backend is configured, the frontend can render but its API requests intentionally return a clear 503 response. Local development continues to proxy to `http://127.0.0.1:8080` by default.

The Java API/MySQL/photo storage are separate services and are not part of this frontend deployment. The API must use persistent storage and `COOKIE_SECURE=true` under HTTPS. Rebuild/redeploy the frontend after changing `API_ORIGIN`, as the rewrite is configured at build time.

## Communications release

See [COMMUNICATIONS.md](COMMUNICATIONS.md) for WebSocket, VAPID, retention and deployment verification details. Production requires `COMMUNICATION_ALLOWED_ORIGINS=https://roomkhojo-beta.vercel.app`, stable backend VAPID secrets and frontend `NEXT_PUBLIC_WS_URL=wss://roomkhojo-backend-zyhl.onrender.com/ws/communications`. The additive V13/V14 Flyway migrations run on backend startup. Keep existing JWT, MFA and database/photo credentials unchanged.
