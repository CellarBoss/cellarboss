import type { UntypedKysely } from "@schema/untyped.js";
import { sql } from "kysely";
import { dialect } from "@utils/migration-helpers.js";

/**
 * Adds the unique indexes that migration 011 left out, so the database backs
 * up the duplicate checks in the API (#1409), as it already does for
 * countries, grapes, locations and regions.
 *
 * An existing install may already hold exact duplicates, which would stop the
 * index from being created. Rather than delete or merge anything, every copy
 * after the oldest is renamed with a " (2)", " (3)"… suffix, leaving the user
 * to tidy them up. Grouping uses the database's own comparison, so on MySQL
 * names that differ only by case are renamed too, matching its index.
 *
 * Vintages get no index: a duplicate vintage has no name to rename, and a
 * unique index treats NULLs as distinct so it couldn't cover non-vintage
 * entries anyway. The API check covers them. The same NULL rule means the
 * storage index only covers storages with both a location and a parent; the
 * API check covers the rest.
 *
 * Down drops the indexes but can't undo the renames.
 */

const MAX_NAME_LENGTH = 255;

interface Target {
  table: string;
  index: string;
  /** Columns the name only has to be unique within. */
  scope: string[];
}

const TARGETS: Target[] = [
  { table: "winemaker", index: "idx_winemaker_name", scope: [] },
  { table: "wine", index: "idx_wine_wineMakerId_name", scope: ["wineMakerId"] },
  {
    table: "storage",
    index: "idx_storage_locationId_parent_name",
    scope: ["locationId", "parent"],
  },
];

type Row = Record<string, unknown>;

/** Restricts a query to the rows that share `row`'s scope. */
function inScope<
  Q extends {
    where(column: string, op: string, value: unknown): Q;
  },
>(query: Q, scope: string[], row: Row): Q {
  let scoped = query;
  for (const column of scope) {
    const value = row[column];
    scoped =
      value === null
        ? scoped.where(column, "is", null)
        : scoped.where(column, "=", value);
  }
  return scoped;
}

function withSuffix(name: string, n: number): string {
  const suffix = ` (${n})`;
  let head = name.slice(0, MAX_NAME_LENGTH - suffix.length);
  // Don't leave half of a surrogate pair behind when truncating.
  if (/[\uD800-\uDBFF]$/.test(head)) head = head.slice(0, -1);
  return head + suffix;
}

async function renameDuplicates(db: UntypedKysely, target: Target) {
  const { table, scope } = target;
  const groups = await db
    .selectFrom(table)
    .select([...scope, "name"])
    .groupBy([...scope, "name"])
    .having(sql`count(*)`, ">", 1)
    .execute();

  for (const group of groups) {
    const rows = await inScope(
      db.selectFrom(table).select(["id", "name"]),
      scope,
      group,
    )
      .where("name", "=", group.name)
      .orderBy("id")
      .execute();

    // Shared across the group so each copy starts after the last suffix used.
    let n = 2;
    for (const row of rows.slice(1)) {
      let candidate = withSuffix(String(row.name), n);
      while (
        await inScope(db.selectFrom(table).select("id"), scope, group)
          .where("name", "=", candidate)
          .executeTakeFirst()
      ) {
        candidate = withSuffix(String(row.name), ++n);
      }
      await db
        .updateTable(table)
        .set({ name: candidate })
        .where("id", "=", row.id)
        .execute();
      n++;
    }
  }
}

export async function up(db: UntypedKysely): Promise<void> {
  for (const target of TARGETS) {
    await renameDuplicates(db, target);
    await db.schema
      .createIndex(target.index)
      .on(target.table)
      .columns([...target.scope, "name"])
      .unique()
      .execute();
  }
}

export async function down(db: UntypedKysely): Promise<void> {
  for (const target of TARGETS) {
    // Only MySQL takes (and needs) the table name.
    const drop = db.schema.dropIndex(target.index);
    await (dialect === "mysql" ? drop.on(target.table) : drop).execute();
  }
}
