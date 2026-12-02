import { db } from "@utils/database.js";
import { insertReturning, updateReturning } from "@utils/query-helpers.js";
import { assertUniqueName } from "@utils/duplicates.js";
import type { CreateWineMaker, UpdateWineMaker } from "@cellarboss/types";

export async function list() {
  return await db.selectFrom("winemaker").selectAll().execute();
}

export async function getById(id: number) {
  return await db
    .selectFrom("winemaker")
    .selectAll()
    .where("id", "=", id)
    .executeTakeFirst();
}

export async function create(data: CreateWineMaker) {
  await assertUniqueName({
    table: "winemaker",
    label: "winemaker",
    name: data.name,
  });
  return await insertReturning(db, "winemaker", data);
}

export async function update(id: number, data: UpdateWineMaker) {
  if (data.name !== undefined) {
    await assertUniqueName({
      table: "winemaker",
      label: "winemaker",
      name: data.name,
      excludeId: id,
    });
  }
  return await updateReturning(db, "winemaker", id, data);
}

export async function remove(id: number) {
  return await db
    .deleteFrom("winemaker")
    .where("id", "=", id)
    .executeTakeFirstOrThrow();
}
