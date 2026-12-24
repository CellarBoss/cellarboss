import type {
  Bottle,
  BottleCounts,
  Vintage,
  VintageDetail,
  Wine,
  WineDetail,
} from "@cellarboss/types";
import { BOTTLE_STATUSES } from "@cellarboss/validators";
import type { MockState } from "./index";

// Mirrors the backend read models, which embed counts in GET responses

function countBottles(bottles: Bottle[]): BottleCounts {
  const counts = Object.fromEntries(
    BOTTLE_STATUSES.map((status) => [status, 0]),
  ) as BottleCounts;
  for (const bottle of bottles) counts[bottle.status]++;
  return counts;
}

export function toWineDetail(state: MockState, wine: Wine): WineDetail {
  const vintageIds = new Set(
    state.vintages.filter((v) => v.wineId === wine.id).map((v) => v.id),
  );
  return {
    ...wine,
    vintagesCount: vintageIds.size,
    tastingNotesCount: state.tastingNotes.filter((n) =>
      vintageIds.has(n.vintageId),
    ).length,
    bottles: countBottles(
      state.bottles.filter((b) => vintageIds.has(b.vintageId)),
    ),
  };
}

export function toVintageDetail(
  state: MockState,
  vintage: Vintage,
): VintageDetail {
  return {
    ...vintage,
    tastingNotesCount: state.tastingNotes.filter(
      (n) => n.vintageId === vintage.id,
    ).length,
    bottles: countBottles(
      state.bottles.filter((b) => b.vintageId === vintage.id),
    ),
  };
}
