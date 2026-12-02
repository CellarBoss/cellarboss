import { db } from "@utils/database.js";
import { insertReturning, updateReturning } from "@utils/query-helpers.js";
import { assertUniqueName } from "@utils/duplicates.js";
import type { CreateStorage, UpdateStorage } from "@cellarboss/types";

export async function list() {
  return await db.selectFrom("storage").selectAll().execute();
}

export async function getById(id: number) {
  return await db
    .selectFrom("storage")
    .selectAll()
    .where("id", "=", id)
    .executeTakeFirst();
}

/** Storage names only clash within the same location and parent. */
function assertUniqueStorage(
  name: string,
  locationId: number | null,
  parent: number | null,
  excludeId?: number,
) {
  return assertUniqueName({
    table: "storage",
    label: "storage",
    name,
    scope: { locationId, parent },
    scopeLabel: parent === null ? " in this location" : " in this storage",
    excludeId,
  });
}

export async function create(data: CreateStorage) {
  await assertUniqueStorage(data.name, data.locationId, data.parent);
  return await insertReturning(db, "storage", data);
}

export async function update(id: number, data: UpdateStorage) {
  if (
    data.name !== undefined ||
    data.locationId !== undefined ||
    data.parent !== undefined
  ) {
    const current = await getById(id);
    if (current) {
      await assertUniqueStorage(
        data.name ?? current.name,
        data.locationId !== undefined ? data.locationId : current.locationId,
        data.parent !== undefined ? data.parent : current.parent,
        id,
      );
    }
  }
  return await updateReturning(db, "storage", id, data);
}

export async function remove(id: number) {
  return await db
    .deleteFrom("storage")
    .where("id", "=", id)
    .executeTakeFirstOrThrow();
}
