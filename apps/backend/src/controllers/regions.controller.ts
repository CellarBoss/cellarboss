import { db } from "@utils/database.js";
import { insertReturning, updateReturning } from "@utils/query-helpers.js";
import { assertUniqueName } from "@utils/duplicates.js";
import type { CreateRegion, UpdateRegion } from "@cellarboss/types";

export async function list() {
  return await db.selectFrom("region").selectAll().execute();
}

export async function getById(id: number) {
  return await db
    .selectFrom("region")
    .selectAll()
    .where("id", "=", id)
    .executeTakeFirst();
}

function assertUniqueRegion(
  name: string,
  countryId: number,
  excludeId?: number,
) {
  return assertUniqueName({
    table: "region",
    label: "region",
    name,
    scope: { countryId },
    scopeLabel: " in this country",
    excludeId,
  });
}

export async function create(data: CreateRegion) {
  await assertUniqueRegion(data.name, data.countryId);
  return await insertReturning(db, "region", data);
}

export async function update(id: number, data: UpdateRegion) {
  if (data.name !== undefined || data.countryId !== undefined) {
    const current = await getById(id);
    if (current) {
      await assertUniqueRegion(
        data.name ?? current.name,
        data.countryId ?? current.countryId,
        id,
      );
    }
  }
  return await updateReturning(db, "region", id, data);
}

export async function remove(id: number) {
  return await db
    .deleteFrom("region")
    .where("id", "=", id)
    .executeTakeFirstOrThrow();
}
