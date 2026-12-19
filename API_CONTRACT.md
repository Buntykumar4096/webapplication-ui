# API contract

Base path: `/api/v1`. JSON requests and responses use UTF-8. Errors have `status`, `message`, and `timestamp`. Protected endpoints require `Authorization: Bearer <accessToken>`. Access tokens expire after 15 minutes. Refresh credentials are opaque HttpOnly cookies and are rotated on use.

| Method | Path | Request | Success |
| --- | --- | --- | --- |
| POST | /auth/register | `{ "name", "email", "password" }` | 201, user ID and email |
| POST | /auth/login | `{ "email", "password" }` | 200, access token and refresh cookie |
| POST | /auth/refresh | refresh cookie | 200, new access token and rotated cookie |
| POST | /auth/logout | refresh cookie | 204, revoked and cleared cookie |
| GET | /auth/me | bearer token | 200, ID, name, email and roles |

Duplicate registration returns 409; invalid credentials or refresh return 401; invalid input returns 400. Never put refresh tokens in JavaScript storage. OpenAPI is generated at `/v3/api-docs` and Swagger UI at `/swagger-ui/index.html` on the backend. OTP is not yet implemented.

All API writes require the header `X-Requested-With: RoomKhojo`. Listing creation uses multipart fields `property` (JSON) and `images` (JPEG or PNG). Photos are validated, re-encoded as JPEG files under `UPLOAD_DIR`, and the database stores their storage keys; the API serves their URLs.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /properties | Search location, rent, type, coordinates and radius |
| GET | /properties/{id} | Listing details; active signed-in account required |
| GET | /properties/images/{id} | Listing photo |
| POST | /owner/properties | Create a listing and upload photos |
| GET | /owner/properties | Signed-in owner's listings |
| GET | /contact/{id} | Owner phone when explicitly consented |
| GET | /tenant/saved-properties | Saved listing IDs |
| GET | /tenant/saved-room-details | Saved listings |
| PUT / DELETE | /tenant/saved-properties/{id} | Save or remove a listing |

Room cards/search and cover images remain public. Anonymous search responses omit the owner note, street address, PIN code and coordinates. Listing details and the full photo gallery (`GET /properties/{id}/photos`) require an active authenticated session. Permanent poster/QR URLs are preserved; visitors see a login prompt and return to the same room after signing in. The phone-contact action is no longer displayed in the room UI. Suspension review is offered on sign-in only after a verified suspended-account response.
