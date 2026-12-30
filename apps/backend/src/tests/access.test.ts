import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { inspectRoutes } from "hono/dev";
import type { app as AppType } from "../index.js";
import type { auth as AuthType } from "@utils/auth.js";
import type { db as DbType } from "@utils/database.js";

/**
 * Checks what people can reach without an account, and as a standard user.
 *
 * The endpoints come from the running app and Better Auth, not from a list
 * kept here, so a new endpoint fails these tests until it either requires
 * sign-in or is added to a list below. Only add one to a public list if
 * strangers are meant to use it.
 *
 * SQLite-only, for the same reason as auth-schema-compatibility.test.ts: it
 * needs Better Auth's default table names in a throwaway database.
 */

// importing index.ts must not open a port
vi.mock("@hono/node-server", () => ({ serve: vi.fn() }));

/** App endpoints that anyone can use. */
const PUBLIC_ROUTES = [
  "GET /",
  "GET /api/docs",
  "GET /api/openapi.json",
  "GET /api/settings",
  "GET /api/settings/:key",
  "GET /api/version",
  "ALL /mcp", // off unless MCP_ENABLED is set
];

/** App endpoints that only administrators can use. */
const ADMIN_ROUTES = [
  "GET /api/user/:id",
  "PUT /api/settings/:key",
  "PUT /api/user/:id",
];

/** Better Auth endpoints that anyone can use. */
const PUBLIC_AUTH_ROUTES = [
  "GET /callback/:id",
  "GET /error",
  "GET /get-session",
  "GET /ok",
  "GET /reset-password/:token",
  "GET /verify-email",
  "POST /callback/:id",
  "POST /get-session",
  "POST /reset-password",
  "POST /sign-in/email",
  "POST /sign-out",
];

/** Better Auth endpoints that are switched off, and the error they return. */
const DISABLED_AUTH_ROUTES: Record<string, string> = {
  "GET /delete-user/callback": "NOT_FOUND",
  "POST /request-password-reset": "RESET_PASSWORD_DISABLED",
  "POST /send-verification-email": "VERIFICATION_EMAIL_NOT_ENABLED",
  "POST /sign-in/social": "PROVIDER_NOT_FOUND",
  "POST /sign-up/email": "EMAIL_PASSWORD_SIGN_UP_DISABLED",
};

/** Better Auth admin endpoints that a standard user may call. */
const ADMIN_AUTH_ROUTES_FOR_USERS = [
  "POST /admin/has-permission", // only says what the caller can do
  "POST /admin/stop-impersonating", // only ends the caller's own session
];

/**
 * Better Auth checks the input before the session, so an empty request can't
 * show whether an endpoint is protected. These values are valid for them all,
 * apart from the ones in STRICT_INPUT, which reject unknown fields.
 */
const INPUT = {
  callbackURL: "/",
  currentPassword: "Stranger-password-1",
  data: {},
  email: "stranger@example.com",
  id: "1",
  name: "Stranger",
  newEmail: "stranger2@example.com",
  newPassword: "Stranger-password-2",
  password: "Stranger-password-1",
  permissions: { user: ["list"] },
  provider: "google",
  role: "admin",
  sessionToken: "1",
  token: "1",
  userId: "1",
};
const STRICT_INPUT = { accountId: "1" };
const STRICT_ROUTES = [
  "GET /account-info",
  "POST /get-access-token",
  "POST /refresh-token",
  "POST /unlink-account",
];

const ORIGIN = "http://localhost:3000";
const MEMBER = { email: "member@example.com", password: "Member-password-1" };

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const authConfigPath = path.resolve(
  __dirname,
  "./fixtures/auth-plain.config.ts",
);
const originalDatabaseUrl = process.env.DATABASE_URL;
const databaseType = process.env.DATABASE_TYPE ?? "sqlite";

let app: typeof AppType;
let auth: typeof AuthType;
let db: typeof DbType;
let sqliteFilePath: string;
let memberToken: string;

function request(route: string, input: object = {}, token?: string) {
  const [method, routePath] = route.split(" ");
  const url = new URL(routePath.replace(/:\w+/g, "1"), ORIGIN);
  const hasBody = method !== "GET";
  if (!hasBody) {
    for (const [key, value] of Object.entries(input)) {
      if (typeof value === "string") url.searchParams.set(key, value);
    }
  }
  return app.request(url.href, {
    method: method === "ALL" ? "POST" : method,
    headers: {
      "Content-Type": "application/json",
      Origin: ORIGIN,
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: hasBody ? JSON.stringify(input) : undefined,
  });
}

function authRequest(route: string, token?: string) {
  const input = STRICT_ROUTES.includes(route) ? STRICT_INPUT : INPUT;
  return request(route.replace(" ", " /api/auth"), input, token);
}

/** The app's own endpoints, such as "GET /api/wine/:id". */
function appRoutes(): string[] {
  const routes = inspectRoutes(app)
    // Middleware on a wildcard path isn't an endpoint
    .filter((route) => !(route.isMiddleware && route.path.endsWith("*")))
    .map((route) => `${route.method} ${route.path}`)
    .filter((route) => route !== "ALL /api/auth/*"); // see authRoutes()
  return [...new Set(routes)];
}

/** Better Auth's endpoints, such as "POST /sign-in/email". */
function authRoutes(): string[] {
  type Endpoint = {
    path?: string;
    options: {
      method: string | string[];
      metadata?: { SERVER_ONLY?: boolean };
    };
  };
  return (Object.values(auth.api) as unknown as Endpoint[])
    .filter(({ path, options }) => path && !options.metadata?.SERVER_ONLY)
    .flatMap(({ path, options }) =>
      [options.method].flat().map((method) => `${method} ${path}`),
    );
}

/** Sends each request and returns the routes that didn't answer `status`. */
async function routesWithout(
  status: number,
  routes: string[],
  send: (route: string) => Response | Promise<Response>,
) {
  const others: string[] = [];
  for (const route of routes) {
    const res = await send(route);
    if (res.status !== status) others.push(`${route} returned ${res.status}`);
  }
  return others;
}

describe.runIf(databaseType === "sqlite")("endpoint access", () => {
  beforeAll(async () => {
    sqliteFilePath = path.join(
      os.tmpdir(),
      `cb-access-${Date.now()}-${process.pid}.sqlite`,
    );
    process.env.DATABASE_URL = sqliteFilePath;
    vi.stubEnv("MCP_ENABLED", "true");
    vi.stubEnv("LOG_LEVEL", "error"); // one line per request is a lot here

    execSync(`auth migrate --yes --config "${authConfigPath}"`, {
      stdio: "inherit",
      env: process.env,
    });

    // The settings are read on import, so load the app's modules afresh.
    vi.resetModules();
    ({ auth } = await import("@utils/auth.js"));
    ({ db } = await import("@utils/database.js"));
    ({ app } = await import("../index.js"));

    const { runMigrations } = await import("./setup.js");
    await runMigrations(db);

    await auth.api.createUser({
      body: { ...MEMBER, name: "Member", role: "user" },
    });
    const res = await request("POST /api/auth/sign-in/email", MEMBER);
    ({ token: memberToken } = (await res.json()) as { token: string });
  }, 30_000);

  afterAll(async () => {
    await db?.destroy();
    try {
      fs.rmSync(sqliteFilePath, { force: true });
    } catch {
      // best-effort
    }
    process.env.DATABASE_URL = originalDatabaseUrl;
    vi.unstubAllEnvs();
  });

  it("only lists endpoints that exist", () => {
    expect(appRoutes()).toEqual(
      expect.arrayContaining([...PUBLIC_ROUTES, ...ADMIN_ROUTES]),
    );
    expect(authRoutes()).toEqual(
      expect.arrayContaining([
        ...PUBLIC_AUTH_ROUTES,
        ...Object.keys(DISABLED_AUTH_ROUTES),
        ...ADMIN_AUTH_ROUTES_FOR_USERS,
        ...STRICT_ROUTES,
      ]),
    );
  });

  describe("signed out", () => {
    it("can't use the app's endpoints, apart from the public ones", async () => {
      const routes = appRoutes().filter((r) => !PUBLIC_ROUTES.includes(r));
      expect(await routesWithout(401, routes, request)).toEqual([]);
    });

    it("can't use Better Auth's endpoints, apart from the public ones", async () => {
      const routes = authRoutes().filter(
        (r) => !PUBLIC_AUTH_ROUTES.includes(r) && !(r in DISABLED_AUTH_ROUTES),
      );
      expect(await routesWithout(401, routes, (r) => authRequest(r))).toEqual(
        [],
      );
    });

    it.each(Object.entries(DISABLED_AUTH_ROUTES))(
      "%s is switched off",
      async (route, code) => {
        const res = await authRequest(route);
        expect(await res.json()).toMatchObject({ code });
      },
    );
  });

  describe("standard user", () => {
    it("is refused by exactly the app's admin endpoints", async () => {
      const refused: string[] = [];
      for (const route of appRoutes()) {
        const { status } = await request(route, {}, memberToken);
        // A 401 would mean the session didn't work and the test proves nothing
        expect(status, route).not.toBe(401);
        if (status === 403) refused.push(route);
      }
      expect(refused.sort()).toEqual(ADMIN_ROUTES);
    });

    it("can't use Better Auth's admin endpoints", async () => {
      const routes = authRoutes().filter(
        (r) =>
          r.includes(" /admin/") && !ADMIN_AUTH_ROUTES_FOR_USERS.includes(r),
      );
      expect(
        await routesWithout(403, routes, (r) => authRequest(r, memberToken)),
      ).toEqual([]);
    });
  });
});
