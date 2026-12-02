import { OpenAPIHono } from "@hono/zod-openapi";
import { Kysely, sql } from "kysely";
import {
  Migrator,
  type Migration,
  type MigrationProvider,
} from "kysely/migration";
import { vi } from "vitest";
import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import type { Database } from "@schema/database.js";
import { auth } from "@utils/auth.js";
import { shortText } from "@utils/migration-helpers.js";
import { env } from "@utils/env.js";
import { errorHandler } from "@middleware/error.middleware.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Custom migration provider that handles Windows ESM imports correctly
class CustomMigrationProvider implements MigrationProvider {
  constructor(private readonly migrationFolder: string) {}

  async getMigrations(): Promise<Record<string, Migration>> {
    const migrations: Record<string, Migration> = {};
    const files = await fs.readdir(this.migrationFolder);

    for (const fileName of files) {
      if (fileName.endsWith(".ts") || fileName.endsWith(".js")) {
        const migrationName = fileName.replace(/\.(ts|js)$/, "");
        const filePath = path.join(this.migrationFolder, fileName);
        const fileUrl = pathToFileURL(filePath).href;
        const migration = await import(fileUrl);
        migrations[migrationName] = migration;
      }
    }

    return migrations;
  }
}

// Run migrations on a test database
export async function runMigrations(db: Kysely<Database>): Promise<void> {
  // The "user" table is managed by Better Auth, not by app migrations, but
  // migrations 013/015 declare FK references to user.id. PostgreSQL and MySQL
  // validate FK targets at DDL time, so the table must exist before those
  // migrations run.
  await ensureUserTable(db);

  const migrationFolder = path.resolve(__dirname, "../migrations");

  const migrator = new Migrator({
    db,
    provider: new CustomMigrationProvider(migrationFolder),
  });

  const { error } = await migrator.migrateToLatest();

  if (error) {
    console.error("Failed to run test migrations:", error);
    throw error;
  }
}

// Clean all table data (FK-safe order: children first)
export async function cleanDatabase(db: Kysely<Database>): Promise<void> {
  const tables = [
    "tastingNote",
    "bottle",
    "winegrape",
    "image",
    "vintage",
    "wine",
    "winemaker",
    "storage",
    "region",
    "country",
    "grape",
    "location",
    "setting",
    "preference",
    "user", // created by createTestUser, not migrations
  ];
  // Storage rows can point at each other through `parent`. MySQL checks that
  // foreign key row by row during a delete, so unlink them first.
  try {
    await sql`update storage set parent = null`.execute(db);
  } catch {
    // Table may not exist yet
  }
  for (const table of tables) {
    try {
      await sql`delete from ${sql.table(table)}`.execute(db);
    } catch {
      // Table may not exist yet (e.g. user table on first run)
    }
  }
}

// Create test app instance (unauthenticated)
// Uses the production error handler so tests see the same status codes.
export function createTestApp() {
  const app = new OpenAPIHono();
  app.onError(errorHandler);
  return app;
}

// Create mock session data
export function createMockSession(
  userId: string = "test-user-1",
  email: string = "test@example.com",
  role: string = "admin",
) {
  return {
    session: {
      id: `session-${userId}`,
      userId,
      token: `token-${userId}`,
      createdAt: new Date(),
      updatedAt: new Date(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
    user: {
      id: userId,
      email,
      emailVerified: true,
      name: "Test User",
      createdAt: new Date(),
      updatedAt: new Date(),
      role,
      banned: null,
      banReason: null,
    },
  };
}

// Create authenticated test app (mocks auth.api.getSession)
export function createTestAppWithAuth(
  userId: string = "test-user-1",
  email: string = "test@example.com",
) {
  const app = createTestApp();

  // Mock the auth.api.getSession method to return our mock session
  const mockSession = createMockSession(userId, email);
  vi.spyOn(auth.api, "getSession").mockResolvedValue(mockSession);

  return app;
}

// Create authenticated test app with a non-admin user
export function createTestAppWithNonAdmin(
  userId: string = "test-user-2",
  email: string = "user@example.com",
) {
  const app = createTestApp();

  const mockSession = createMockSession(userId, email, "user");
  vi.spyOn(auth.api, "getSession").mockResolvedValue(mockSession);

  return app;
}

// Test fixture helpers - Create prerequisite records for testing
export async function createTestCountry(
  db: Kysely<Database>,
  name: string = "Test Country",
) {
  const query = db.insertInto("country").values({ name });
  await (
    env.DATABASE_TYPE === "mysql"
      ? query.ignore()
      : query.onConflict((oc) => oc.column("name").doNothing())
  ).execute();
  return await db
    .selectFrom("country")
    .select("id")
    .where("name", "=", name)
    .executeTakeFirstOrThrow();
}

export async function createTestLocation(
  db: Kysely<Database>,
  name: string = "Test Location",
) {
  const query = db.insertInto("location").values({ name });
  await (
    env.DATABASE_TYPE === "mysql"
      ? query.ignore()
      : query.onConflict((oc) => oc.column("name").doNothing())
  ).execute();
  return await db
    .selectFrom("location")
    .select("id")
    .where("name", "=", name)
    .executeTakeFirstOrThrow();
}

export async function createTestGrape(
  db: Kysely<Database>,
  name: string = "Test Grape",
) {
  const query = db.insertInto("grape").values({ name });
  await (
    env.DATABASE_TYPE === "mysql"
      ? query.ignore()
      : query.onConflict((oc) => oc.column("name").doNothing())
  ).execute();
  return await db
    .selectFrom("grape")
    .select("id")
    .where("name", "=", name)
    .executeTakeFirstOrThrow();
}

export async function createTestWineMaker(
  db: Kysely<Database>,
  name: string = "Test WineMaker",
) {
  const query = db.insertInto("winemaker").values({ name });
  await (
    env.DATABASE_TYPE === "mysql"
      ? query.ignore()
      : query.onConflict((oc) => oc.column("name").doNothing())
  ).execute();
  return await db
    .selectFrom("winemaker")
    .select("id")
    .where("name", "=", name)
    .orderBy("id", "desc")
    .executeTakeFirstOrThrow();
}

export async function createTestRegion(
  db: Kysely<Database>,
  countryId: number,
  name: string = "Test Region",
) {
  const query = db.insertInto("region").values({ name, countryId });
  await (
    env.DATABASE_TYPE === "mysql"
      ? query.ignore()
      : query.onConflict((oc) => oc.columns(["name", "countryId"]).doNothing())
  ).execute();
  return await db
    .selectFrom("region")
    .select("id")
    .where("name", "=", name)
    .where("countryId", "=", countryId)
    .executeTakeFirstOrThrow();
}

export async function createTestStorage(
  db: Kysely<Database>,
  locationId: number | null = null,
  name: string = "Test Storage",
) {
  await db
    .insertInto("storage")
    .values({ name, locationId, parent: null })
    .execute();
  return await db
    .selectFrom("storage")
    .select("id")
    .where("name", "=", name)
    .orderBy("id", "desc")
    .executeTakeFirstOrThrow();
}

export async function createTestWine(
  db: Kysely<Database>,
  wineMakerId: number,
  regionId: number | null = null,
  name: string = "Test Wine",
) {
  const query = db
    .insertInto("wine")
    .values({ name, wineMakerId, regionId, type: "red" });
  await (
    env.DATABASE_TYPE === "mysql"
      ? query.ignore()
      : query.onConflict((oc) =>
          oc.columns(["wineMakerId", "name"]).doNothing(),
        )
  ).execute();
  return await db
    .selectFrom("wine")
    .select("id")
    .where("name", "=", name)
    .where("wineMakerId", "=", wineMakerId)
    .orderBy("id", "desc")
    .executeTakeFirstOrThrow();
}

export async function createTestVintage(
  db: Kysely<Database>,
  wineId: number,
  year: number | null = 2020,
) {
  await db
    .insertInto("vintage")
    .values({ wineId, year, drinkFrom: null, drinkUntil: null })
    .execute();
  return await db
    .selectFrom("vintage")
    .select("id")
    .where("wineId", "=", wineId)
    .where("year", "=", year)
    .orderBy("id", "desc")
    .executeTakeFirstOrThrow();
}

/** Create the Better Auth user table schema (not managed by app migrations) */
async function ensureUserTable(db: Kysely<Database>): Promise<void> {
  await db.schema
    .createTable("user")
    .ifNotExists()
    .addColumn("id", shortText(), (col) => col.primaryKey())
    .addColumn("name", shortText(), (col) => col.notNull())
    .addColumn("email", shortText(), (col) => col.notNull().unique())
    .addColumn("emailVerified", "integer", (col) => col.notNull().defaultTo(0))
    .addColumn("image", shortText())
    .addColumn("createdAt", shortText(), (col) => col.notNull())
    .addColumn("updatedAt", shortText(), (col) => col.notNull())
    .addColumn("role", shortText(), (col) => col.defaultTo("user"))
    .addColumn("banned", "integer")
    .addColumn("banReason", shortText())
    .addColumn("banExpires", shortText())
    .execute();
}

/** Create the Better Auth user table (if needed) and seed a test user */
export async function createTestUser(
  db: Kysely<Database>,
  id: string = "test-user-1",
  name: string = "Test User",
  email: string = "test@example.com",
) {
  await ensureUserTable(db);

  const query = db.insertInto("user").values({
    id,
    name,
    email,
    emailVerified: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    role: "admin",
  });
  await (
    env.DATABASE_TYPE === "mysql"
      ? query.ignore()
      : query.onConflict((oc) => oc.column("id").doNothing())
  ).execute();
}
