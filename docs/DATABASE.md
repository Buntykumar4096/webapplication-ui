# RoomKhojo database

The live `pimed` schema was inspected through the supplied SSH tunnel using the read-only account on 12 December 2026. Only table definitions and information-schema metadata were read; no patient or application records were copied and no remote writes were performed.

RoomKhojo uses local MySQL on `127.0.0.1:3306`, database `roomkhojo`. The remote database is only a design reference, not a runtime dependency. Credentials remain in the ignored `.local-mysql/local.env`; do not put them into source control.

## Reference conventions applied

- InnoDB, `utf8mb4_unicode_ci`, unsigned BIGINT identifiers with descriptive primary-key names.
- Named foreign keys and unique constraints, explicit relationship deletion rules.
- `DATETIME(6)` creation/update timestamps and nullable actor references (`created_by_user_id`, `updated_by_user_id`).
- Role code/display name, active flags, account last-login timestamp.
- Photo file URL, storage key, stored filename, MIME type, byte count, checksum and uploader references.
- Transactional audit events for registration, successful login, listing creation, saving and removing saved rooms. Passwords, tokens and phone numbers are not included in audit summaries.

Hospital, branch and clinical tenancy columns are specific to Pimed and are not part of this RoomKhojo marketplace. Local BCrypt/JWT identity remains supported. Public JSON still uses `id` and `name` even though database columns use descriptive names.

## Current tables

| Table | Primary key | Purpose |
| --- | --- | --- |
| users | user_id | Shared owner/searcher identity |
| roles | role_id | TENANT, OWNER, ADMIN roles |
| user_roles | user_role_id | Unique user/role assignments |
| refresh_tokens | refresh_token_id | Hashed rotating refresh credentials |
| properties | property_id | Owner listings and searchable location/rent |
| property_images | property_image_id | Photo references and metadata |
| saved_properties | saved_property_id | Unique user/room bookmarks |
| audit_logs | audit_log_id | Account and marketplace actions |

Flyway's `flyway_schema_history` tracks applied migrations. V1–V3 remain immutable. V4 upgrades the existing schema without dropping application tables or data. A private pre-upgrade backup is stored under `.local-mysql/roomkhojo-before-v4.sql`. MySQL DDL is not transactional: take a backup and stop the previous application before applying a schema-changing migration.

Photos remain separate JPEG files in `backend/uploads`; MySQL stores references and metadata. `image_data` is retained only as a nullable compatibility column for the legacy startup migration and is NULL for all new uploads. Back up the upload directory with the database.

V5 makes coordinates optional as a pair. A manually entered city/locality is sufficient to create a listing. Nearby search combines GPS radius matches with any matching city, locality, address or PIN code from the reverse-geocoded location; manually located listings can therefore appear without coordinates. In-radius GPS matches rank first. Budget and category constraints apply to both groups. GPS address autofill is available separately.

V6 adds optional owner-entered `address` (up to 300 characters) and `pin_code` (six digits, first digit nonzero). PIN code is indexed and included in location text searches. Both fields are returned in room details; GPS lookup fills them when the provider supplies them.

The schema-only snapshot in `backend/sql_ddl/roomkhojo_schema.sql` is for inspection and database tooling. Application deployment uses Flyway, not the snapshot, so migration history stays authoritative.

Start the local database and packaged API:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-local.ps1
```
