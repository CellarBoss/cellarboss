# Backend (`apps/backend`)

## Tech Stack

| Category       | Technology                                  |
| -------------- | ------------------------------------------- |
| Runtime        | Node.js 20+                                 |
| Framework      | Hono with `@hono/node-server`               |
| Language       | TypeScript 5.9 (strict mode, ESNext target) |
| Build          | tsup (ESM output)                           |
| Database       | Kysely (SQLite, PostgreSQL, MySQL)          |
| Authentication | Better Auth with admin plugin               |
| Validation     | Zod + `@hono/zod-validator`                 |
| API Docs       | `@hono/zod-openapi` + Scalar UI             |
| Testing        | Vitest                                      |

## Environment

```
BETTER_AUTH_SECRET=<super-secret-code-that-must-be-the-same-elsewhere>
BETTER_AUTH_URL=http://localhost:3000
DATABASE_TYPE=sqlite
DATABASE_URL=database.sqlite
NODE_ENV=development
CORS=http://localhost:3000
UPLOAD_DIR=/path/to/uploads
MCP_ENABLED=false
IMPORT_PROXY_URL=http://proxy.internal:3128
```

`CORS` is a comma-separated list of web origins allowed to call the API. It defaults to `http://localhost:3000`. The same list is passed to Better Auth as its trusted origins, along with the mobile app's `cellarboss://` scheme (`MOBILE_APP_ORIGIN` in `src/utils/auth.ts`). The mobile app sends that scheme as its `Origin`, so it works without being added to `CORS`. Browsers can't send a custom-scheme origin, so trusting it doesn't weaken CSRF protection for the web frontend.

`IMPORT_PROXY_URL` is optional. When set, pages fetched for "Import from URL" go through that proxy (`http://`, `https://` or `socks5://`). Without it, the standard `HTTPS_PROXY` / `HTTP_PROXY` / `NO_PROXY` variables are honoured. The backend refuses to connect to private, loopback and link-local addresses itself, including for `NO_PROXY` hosts. Through a proxy it checks the address before sending the request, but the proxy makes the connection, so a proxy you configure should also block those ranges.

## Scripts

| Script               | Description                                    |
| -------------------- | ---------------------------------------------- |
| `pnpm dev`           | Start dev server with hot-reload (`tsx watch`) |
| `pnpm build`         | Build with tsup                                |
| `pnpm start`         | Run the built server                           |
| `pnpm test`          | Run Vitest tests                               |
| `pnpm test:coverage` | Run tests with v8 coverage report              |
| `pnpm test:ui`       | Open Vitest interactive UI                     |
| `pnpm auth:migrate`  | Run Better Auth migrations                     |
| `pnpm migrate`       | Run Kysely migrations to latest                |
| `pnpm migrate:down`  | Revert the last Kysely migration               |
| `pnpm seed`          | Seed the database with initial data            |
| `pnpm format`        | Format code with Prettier                      |
| `pnpm generate:docs` | Generate API documentation                     |
| `pnpm import:recon`  | Record a page as an import test fixture        |

## Architecture

```
src/
├── index.ts           # Entry point — creates Hono app, registers routes
├── controllers/       # Business logic (CRUD operations per entity)
├── import/            # Import from URL: extractors, site adapters, matching
├── routes/            # API route definitions with OpenAPI schemas
├── mcp/                # Optional read-only MCP server (server.ts, route.ts)
├── middleware/        # auth.ts, admin.ts, error.ts
├── schema/            # Kysely database table interfaces
├── openapi/           # OpenAPI helper utilities
├── utils/             # Database, auth, env, migration, startup utilities
├── migrations/        # Kysely migrations
├── seeds/             # Database seeders
└── tests/             # Vitest test suites + setup helpers
```

### API Design

The API is OpenAPI-first, using `@hono/zod-openapi` for spec generation. CRUD routes are created via a `createCrudRoutes()` helper. The OpenAPI spec is served at `/api/openapi.json` and a Scalar UI at `/api/docs`.

### Middleware

- Sign-in allows 5 failed attempts per account every 30 seconds (`src/utils/sign-in-limit.ts`), whatever address they come from. This replaces Better Auth's limit by client address for sign-in only. Counts are kept in memory
- Setting a password through `/api/auth/admin/set-user-password` ends that user's sessions, through an `after` hook in `src/utils/auth.ts`
- `requireAuth` — checks the session via Better Auth. It never renews the session: only `GET /api/auth/get-session` does, because its response carries the renewed cookie
- `requireAdmin` — checks the user has the `admin` role
- Error handler — maps Kysely errors and constraint violations to HTTP responses

## MCP Server

An optional [Model Context Protocol](https://modelcontextprotocol.io) server can be mounted at `/mcp`, gated by the `MCP_ENABLED` environment variable (default `false`). When enabled, it exposes twelve read-only tools:

| Tool                                                           | Shape                                                                                                                                                                                            |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `list_wines` / `get_wine`                                      | One row per **vintage** (`id` is the vintage id) with winemaker, region/country, grape varieties, drinking window, bottle counts by status, and tasting note `averageScore`/`noteCount` embedded |
| `list_bottles` / `get_bottle`                                  | One row per bottle with wine/vintage identity embedded plus a resolved `storagePath` (walks the storage parent chain, e.g. `"Cellar > Rack 3"`) and `location` name instead of raw ids           |
| `list_storages` / `get_storage`                                | Flat, backed directly by the storage controller                                                                                                                                                  |
| `list_locations` / `get_location`                              | Flat, backed directly by the location controller                                                                                                                                                 |
| `list_tasting_notes` / `get_tasting_note`                      | Flat, backed directly by the tasting note controller, with the author's name joined in                                                                                                           |
| `get_tasting_notes_for_vintage` / `get_tasting_notes_for_wine` | Tasting notes scoped to one vintage, or across every vintage of a wine                                                                                                                           |

The wine and bottle tools join across tables server-side (`src/mcp/queries.ts`) rather than returning raw single-table rows — this is a deliberate departure from the REST API, whose list/get endpoints are flat and left to the frontend to join client-side. An MCP client can't afford N round trips to resolve foreign keys the way a React page can, so the enrichment happens once in the query layer. Tasting note text is deliberately kept out of the wine enrichment (only the `averageScore`/`noteCount` aggregate is embedded) so a client has to make a deliberate call to read note content rather than pulling every note's full text into every wine listing.

The transport is stateless Streamable HTTP (`@hono/mcp` + `@modelcontextprotocol/sdk`) with no session tracking and no authentication — it's intended for trusted, internal-network use only (e.g. a local AI assistant talking to a self-hosted instance), not for exposure over the public internet.

- `src/mcp/server.ts` — the `McpServer` instance and tool registrations
- `src/mcp/route.ts` — mounts the `/mcp` route on the Hono app
- `src/mcp/queries.ts` — the enriched, joined queries backing the wine and bottle tools

## Database Support

The backend supports three database engines via Kysely with dialect switching based on the `DATABASE_TYPE` environment variable:

| Value      | Driver         | Connection string example                          |
| ---------- | -------------- | -------------------------------------------------- |
| `sqlite`   | better-sqlite3 | `database.sqlite` (file path) or `:memory:`        |
| `postgres` | pg             | `postgresql://user:pass@localhost:5432/cellarboss` |
| `mysql`    | mysql2         | `mysql://user:pass@localhost:3306/cellarboss`      |

Set `DATABASE_URL` to the appropriate connection string (or file path for SQLite).

### Database-agnostic helpers

Because SQLite, PostgreSQL, and MySQL differ in type syntax and query capabilities, two utility modules abstract the differences:

**Migration helpers** (`src/utils/migration-helpers.ts`) — dialect-aware column type functions used in migrations:

| Helper        | SQLite                              | PostgreSQL           | MySQL                                |
| ------------- | ----------------------------------- | -------------------- | ------------------------------------ |
| `addIdColumn` | `INTEGER PRIMARY KEY AUTOINCREMENT` | `SERIAL PRIMARY KEY` | `INTEGER AUTO_INCREMENT PRIMARY KEY` |
| `shortText`   | `text`                              | `text`               | `varchar(255)`                       |
| `longText`    | `text`                              | `text`               | `text`                               |
| `boolean`     | `integer`                           | `boolean`            | `tinyint(1)`                         |
| `decimal`     | `numeric(12,2)`                     | `numeric(12,2)`      | `numeric(12,2)`                      |
| `timestamp`   | `text`                              | `timestamptz`        | `datetime(3)`                        |
| `json`        | `text`                              | `jsonb`              | `json`                               |

**Query helpers** (`src/utils/query-helpers.ts`) — runtime coercion and insert/update abstractions:

| Function             | Purpose                                                                                |
| -------------------- | -------------------------------------------------------------------------------------- |
| `toBool(value)`      | Coerce boolean columns (PG returns `boolean`, MySQL/SQLite return `0/1`)               |
| `toNumber(value)`    | Coerce decimal columns (PG/MySQL return strings, SQLite returns numbers)               |
| `toISOString(value)` | Coerce timestamp columns (PG/MySQL return `Date`, SQLite returns strings)              |
| `insertReturning`    | Insert + return full row (uses `RETURNING` on SQLite/PG, `insertId` + select on MySQL) |
| `updateReturning`    | Update + return full row (uses `RETURNING` on SQLite/PG, select-after-update on MySQL) |

### Migrations

Each Kysely migration has `up()` and `down()` functions. All migrations use the migration helpers above for cross-database compatibility.

Migrations are run with:

```bash
pnpm migrate        # apply all pending
pnpm migrate:down   # revert last
```

Better Auth has its own migration step that must be run separately:

```bash
pnpm auth:migrate
```

### Seeding

Five seed files create initial data: an admin user, countries, grapes, regions, and default settings.

```bash
pnpm seed
```

## Testing

Tests use Vitest and run against all three database engines in CI. Locally, tests default to whichever engine is configured via `DATABASE_TYPE` / `DATABASE_URL` environment variables (SQLite `:memory:` if unset). Auth is mocked via `vi.spyOn(auth.api, "getSession")`.

For PostgreSQL and MySQL, tests run with `--no-file-parallelism` since they use a shared database instance. A `cleanDatabase` helper truncates all tables between test suites to ensure isolation.

```bash
pnpm test             # run all tests
pnpm test:coverage    # run with coverage
pnpm test:ui          # interactive UI
```

Test setup (`src/tests/setup.ts`) provides:

- Migration runner that initialises a fresh database per suite
- `cleanDatabase` helper that truncates all tables in FK-safe order
- Mock session creation helpers
- Test app factories (authenticated/unauthenticated Hono instances)
- Fixture helpers for creating test data (countries, regions, wines, etc.)

`access.test.ts` calls every endpoint, including Better Auth's, signed out and as a standard user. A new endpoint fails it until it requires sign-in or is added to one of the lists at the top of the file. Only add an endpoint to a public list if strangers are meant to use it.
