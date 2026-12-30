import type { VintageDetail } from "@cellarboss/types";
import { formatPendingBottles } from "@cellarboss/common/bottles";

/** Notes how many of a vintage's active bottles aren't in the cellar yet. */
export function PendingBottlesNote({ vintage }: { vintage: VintageDetail }) {
  const pending = formatPendingBottles(vintage.bottles);
  if (!pending) return null;

  return <span className="text-xs text-muted-foreground">{pending}</span>;
}
