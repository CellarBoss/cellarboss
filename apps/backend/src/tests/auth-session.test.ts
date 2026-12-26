import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { Hono } from "hono";
import { auth } from "@utils/auth.js";
import { requireAuth } from "@middleware/auth.middleware.js";

const DAY = 24 * 60 * 60 * 1000;
const START = new Date("2026-01-01T12:00:00Z");

describe("session renewal", () => {
  // The real session settings on an in-memory store, so the test exercises
  // Better Auth's own renewal logic without a migrated database.
  const testAuth = betterAuth({
    basePath: "/api/auth",
    baseURL: "http://localhost:5000",
    secret: "test-secret-that-is-at-least-32-characters-long",
    database: memoryAdapter({
      user: [],
      session: [],
      account: [],
      verification: [],
    }),
    emailAndPassword: { enabled: true },
    session: auth.options.session,
  });

  const app = new Hono();
  app.get("/api/wine", requireAuth, (c) => c.json([]));

  let users = 0;

  async function signUp(rememberMe: boolean) {
    const res = await testAuth.handler(
      new Request("http://localhost:5000/api/auth/sign-up/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Test",
          email: `test-${users++}@example.com`,
          password: "a-long-password",
          rememberMe,
        }),
      }),
    );
    expect(res.status).toBe(200);
    return res.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; ");
  }

  const callApi = (cookie: string) =>
    app.request("/api/wine", { headers: { cookie } });

  const getSession = (cookie: string) =>
    testAuth.handler(
      new Request("http://localhost:5000/api/auth/get-session", {
        headers: { cookie },
      }),
    );

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: START });
    vi.spyOn(auth.api, "getSession").mockImplementation(
      testAuth.api.getSession as typeof auth.api.getSession,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("sends the renewed cookie even when an API call comes first", async () => {
    const cookie = await signUp(true);
    vi.setSystemTime(START.getTime() + 2 * DAY);

    expect((await callApi(cookie)).status).toBe(200);

    const res = await getSession(cookie);
    expect(res.headers.get("set-cookie")).toContain(
      `Max-Age=${(30 * DAY) / 1000}`,
    );
    const { session } = await res.json();
    expect(new Date(session.expiresAt).getTime()).toBe(
      START.getTime() + 32 * DAY,
    );
  });

  it("expires a remembered session after 30 days without use", async () => {
    const cookie = await signUp(true);

    vi.setSystemTime(START.getTime() + 29 * DAY);
    expect((await callApi(cookie)).status).toBe(200);

    vi.setSystemTime(START.getTime() + 31 * DAY);
    expect((await callApi(cookie)).status).toBe(401);
  });

  it("expires a session that isn't remembered after a day", async () => {
    const cookie = await signUp(false);

    vi.setSystemTime(START.getTime() + DAY / 2);
    expect((await callApi(cookie)).status).toBe(200);
    expect((await getSession(cookie)).headers.get("set-cookie")).toBeNull();

    vi.setSystemTime(START.getTime() + 1.1 * DAY);
    expect((await callApi(cookie)).status).toBe(401);
  });
});
