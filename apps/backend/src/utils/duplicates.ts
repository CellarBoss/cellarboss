import { db } from "./database.js";
import type { UntypedKysely } from "@schema/untyped.js";
import { stripDiacritics } from "../import/normalise/text.js";

/**
 * Thrown when a create or update would add a record that already exists.
 * The error middleware turns it into a 409 with this message.
 */
export class DuplicateRecordError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DuplicateRecordError";
  }
}

/**
 * The key two names are compared by: case, accents and spacing are ignored,
 * so "Château Margaux" and "chateau  margaux" are the same name.
 */
export function nameKey(value: string): string {
  return stripDiacritics(value).toLowerCase().replace(/\s+/g, " ").trim();
}

type NamedTable =
  | "country"
  | "grape"
  | "location"
  | "region"
  | "storage"
  | "winemaker"
  | "wine";

interface UniqueNameCheck {
  table: NamedTable;
  /** What the record is called in the error message, such as "winemaker". */
  label: string;
  name: string;
  /** Columns the name only has to be unique within. A null matches null. */
  scope?: Record<string, number | null>;
  /** Ends the error message, such as " for this winemaker". */
  scopeLabel?: string;
  /** The record being updated, which may keep its own name. */
  excludeId?: number;
}

/**
 * Throws a DuplicateRecordError if another record in the same scope already
 * has this name. The unique indexes on some tables only catch exact matches,
 * and other tables have none, so this check runs before every write.
 */
export async function assertUniqueName(check: UniqueNameCheck): Promise<void> {
  let query = (db as unknown as UntypedKysely)
    .selectFrom(check.table)
    .select(["id", "name"]);
  for (const [column, value] of Object.entries(check.scope ?? {})) {
    query =
      value === null
        ? query.where(column, "is", null)
        : query.where(column, "=", value);
  }
  if (check.excludeId !== undefined) {
    query = query.where("id", "!=", check.excludeId);
  }

  const key = nameKey(check.name);
  const rows = await query.execute();
  const match = rows.find((row) => nameKey(String(row.name)) === key);
  if (match) {
    throw new DuplicateRecordError(
      `A ${check.label} named "${String(match.name)}" already exists${check.scopeLabel ?? ""}`,
    );
  }
}

/** Throws a DuplicateRecordError if the wine already has this vintage. */
export async function assertUniqueVintage(
  wineId: number,
  year: number | null,
  excludeId?: number,
): Promise<void> {
  let query = db
    .selectFrom("vintage")
    .select("id")
    .where("wineId", "=", wineId);
  query =
    year === null
      ? query.where("year", "is", null)
      : query.where("year", "=", year);
  if (excludeId !== undefined) query = query.where("id", "!=", excludeId);

  if (await query.executeTakeFirst()) {
    throw new DuplicateRecordError(
      year === null
        ? "This wine already has a non-vintage entry"
        : `This wine already has a ${year} vintage`,
    );
  }
}
