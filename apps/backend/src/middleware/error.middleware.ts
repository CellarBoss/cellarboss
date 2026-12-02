import type { Context } from "hono";
import { NoResultError } from "kysely";
import { DuplicateRecordError } from "@utils/duplicates.js";

function isUniqueConstraintError(
  err: Error & { code?: unknown; errno?: unknown },
): boolean {
  // SQLite
  if (err.code === "SQLITE_CONSTRAINT_UNIQUE") return true;
  // PostgreSQL
  if (err.code === "23505") return true;
  // MySQL
  if (err.errno === 1062) return true;
  return false;
}

export function errorHandler(err: Error, c: Context) {
  c.var.logger?.withError(err).error(`[${c.req.method}] ${c.req.path}`);

  if (err instanceof NoResultError) {
    return c.json({ error: "Not found" }, 404);
  }

  if (err instanceof DuplicateRecordError) {
    return c.json({ error: err.message }, 409);
  }

  if (isUniqueConstraintError(err)) {
    return c.json({ error: "A record with these values already exists" }, 409);
  }

  return c.json({ error: "Internal server error" }, 500);
}
