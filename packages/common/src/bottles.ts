import type { BottleCounts } from "@cellarboss/types";
import { ACTIVE_BOTTLE_STATUSES } from "@cellarboss/validators/constants";

/** Total bottles still owned, from the counts embedded in wine and vintage responses. */
export function countActiveBottles(bottles: BottleCounts): number {
  return ACTIVE_BOTTLE_STATUSES.reduce(
    (total, status) => total + bottles[status],
    0,
  );
}
