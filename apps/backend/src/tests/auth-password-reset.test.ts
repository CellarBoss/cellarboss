import { beforeEach, describe, expect, it } from "vitest";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { auth } from "@utils/auth.js";

const ORIGIN = "http://localhost:3000";
const ADMIN = { email: "admin@example.com", password: "admin-password-1" };
const MEMBER = { email: "member@example.com", password: "member-password-1" };
const NEW_PASSWORD = "a-new-password-1";

// The app's real auth settings on an in-memory store
function createTestAuth() {
  return betterAuth({
    ...auth.options,
    baseURL: ORIGIN,
    secret: "test-secret-that-is-at-least-32-characters-long",
    database: memoryAdapter({
      user: [],
      session: [],
      account: [],
      verification: [],
    }),
  });
}

describe("admin password reset", () => {
  let testAuth: ReturnType<typeof createTestAuth>;
  let adminId: string;
  let memberId: string;

  beforeEach(async () => {
    testAuth = createTestAuth();
    const create = async (
      user: { email: string; password: string },
      role: "admin" | "user",
    ) =>
      (await testAuth.api.createUser({ body: { ...user, name: role, role } }))
        .user.id;
    adminId = await create(ADMIN, "admin");
    memberId = await create(MEMBER, "user");
  });

  const post = (route: string, body: object, token?: string) =>
    testAuth.handler(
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

  async function signIn(user: { email: string; password: string }) {
    const res = await post("sign-in/email", user);
    expect(res.status).toBe(200);
    return ((await res.json()) as { token: string }).token;
  }

  const resetPassword = (userId: string, token: string, newPassword: string) =>
    post("admin/set-user-password", { userId, newPassword }, token);

  const isSignedIn = async (token: string) =>
    (await testAuth.api.getSession({
      headers: new Headers({ Authorization: `Bearer ${token}` }),
    })) !== null;

  it("ends all of the user's sessions, but not the admin's", async () => {
    const adminToken = await signIn(ADMIN);
    const memberTokens = [await signIn(MEMBER), await signIn(MEMBER)];

    const res = await resetPassword(memberId, adminToken, NEW_PASSWORD);

    expect(res.status).toBe(200);
    for (const token of memberTokens) {
      expect(await isSignedIn(token)).toBe(false);
    }
    expect(await isSignedIn(adminToken)).toBe(true);
    await signIn({ ...MEMBER, password: NEW_PASSWORD });
  });

  it("keeps an admin signed in where they reset their own password", async () => {
    const current = await signIn(ADMIN);
    const other = await signIn(ADMIN);

    const res = await resetPassword(adminId, current, NEW_PASSWORD);

    expect(res.status).toBe(200);
    expect(await isSignedIn(current)).toBe(true);
    expect(await isSignedIn(other)).toBe(false);
  });

  it("leaves sessions alone when the reset is refused", async () => {
    const adminToken = await signIn(ADMIN);
    const memberToken = await signIn(MEMBER);

    const tooShort = await resetPassword(memberId, adminToken, "short");
    expect(tooShort.status).toBe(400);
    const notAdmin = await resetPassword(adminId, memberToken, NEW_PASSWORD);
    expect(notAdmin.status).toBe(403);

    expect(await isSignedIn(adminToken)).toBe(true);
    expect(await isSignedIn(memberToken)).toBe(true);
  });
});
