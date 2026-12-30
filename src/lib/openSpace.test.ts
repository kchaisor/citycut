import { describe, expect, it } from "vitest";
import type { BuildingFeat, Ring } from "../types";
import { isovist, measureOpenSpace, openBandEdges, openBandIndex, openGridStep, openSpaceScene, rayReach } from "./openSpace";

function box(id: number, x0: number, y0: number, x1: number, y1: number): BuildingFeat {
  const ring: Ring = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  return { id, ring, holes: [], height: 20, use: "commercial", source: "none" };
}

describe("isovist", () => {
  it("sees close to a full circle with nothing in the way", () => {
    const v = isovist(openSpaceScene([]), [0, 0], 100)!;
    expect(v.areaM2).toBeGreaterThan(31000);
    expect(v.areaM2).toBeLessThan(Math.PI * 100 * 100);
    expect(v.farthestM).toBe(100);
    expect(v.ends).toHaveLength(72);
  });

  it("stops each sight line at the first wall", () => {
    const scene = openSpaceScene([box(1, 10, -50, 20, 50)]);
    expect(rayReach(scene, [0, 0], 1, 0, 100)).toBeCloseTo(10, 6);
    expect(rayReach(scene, [0, 0], -1, 0, 100)).toBe(100);
  });

  it("sees a long thin shape from a laneway", () => {
    const scene = openSpaceScene([box(1, -200, 3, 200, 60), box(2, -200, -60, 200, -3)]);
    const lane = isovist(scene, [0, 0], 100)!;
    const open = isovist(openSpaceScene([]), [0, 0], 100)!;
    expect(lane.farthestM).toBe(100);
    expect(lane.areaM2).toBeLessThan(open.areaM2 / 10);
  });

  it("has no view from inside a building", () => {
    expect(isovist(openSpaceScene([box(1, -10, -10, 10, 10)]), [0, 0], 100)).toBeNull();
  });
});

describe("measureOpenSpace", () => {
  it("scores open ground only, and the bands add up to all of it", () => {
    const model = { buildings: [box(1, -20, -20, 20, 20)], sideM: 100 };
    const result = measureOpenSpace(model, 100);
    expect(result.stepM).toBe(5);
    expect(result.points.length).toBe(400 - 64);
    expect(result.bands.reduce((sum, b) => sum + b.share, 0)).toBeCloseTo(1, 6);
    expect(result.points.some((p) => Math.abs(p[0]) < 20 && Math.abs(p[1]) < 20)).toBe(false);
  });

  it("finds a corner sees less than an open edge beside a single block", () => {
    const model = { buildings: [box(1, -20, -20, 20, 20)], sideM: 100 };
    const result = measureOpenSpace(model, 100);
    const at = (x: number, y: number) => result.areas[result.points.findIndex((p) => p[0] === x && p[1] === y)]!;
    expect(at(22.5, 2.5)).toBeLessThan(at(47.5, 47.5));
  });

  it("scales the bands with the reach", () => {
    expect(openBandEdges(100)).toEqual([500, 2000, 5000, 12000]);
    expect(openBandEdges(200)).toEqual([2000, 8000, 20000, 48000]);
    expect(openBandEdges(50)).toEqual([125, 500, 1250, 3000]);
    expect(openBandIndex(499, [500, 2000])).toBe(0);
    expect(openBandIndex(2000, [500, 2000])).toBe(2);
  });

  it("coarsens the grid on big cuts to keep the work bounded", () => {
    expect(openGridStep({ sideM: 500 })).toBe(5);
    expect(openGridStep({ sideM: 2000 })).toBeGreaterThan(5);
  });

  it("runs a dense 500 m grid of blocks in reasonable time", () => {
    const buildings: BuildingFeat[] = [];
    let id = 1;
    for (let x = -250; x < 250; x += 30) for (let y = -250; y < 250; y += 30) buildings.push(box(id++, x, y, x + 22, y + 22));
    const t0 = performance.now();
    const result = measureOpenSpace({ buildings, sideM: 500 }, 200);
    expect(result.points.length).toBeGreaterThan(3000);
    expect(performance.now() - t0).toBeLessThan(4000);
  });
});
