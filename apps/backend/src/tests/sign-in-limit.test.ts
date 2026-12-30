import { beforeEach, describe, expect, it } from "vitest";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { auth } from "@utils/auth.js";
import {
  allowSignInAttempt,
  clearSignInAttempts,
  MAX_SIGN_IN_ATTEMPTS,
  SIGN_IN_WINDOW_MS,
} from "@utils/sign-in-limit.js";

describe("allowSignInAttempt", () => {
  const EMAIL = "limit@example.com";
  const START = 1_000_000;

  beforeEach(() => clearSignInAttempts(EMAIL));

  function useUpAttempts() {
    for (let i = 0; i < MAX_SIGN_IN_ATTEMPTS; i++) {
      expect(allowSignInAttempt(EMAIL, START + i)).toBe(true);
    }
  }

  it("refuses further attempts until the window ends", () => {
    useUpAttempts();
    expect(allowSignInAttempt(EMAIL, START + 100)).toBe(false);
    expect(allowSignInAttempt(EMAIL, START + SIGN_IN_WINDOW_MS - 1)).toBe(
      false,
    );
    expect(allowSignInAttempt(EMAIL, START + SIGN_IN_WINDOW_MS)).toBe(true);
  });

  it("treats different capitalisation as the same account", () => {
    useUpAttempts();
    expect(allowSignInAttempt(EMAIL.toUpperCase(), START + 100)).toBe(false);
  });

  it("keeps an account blocked while many others are tried", () => {
    useUpAttempts();
    for (let i = 0; i < 20_000; i++) {
      allowSignInAttempt(`made-up-${i}`, START + 50);
    }
    expect(allowSignInAttempt(EMAIL, START + 100)).toBe(false);
  });

  it("doesn't affect other accounts", () => {
    useUpAttempts();
    expect(allowSignInAttempt("other@example.com", START + 100)).toBe(true);
  });
});

describe("sign-in", () => {
  const ORIGIN = "http://localhost:3000";
  const PASSWORD = "a-long-password-1";

  // The app's real auth settings on an in-memory store. Better Auth's own
  // limits are only on by default in production.
  const testAuth = betterAuth({
    ...auth.options,
    rateLimit: { ...auth.options.rateLimit, enabled: true },
    baseURL: ORIGIN,
    secret: "test-secret-that-is-at-least-32-characters-long",
    database: memoryAdapter({
      user: [],
      session: [],
      account: [],
      verification: [],
    }),
  });

  let users = 0;

  async function createUser() {
    const email = `sign-in-${users++}@example.com`;
    await testAuth.api.createUser({
      body: { email, password: PASSWORD, name: "Test", role: "user" },
    });
    return email;
  }

  let requests = 0;

  // Each request claims a different address, as an attacker could
  const signIn = (email: string, password: string) =>
    testAuth.handler(
      new Request(`${ORIGIN}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: ORIGIN,
          "X-Forwarded-For": `198.51.100.${requests++}`,
        },
        body: JSON.stringify({ email, password }),
      }),
    );

  it("blocks an account after repeated failures, but not other accounts", async () => {
    const [target, other] = [await createUser(), await createUser()];

    // Sent together, so none can slip past while another is being checked
    const failures = await Promise.all(
      Array.from({ length: MAX_SIGN_IN_ATTEMPTS + 3 }, () =>
        signIn(target, "wrong-password"),
      ),
    );
    const statuses = failures.map((res) => res.status).sort();
    expect(statuses).toEqual([
      ...Array(MAX_SIGN_IN_ATTEMPTS).fill(401),
      ...Array(3).fill(429),
    ]);

    const blocked = await signIn(target, PASSWORD);
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toMatchObject({
      code: "TOO_MANY_SIGN_IN_ATTEMPTS",
    });

    expect((await signIn(other, PASSWORD)).status).toBe(200);
  });

  it("starts counting again after a successful sign-in", async () => {
    const email = await createUser();

    for (let round = 0; round < 2; round++) {
      for (let i = 0; i < MAX_SIGN_IN_ATTEMPTS - 1; i++) {
        expect((await signIn(email, "wrong-password")).status).toBe(401);
      }
      expect((await signIn(email, PASSWORD)).status).toBe(200);
    }
  });
});
