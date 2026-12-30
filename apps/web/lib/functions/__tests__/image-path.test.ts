import { describe, expect, it } from "vitest";
import { buildImagePath } from "../image-path";

describe("buildImagePath", () => {
  it.each([
    [["upload"], "upload"],
    [["12"], "12"],
    [["12", "thumb"], "12/thumb"],
    [["vintage", "3"], "vintage/3"],
  ])("joins %j", (segments, expected) => {
    expect(buildImagePath(segments)).toBe(expected);
  });

  it.each([
    [["../../api/wine"]],
    [["..", "wine"]],
    [["12", "../../wine"]],
    [["..%2fwine"]],
    [["..\\wine"]],
    [["."]],
    [["12?x=1"]],
    [["12#x"]],
    [[""]],
    [[]],
  ])("rejects %j", (segments) => {
    expect(buildImagePath(segments)).toBeNull();
  });
});
