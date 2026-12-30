import { describe, it, expect } from "vitest";
import {
  countActiveBottles,
  formatPendingBottles,
  isActiveBottle,
} from "../bottles";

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

describe("isActiveBottle", () => {
  it.each(["stored", "ordered", "in-primeur"] as const)(
    "counts a bottle that is %s",
    (status) => expect(isActiveBottle({ status })).toBe(true),
  );

  it.each(["drunk", "sold", "gifted"] as const)(
    "leaves out a bottle that is %s",
    (status) => expect(isActiveBottle({ status })).toBe(false),
  );
});

describe("formatPendingBottles", () => {
  it("lists the active bottles that aren't stored", () => {
    expect(
      formatPendingBottles({
        ...none,
        stored: 6,
        ordered: 1,
        "in-primeur": 3,
        drunk: 2,
      }),
    ).toBe("1 ordered, 3 in primeur");
  });

  it("is empty when every active bottle is stored", () => {
    expect(formatPendingBottles({ ...none, stored: 6, drunk: 2 })).toBe("");
  });
});
