import { describe, expect, it } from "vitest";
import { cutExtent } from "./windPlanCut";

describe("cutExtent", () => {
  it("centres a square cut on the site", () => {
    expect(cutExtent({ sideM: 200 })).toEqual({ minE: -100, minN: -100, maxE: 100, maxN: 100 });
  });

  it("uses the cut's own width and height for a rectangular cut", () => {
    expect(cutExtent({ sideM: 200, widthM: 300, heightM: 120 })).toEqual({ minE: -150, minN: -60, maxE: 150, maxN: 60 });
  });
});
