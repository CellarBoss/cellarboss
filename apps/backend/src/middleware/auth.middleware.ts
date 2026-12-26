import { auth } from "@utils/auth.js";
import { logger } from "@utils/logger.js";
import type { Context, Next } from "hono";

export async function requireAuth(c: Context, next: Next) {
  try {
    // Only GET /api/auth/get-session may renew a session, because its response
    // carries the renewed cookie. Renewing here would extend the session in the
    // database while the client's cookie kept its old expiry.
    const session = await auth.api.getSession({
      headers: c.req.raw.headers,
      query: { disableRefresh: true },
    });

    if (!session) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    c.set("user", session.user);
    c.set("session", session.session);
    await next();
  } catch (err) {
    logger.withError(err as Error).warn("Auth session check failed");
    return c.json({ error: "Unauthorized" }, 401);
  }
}
