# Backend conventions

RoomKhojo follows the feature-oriented Java 17 / Spring Boot / Maven structure in the supplied Plasmit backend. Use four-space indentation, explicit imports, constructor injection, Java records for DTOs, and named JDBC parameters with SQL text blocks. There is no JPA or Lombok.

```text
backend/
  .mvn/wrapper/                  Maven wrapper configuration
  mvnw, mvnw.cmd, pom.xml
  src/main/java/com/roomkhojo/
    auth/
      controller/               HTTP routes and refresh-cookie handling
      dto/request/              Validated registration/login requests
      dto/response/             Public identity and token responses
      repository/               Named-parameter identity/refresh SQL
      service/                  Authentication, token rotation and JWTs
    property/
      controller/               Room, contact, saved-room and image routes
      dto/request/              Creation and search inputs
      dto/response/             Public room/contact responses
      mapper/                   JDBC row-to-response mapping
      repository/               Room queries and legacy image migration SQL
      service/                  Search rules, creation and image processing
    common/storage/             Filesystem storage and rollback cleanup
    config/                     Spring security configuration
    security/                   Bearer-token and request-header filters
  src/main/resources/
    application.yml
    db/migration/               Versioned Flyway database migrations
  src/test/java/com/roomkhojo/    Tests mirror feature/layer packages
  uploads/                      Runtime photo files, excluded from Git
```

Controllers only handle HTTP concerns and delegate to services. Services own business rules and transaction boundaries. Repositories own all SQL and use `NamedParameterJdbcTemplate`; row mapping lives in a mapper. Do not put SQL into controllers, services or security filters.

Existing `/api/v1` routes, JSON field names, HTTP statuses and HttpOnly refresh cookies remain compatible with the frontend. RoomKhojo keeps its own authentication and schema rather than importing Plasmit hospital tenancy or Keycloak requirements. Flyway remains the single source of executed schema migrations; existing applied migrations must not be edited or duplicated into another executable SQL directory.

Photos are decoded and re-encoded before storage in `backend/uploads`. MySQL stores the generated storage key, endpoint URL and file metadata. Property creation and role assignment share a transaction; failed transactions remove newly written photo files. Refresh credentials are hashed in MySQL and rotated under a row lock. See [DATABASE.md](DATABASE.md) for the live reference conventions and local schema.

From `backend`, run:

```powershell
.\mvnw.cmd '-Dmaven.repo.local=D:\roomwali\.m2repo' clean verify
```

Stop the running RoomKhojo JAR before replacing it on Windows. Start MySQL and the packaged backend with `scripts/start-local.ps1` from the project root. See the root README for environment configuration. Run `npm.cmd test` from `frontend` for the local MySQL-backed browser workflow after packaging and starting the backend.

`location/controller` and `location/service` handle authenticated GPS-to-address lookup. The owner explicitly requests this with the location button; manual city/locality never triggers a lookup. The server forwards coordinates to OpenStreetMap Nominatim, with user authorization recorded in the development session. Results are editable. The client makes at most one address request per button click; it does not geocode continuous GPS updates. The single API instance limits provider traffic to one request/second and caches up to 500 results for 24 hours. The UI attributes OpenStreetMap. `GEOCODING_URL` can switch the Nominatim-compatible provider without a code change. Multiple API instances require a shared limiter/cache or dedicated provider. Follow the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/). If the provider is unavailable or has incomplete address coverage, the owner can still enter city/locality manually.
