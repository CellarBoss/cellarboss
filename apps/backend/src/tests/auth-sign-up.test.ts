import type { UntypedKysely } from "@schema/untyped.js";
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import type { auth as AuthType } from "@utils/auth.js";
import type { db as DbType } from "@utils/database.js";

/**
 * Checks who can create accounts, using the app's real auth config and admin
 * seed: strangers can't, the seed and admins can.
 *
 * SQLite-only, for the same reason as auth-schema-compatibility.test.ts: it
 * needs Better Auth's default table names in a throwaway database.
 */
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const authConfigPath = path.resolve(
  __dirname,
  "./fixtures/auth-plain.config.ts",
);

const originalDatabaseUrl = process.env.DATABASE_URL;
const databaseType = process.env.DATABASE_TYPE ?? "sqlite";

const ORIGIN = "http://localhost:3000";
const ADMIN = { email: "admin@cellarboss.org", password: "adminpassword" };

let auth: typeof AuthType;
let db: typeof DbType;
let sqliteFilePath: string;
let seedOutput: string;

function post(route: string, body: object, token?: string) {
  return auth.handler(
    new Request(`${ORIGIN}/api/auth/${route}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: ORIGIN,
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify(body),
    }),
  );
}

async function signIn(credentials: { email: string; password: string }) {
  const res = await post("sign-in/email", credentials);
  expect(res.status).toBe(200);
  return (await res.json()) as { token: string; user: { role: string } };
}

function findUser(email: string) {
  return (db as unknown as UntypedKysely)
    .selectFrom("user")
    .select(["email", "role"])
    .where("email", "=", email)
    .executeTakeFirst();
}

describe.runIf(databaseType === "sqlite")("account creation", () => {
  beforeAll(async () => {
    sqliteFilePath = path.join(
      os.tmpdir(),
      `cb-auth-sign-up-${Date.now()}-${process.pid}.sqlite`,
    );
    process.env.DATABASE_URL = sqliteFilePath;

    execSync(`auth migrate --yes --config "${authConfigPath}"`, {
      stdio: "inherit",
      env: process.env,
    });

    // The database URL is read on import, so load the app's modules afresh.
    vi.resetModules();
    ({ auth } = await import("@utils/auth.js"));
    ({ db } = await import("@utils/database.js"));

    const { seed } = await import("../seeds/000_admin_user.js");
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await seed(db as unknown as UntypedKysely);
    seedOutput = log.mock.calls.flat().join("\n");
    log.mockRestore();
  }, 30_000);

  afterAll(async () => {
    await db?.destroy();
    try {
      fs.rmSync(sqliteFilePath, { force: true });
    } catch {
      // best-effort
    }
    process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it("seeds an admin who can sign in", async () => {
    const { user } = await signIn(ADMIN);
    expect(user.role).toBe("admin");
  });

  it("keeps the seeded admin's password out of the logs", () => {
    expect(seedOutput).toContain(ADMIN.email);
    expect(seedOutput).not.toContain(ADMIN.password);
  });

  it("rejects public sign-up", async () => {
    const email = "stranger@example.com";
    const res = await post("sign-up/email", {
      name: "Stranger",
      email,
      password: "Stranger-password-1",
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      code: "EMAIL_PASSWORD_SIGN_UP_DISABLED",
    });
    expect(await findUser(email)).toBeUndefined();
  });

  it("rejects create-user without a session", async () => {
    const email = "no-session@example.com";
    const res = await post("admin/create-user", {
      name: "No Session",
      email,
      password: "No-session-password-1",
      role: "admin",
    });

    expect(res.status).toBe(401);
    expect(await findUser(email)).toBeUndefined();
  });

  it("lets an admin, but not a standard user, create users", async () => {
    const { token: adminToken } = await signIn(ADMIN);
    const member = {
      email: "member@example.com",
      password: "Member-password-1",
    };

    const created = await post(
      "admin/create-user",
      { ...member, name: "Member", role: "user" },
      adminToken,
    );
    expect(created.status).toBe(200);

    const { token: memberToken, user } = await signIn(member);
    expect(user.role).toBe("user");

    const email = "by-member@example.com";
    const refused = await post(
      "admin/create-user",
      { name: "By Member", email, password: "By-member-password-1" },
      memberToken,
    );
    expect(refused.status).toBe(403);
    expect(await findUser(email)).toBeUndefined();
  });
});
