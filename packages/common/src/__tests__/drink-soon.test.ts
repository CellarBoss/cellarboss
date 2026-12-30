import { describe, it, expect } from "vitest";
import type { Bottle, Vintage } from "@cellarboss/types";
import { getDrinkSoonSuggestions } from "../drink-soon";

const vintage = (
  id: number,
  drinkFrom: number | null,
  drinkUntil: number | null,
): Vintage => ({ id, wineId: 1, year: 2015, drinkFrom, drinkUntil });

const bottle = (
  vintageId: number,
  status: Bottle["status"] = "stored",
): Bottle => ({
  id: 1,
  vintageId,
  status,
  purchaseDate: "2024-01-01",
  purchasePrice: 20,
  storageId: null,
  size: "standard",
});

describe("getDrinkSoonSuggestions", () => {
  it("lists vintages near or past the end of their window, most urgent first", () => {
    const vintages = [
      vintage(1, null, 2028),
      vintage(2, 2020, 2024),
      vintage(3, null, 2029),
      vintage(4, null, null),
    ];
    const bottles = [bottle(1), bottle(1), bottle(2), bottle(3), bottle(4)];

    expect(
      getDrinkSoonSuggestions(bottles, vintages, 2026).map((s) => [
        s.vintage.id,
        s.bottleCount,
      ]),
    ).toEqual([
      [2, 1],
      [1, 2],
    ]);
  });

  it("counts stored bottles only", () => {
    const vintages = [vintage(1, null, 2026), vintage(2, null, 2026)];
    const bottles = [bottle(1), bottle(1, "drunk"), bottle(2, "ordered")];

    const suggestions = getDrinkSoonSuggestions(bottles, vintages, 2026);
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0].bottleCount).toBe(1);
  });

  it("leaves out vintages that are still too young", () => {
    expect(
      getDrinkSoonSuggestions([bottle(1)], [vintage(1, 2027, 2028)], 2026),
    ).toEqual([]);
  });

  it("stops at eight vintages", () => {
    const vintages = Array.from({ length: 10 }, (_, i) =>
      vintage(i + 1, null, 2026),
    );
    const bottles = vintages.map((v) => bottle(v.id));
    expect(getDrinkSoonSuggestions(bottles, vintages, 2026)).toHaveLength(8);
  });
});
