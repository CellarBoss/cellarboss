import { db } from "@utils/database.js";
import { insertReturning, updateReturning } from "@utils/query-helpers.js";
import { assertUniqueName } from "@utils/duplicates.js";
import type { CreateLocation, UpdateLocation } from "@cellarboss/types";

export async function list() {
  return await db.selectFrom("location").selectAll().execute();
}

export async function getById(id: number) {
  return await db
    .selectFrom("location")
    .selectAll()
    .where("id", "=", id)
    .executeTakeFirst();
}

export async function create(data: CreateLocation) {
  await assertUniqueName({
    table: "location",
    label: "location",
    name: data.name,
  });
  return await insertReturning(db, "location", data);
}

export async function update(id: number, data: UpdateLocation) {
  if (data.name !== undefined) {
    await assertUniqueName({
      table: "location",
      label: "location",
      name: data.name,
      excludeId: id,
    });
  }
  return await updateReturning(db, "location", id, data);
}

export async function remove(id: number) {
  return await db
    .deleteFrom("location")
    .where("id", "=", id)
    .executeTakeFirstOrThrow();
}
