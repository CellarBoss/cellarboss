import { db } from "@utils/database.js";
import { insertReturning, updateReturning } from "@utils/query-helpers.js";
import { assertUniqueName } from "@utils/duplicates.js";
import {
  bottleCountsByWineIds,
  emptyBottleCounts,
  tastingNoteCountsByWineIds,
  vintageCountsByWineIds,
} from "@utils/aggregates.js";
import type {
  CreateWine,
  UpdateWine,
  Wine,
  WineDetail,
} from "@cellarboss/types";

export async function list(): Promise<WineDetail[]> {
  const rows = await db.selectFrom("wine").selectAll().execute();
  return await withCounts(rows, undefined);
}

export async function getById(id: number): Promise<WineDetail | undefined> {
  const row = await db
    .selectFrom("wine")
    .selectAll()
    .where("id", "=", id)
    .executeTakeFirst();
  if (!row) return undefined;
  const [detail] = await withCounts([row], [id]);
  return detail;
}

async function withCounts(
  rows: Wine[],
  wineIds: number[] | undefined,
): Promise<WineDetail[]> {
  if (rows.length === 0) return [];
  const [vintageCounts, bottleCounts, noteCounts] = await Promise.all([
    vintageCountsByWineIds(wineIds),
    bottleCountsByWineIds(wineIds),
    tastingNoteCountsByWineIds(wineIds),
  ]);
  return rows.map((row) => ({
    ...row,
    vintagesCount: vintageCounts.get(row.id) ?? 0,
    tastingNotesCount: noteCounts.get(row.id) ?? 0,
    bottles: bottleCounts.get(row.id) ?? emptyBottleCounts(),
  }));
}

/** Wine names only clash within the same winemaker. */
function assertUniqueWine(
  name: string,
  wineMakerId: number,
  excludeId?: number,
) {
  return assertUniqueName({
    table: "wine",
    label: "wine",
    name,
    scope: { wineMakerId },
    scopeLabel: " for this winemaker",
    excludeId,
  });
}

export async function create(data: CreateWine) {
  await assertUniqueWine(data.name, data.wineMakerId);
  return await insertReturning(db, "wine", data);
}

export async function update(id: number, data: UpdateWine) {
  if (data.name !== undefined || data.wineMakerId !== undefined) {
    const current = await db
      .selectFrom("wine")
      .select(["name", "wineMakerId"])
      .where("id", "=", id)
      .executeTakeFirst();
    if (current) {
      await assertUniqueWine(
        data.name ?? current.name,
        data.wineMakerId ?? current.wineMakerId,
        id,
      );
    }
  }
  return await updateReturning(db, "wine", id, data);
}

export async function remove(id: number) {
  return await db.transaction().execute(async (trx) => {
    const vintages = await trx
      .selectFrom("vintage")
      .where("wineId", "=", id)
      .select("id")
      .execute();

    if (vintages.length > 0) {
      throw new Error("Cannot delete wine: it still has vintages associated");
    }

    await trx.deleteFrom("winegrape").where("wineId", "=", id).execute();

    return await trx
      .deleteFrom("wine")
      .where("id", "=", id)
      .executeTakeFirstOrThrow();
  });
}
