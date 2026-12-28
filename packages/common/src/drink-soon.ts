import type { Bottle, Vintage } from "@cellarboss/types";
import { formatDrinkingStatus } from "./format";

/** How many years before the end of its drinking window a vintage is urgent. */
const URGENT_YEARS = 2;
const MAX_SUGGESTIONS = 8;

export type DrinkSoonSuggestion = {
  vintage: Vintage;
  drinkUntil: number;
  bottleCount: number;
};

/**
 * Vintages with stored bottles that are at or near the end of their drinking
 * window, most urgent first. Leaves out vintages that are still too young.
 */
export function getDrinkSoonSuggestions(
  bottles: Bottle[],
  vintages: Vintage[],
  currentYear: number,
): DrinkSoonSuggestion[] {
  const storedCounts = new Map<number, number>();
  for (const { status, vintageId } of bottles) {
    if (status === "stored") {
      storedCounts.set(vintageId, (storedCounts.get(vintageId) ?? 0) + 1);
    }
  }

  const suggestions: DrinkSoonSuggestion[] = [];
  for (const vintage of vintages) {
    const { drinkFrom, drinkUntil } = vintage;
    const bottleCount = storedCounts.get(vintage.id) ?? 0;
    if (bottleCount === 0 || drinkUntil === null) continue;
    if (drinkUntil > currentYear + URGENT_YEARS) continue;
    if (formatDrinkingStatus(drinkFrom, drinkUntil, currentYear) === "wait")
      continue;
    suggestions.push({ vintage, drinkUntil, bottleCount });
  }

  return suggestions
    .sort((a, b) => a.drinkUntil - b.drinkUntil)
    .slice(0, MAX_SUGGESTIONS);
}
