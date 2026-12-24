import { beforeEach, describe, expect, it } from "vitest";
import type { Hono } from "hono";
import { createDefaultState, createMockApp, type MockState } from "../index";

describe("mock server embedded counts", () => {
  let state: MockState;
  let app: Hono;

  beforeEach(() => {
    state = createDefaultState();
    app = createMockApp(state);
  });

  it("matches wine counts to its vintages and their notes and bottles", async () => {
    const wines = await (await app.request("/api/wine")).json();
    for (const wine of wines) {
      const vintageIds = new Set(
        state.vintages.filter((v) => v.wineId === wine.id).map((v) => v.id),
      );
      const expected = state.tastingNotes.filter((n) =>
        vintageIds.has(n.vintageId),
      ).length;
      expect(wine.vintagesCount).toBe(vintageIds.size);
      expect(wine.tastingNotesCount).toBe(expected);
      for (const [status, count] of Object.entries(wine.bottles)) {
        expect(count).toBe(
          state.bottles.filter(
            (b) => vintageIds.has(b.vintageId) && b.status === status,
          ).length,
        );
      }
    }
  });

  it("zero-fills bottle counts on every vintage", async () => {
    const vintages = await (await app.request("/api/vintage")).json();
    for (const vintage of vintages) {
      expect(Object.keys(vintage.bottles).sort()).toEqual([
        "drunk",
        "gifted",
        "in-primeur",
        "ordered",
        "sold",
        "stored",
      ]);
      const total = Object.values(
        vintage.bottles as Record<string, number>,
      ).reduce((a, b) => a + b, 0);
      expect(total).toBe(
        state.bottles.filter((b) => b.vintageId === vintage.id).length,
      );
      for (const [status, count] of Object.entries(vintage.bottles)) {
        expect(count).toBe(
          state.bottles.filter(
            (b) => b.vintageId === vintage.id && b.status === status,
          ).length,
        );
      }
    }
  });
});
