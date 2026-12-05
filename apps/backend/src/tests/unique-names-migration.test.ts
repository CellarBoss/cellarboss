import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import type { UntypedKysely } from "@schema/untyped.js";
import { runMigrations, cleanDatabase } from "./setup";
import { db } from "@utils/database.js";
import { up, down } from "../migrations/020_unique_names.js";

/**
 * Migration 020 renames exact duplicates that an install already holds, then
 * adds unique indexes. Each test undoes the migration, inserts duplicates
 * the indexes would reject, and runs it again.
 */

const untyped = db as unknown as UntypedKysely;

async function names(table: "winemaker" | "wine" | "storage") {
  const rows = await db
    .selectFrom(table)
    .select(["id", "name"])
    .orderBy("id")
    .execute();
  return rows.map((row) => row.name);
}

async function insertMakerWithId(name: string): Promise<number> {
  await db.insertInto("winemaker").values({ name }).execute();
  const found = await db
    .selectFrom("winemaker")
    .select("id")
    .orderBy("id", "desc")
    .executeTakeFirstOrThrow();
  return found.id;
}

async function insertLocation(name: string): Promise<number> {
  await db.insertInto("location").values({ name }).execute();
  const found = await db
    .selectFrom("location")
    .select("id")
    .where("name", "=", name)
    .executeTakeFirstOrThrow();
  return found.id;
}

async function insertStorage(
  name: string,
  locationId: number | null,
  parent: number | null,
): Promise<number> {
  await db.insertInto("storage").values({ name, locationId, parent }).execute();
  const found = await db
    .selectFrom("storage")
    .select("id")
    .orderBy("id", "desc")
    .executeTakeFirstOrThrow();
  return found.id;
}

describe("migration 020: unique names", () => {
  beforeAll(async () => {
    await runMigrations(db);
  });

  beforeEach(async () => {
    await cleanDatabase(db);
    await down(untyped);
  });

  it("renames every copy after the oldest", async () => {
    for (let i = 0; i < 3; i++) await insertMakerWithId("Penfolds");
    await insertMakerWithId("Opus One");
    await up(untyped);
    expect(await names("winemaker")).toEqual([
      "Penfolds",
      "Penfolds (2)",
      "Penfolds (3)",
      "Opus One",
    ]);
  });

  it("skips a suffix that is already taken", async () => {
    await insertMakerWithId("Opus One");
    await insertMakerWithId("Opus One");
    await insertMakerWithId("Opus One (2)");
    await up(untyped);
    expect(await names("winemaker")).toEqual([
      "Opus One",
      "Opus One (3)",
      "Opus One (2)",
    ]);
  });

  it("keeps a truncated name valid when it ends in an emoji", async () => {
    const name = "a".repeat(250) + "🍷";
    await insertMakerWithId(name);
    await insertMakerWithId(name);
    await up(untyped);
    const renamed = (await names("winemaker"))[1];
    expect(renamed).toBe("a".repeat(250) + " (2)");
  });

  it("only renames wines that share a winemaker", async () => {
    const penfolds = await insertMakerWithId("Penfolds");
    const opus = await insertMakerWithId("Opus One");
    for (const wineMakerId of [penfolds, penfolds, opus]) {
      await db
        .insertInto("wine")
        .values({ name: "Reserve", wineMakerId, regionId: null, type: "red" })
        .execute();
    }
    await up(untyped);
    expect(await names("wine")).toEqual(["Reserve", "Reserve (2)", "Reserve"]);
  });

  it("only renames storages that share a location and parent", async () => {
    const cellar = await insertLocation("Cellar");
    const garage = await insertLocation("Garage");
    const rack = await insertStorage("Rack", cellar, null);
    await insertStorage("Rack", cellar, null);
    await insertStorage("Rack", garage, null);
    await insertStorage("Shelf", cellar, rack);
    await insertStorage("Shelf", cellar, rack);
    await up(untyped);
    expect(await names("storage")).toEqual([
      "Rack",
      "Rack (2)",
      "Rack",
      "Shelf",
      "Shelf (2)",
    ]);
  });

  it("makes the database reject an exact duplicate", async () => {
    await up(untyped);
    await insertMakerWithId("Penfolds");
    await expect(
      db.insertInto("winemaker").values({ name: "Penfolds" }).execute(),
    ).rejects.toThrow();
  });
});
