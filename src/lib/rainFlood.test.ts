import { describe, expect, it } from "vitest";
import type { Pt } from "../types";
import { siteInFlood } from "./rainFlood";

const square = (x: number, y: number, s: number): Pt[] => [
  [x, y],
  [x + s, y],
  [x + s, y + s],
  [x, y + s],
  [x, y],
];

describe("siteInFlood", () => {
  const overlay = [{ outer: square(0, 0, 100), holes: [square(40, 40, 20)] }];
  it("finds a site touching the overlay", () => {
    expect(siteInFlood(square(90, 90, 20), overlay)).toBe(true);
  });
  it("leaves out a site in a hole or outside", () => {
    expect(siteInFlood(square(45, 45, 5), overlay)).toBe(false);
    expect(siteInFlood(square(200, 200, 10), overlay)).toBe(false);
  });
});
