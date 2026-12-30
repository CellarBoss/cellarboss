import { betterAuth } from "better-auth";
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
  isAPIError,
} from "better-auth/api";
import { admin, bearer } from "better-auth/plugins";
import { getDialect } from "@db";
import { env } from "./env";
import { allowSignInAttempt, clearSignInAttempts } from "./sign-in-limit";

/**
 * Origin sent by the CellarBoss mobile app, built from the Expo `scheme` in
 * apps/mobile/app.config.ts. Browsers can never send a custom-scheme origin,
 * so trusting it does not weaken CSRF protection for the web frontend.
 */
export const MOBILE_APP_ORIGIN = "cellarboss://";

/** Splits the comma-separated `CORS` setting into individual web origins. */
export function parseOrigins(cors: string | undefined): string[] {
  return (cors ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/**
 * Origins for the CORS middleware. Only the web frontend makes cross-origin
 * browser requests, so the mobile app's origin is deliberately left out.
 */
export function getCorsOrigins(
  cors: string | undefined,
  nodeEnv: string,
): string[] {
  return parseOrigins(
    cors || (nodeEnv === "development" ? "http://localhost:3000" : ""),
  );
}

export function getTrustedOrigins(cors: string | undefined): string[] {
  return [...parseOrigins(cors || "http://localhost:3000"), MOBILE_APP_ORIGIN];
}

const SIGN_IN_PATH = "/sign-in/email";

const beforeAuthRequest = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== SIGN_IN_PATH) return;

  const email: unknown = ctx.body?.email;
  if (typeof email === "string" && !allowSignInAttempt(email)) {
    throw new APIError("TOO_MANY_REQUESTS", {
      code: "TOO_MANY_SIGN_IN_ATTEMPTS",
      message: "Too many sign-in attempts. Please wait a moment and try again.",
    });
  }
});

const afterAuthRequest = createAuthMiddleware(async (ctx) => {
  if (isAPIError(ctx.context.returned)) return;

  if (ctx.path === SIGN_IN_PATH) {
    clearSignInAttempts(ctx.body.email);
  }

  // Better Auth keeps a user's sessions when an admin sets their password. End
  // them, so whoever was signed in needs the new password. An admin who resets
  // their own password stays signed in where they did it.
  if (ctx.path === "/admin/set-user-password") {
    const current = await getSessionFromCtx(ctx);
    await ctx.context.adapter.deleteMany({
      model: "session",
      where: [
        { field: "userId", value: ctx.body.userId },
        ...(current
          ? [
              {
                field: "token",
                operator: "ne" as const,
                value: current.session.token,
              },
            ]
          : []),
      ],
    });
  }
});

export const auth = betterAuth({
  basePath: "/api/auth",
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: getTrustedOrigins(env.CORS),
  database: {
    dialect: getDialect(),
    type: env.DATABASE_TYPE,
  },
  emailAndPassword: {
    enabled: true,
    // Accounts are only created by an admin (or the seed). Without this,
    // anyone who can reach the server can register and read the cellar.
    disableSignUp: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days, renewed as the session is used
  },
  rateLimit: {
    customRules: {
      // Better Auth limits sign-in by client address, which it can't tell
      // reliably here: visitors through the web app all look the same, and
      // direct callers can make one up. sign-in-limit.ts limits by account.
      [SIGN_IN_PATH]: false,
    },
  },
  hooks: {
    before: beforeAuthRequest,
    after: afterAuthRequest,
  },
  plugins: [
    admin({
      defaultRole: "user",
    }),
    bearer(),
  ],
});
