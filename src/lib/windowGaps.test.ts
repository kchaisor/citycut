import { describe, expect, it } from "vitest";
import type { BuildingFeat, Pt, Ring } from "../types";
import { adgRequiredM, buildingWalls, defaultGapStandard, measureWindowGaps } from "./windowGaps";

function box(id: number, x0: number, y0: number, x1: number, y1: number, height = 12, holes: Ring[] = []): BuildingFeat {
  const ring: Ring = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  return { id, ring, holes, height, use: "residential", source: "none" };
}

function near(p: Pt, q: Pt): boolean {
  return Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6;
}

describe("buildingWalls", () => {
  it("points every outer wall away from the building", () => {
    const walls = buildingWalls([box(1, 0, 0, 10, 10)]);
    expect(walls).toHaveLength(4);
    const south = walls.find((w) => near(w.a, [0, 0]))!;
    expect(south.normal[1]).toBeCloseTo(-1);
  });

  it("points courtyard walls into the courtyard", () => {
    const hole: Ring = [[5, 5], [15, 5], [15, 15], [5, 15], [5, 5]];
    const walls = buildingWalls([box(1, 0, 0, 20, 20, 12, [hole])]);
    const courtSouth = walls.find((w) => near(w.a, [5, 5]) && near(w.b, [15, 5]))!;
    expect(courtSouth.normal[1]).toBeCloseTo(1);
  });

  it("skips walls shorter than 2 m", () => {
    const ring: Ring = [[0, 0], [10, 0], [10, 1], [0, 1], [0, 0]];
    expect(buildingWalls([{ ...box(1, 0, 0, 1, 1), ring }])).toHaveLength(2);
  });
});

describe("measureWindowGaps", () => {
  it("measures the gap between two facing walls", () => {
    const result = measureWindowGaps([box(1, 0, 0, 20, 10), box(2, 0, 16, 20, 26)], "vic");
    expect(result.shortest!.gapM).toBeCloseTo(6, 1);
    expect(result.shortest!.below).toBe(true);
    expect(result.bands[0]!.lengthM).toBeCloseTo(40, 0);
    expect(result.belowShare).toBeCloseTo(1);
  });

  it("reads open when nothing is within 40 m", () => {
    const result = measureWindowGaps([box(1, 0, 0, 20, 10), box(2, 0, 60, 20, 70)], "vic");
    expect(result.shortest).toBeNull();
    expect(result.facingLengthM).toBe(0);
  });

  it("reads open when the wall opposite is at 45°", () => {
    const diamond: Ring = [[5, 15], [15, 25], [5, 35], [-5, 25], [5, 15]];
    const result = measureWindowGaps([box(1, 0, 0, 10, 10), { ...box(2, 0, 0, 1, 1), ring: diamond }], "vic");
    const north = result.pieces.filter((p) => result.walls[p.wall]!.buildingId === 1 && result.walls[p.wall]!.normal[1] > 0.9);
    expect(north.length).toBeGreaterThan(0);
    expect(north.every((p) => p.gapM === null)).toBe(true);
  });

  it("leaves touching walls out as party walls", () => {
    const result = measureWindowGaps([box(1, 0, 0, 10, 10), box(2, 11.5, 0, 20, 10)], "vic");
    expect(result.shortest).toBeNull();
    expect(result.partyLengthM).toBeCloseTo(20, 0);
  });

  it("checks ADG against the taller building", () => {
    expect(adgRequiredM(12)).toBe(12);
    expect(adgRequiredM(18)).toBe(18);
    expect(adgRequiredM(30)).toBe(24);
    const result = measureWindowGaps([box(1, 0, 0, 20, 10, 30), box(2, 0, 30, 20, 40, 9)], "adg");
    expect(result.shortest!.gapM).toBeCloseTo(20, 1);
    expect(result.shortest!.requiredM).toBe(24);
    expect(result.shortest!.below).toBe(true);
  });

  it("labels each facing pair once", () => {
    const result = measureWindowGaps([box(1, 0, 0, 20, 10), box(2, 0, 16, 20, 26)], "vic");
    expect(result.labelled).toHaveLength(1);
  });

  it("defaults to ADG for NSW cuts", () => {
    expect(defaultGapStandard("nsw")).toBe("adg");
    expect(defaultGapStandard("vic")).toBe("vic");
    expect(defaultGapStandard(null)).toBe("vic");
  });
});
