import type { Bottle, BottleCounts } from "@cellarboss/types";
import { ACTIVE_BOTTLE_STATUSES } from "@cellarboss/validators/constants";
import { formatStatus } from "./format";

/** Whether a bottle is still owned, whether in the cellar or on its way. */
export function isActiveBottle(bottle: Pick<Bottle, "status">): boolean {
  return ACTIVE_BOTTLE_STATUSES.includes(bottle.status);
}

/** Total bottles still owned, from the counts embedded in wine and vintage responses. */
export function countActiveBottles(bottles: BottleCounts): number {
  return ACTIVE_BOTTLE_STATUSES.reduce(
    (total, status) => total + bottles[status],
    0,
  );
}

/**
 * Describe the active bottles that aren't in the cellar yet, such as
 * "1 ordered, 3 in primeur". Empty when every active bottle is stored.
 */
export function formatPendingBottles(bottles: BottleCounts): string {
  return ACTIVE_BOTTLE_STATUSES.filter(
    (status) => status !== "stored" && bottles[status] > 0,
  )
    .map((status) => `${bottles[status]} ${formatStatus(status).toLowerCase()}`)
    .join(", ");
}
