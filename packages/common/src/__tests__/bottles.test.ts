import { describe, it, expect } from "vitest";
import { countActiveBottles } from "../bottles";

const none = {
  ordered: 0,
  stored: 0,
  "in-primeur": 0,
  drunk: 0,
  sold: 0,
  gifted: 0,
};

describe("countActiveBottles", () => {
  it("adds up stored, ordered and in-primeur bottles only", () => {
    expect(
      countActiveBottles({
        ordered: 1,
        stored: 2,
        "in-primeur": 4,
        drunk: 8,
        sold: 16,
        gifted: 32,
      }),
    ).toBe(7);
  });

  it("returns 0 when there are no active bottles", () => {
    expect(countActiveBottles({ ...none, drunk: 3 })).toBe(0);
  });
});
