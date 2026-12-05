import { db } from "@utils/database.js";
import { insertReturning, updateReturning } from "@utils/query-helpers.js";
import { assertUniqueName } from "@utils/duplicates.js";
import type { CreateGrape, UpdateGrape } from "@cellarboss/types";

export async function list() {
  return await db.selectFrom("grape").selectAll().execute();
}

export async function getById(id: number) {
  return await db
    .selectFrom("grape")
    .selectAll()
    .where("id", "=", id)
    .executeTakeFirst();
}

export async function create(data: CreateGrape) {
  await assertUniqueName({ table: "grape", label: "grape", name: data.name });
  return await insertReturning(db, "grape", data);
}

export async function update(id: number, data: UpdateGrape) {
  if (data.name !== undefined) {
    await assertUniqueName({
      table: "grape",
      label: "grape",
      name: data.name,
      excludeId: id,
    });
  }
  return await updateReturning(db, "grape", id, data);
}

export async function remove(id: number) {
  return await db
    .deleteFrom("grape")
    .where("id", "=", id)
    .executeTakeFirstOrThrow();
}
