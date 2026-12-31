import { describe, expect, it } from "vitest";
import type { AreaFeat, BuildingFeat, Pt, Ring, RoadFeat } from "../types";
import { distanceToFrame, measureVistas, straightRuns, vistaFrame } from "./vistas";

function road(id: number, line: Pt[], extra: Partial<RoadFeat> = {}): RoadFeat {
  return { id, line, width: 10, kind: "road", grade: "local", ...extra };
}

function box(id: number, x0: number, y0: number, x1: number, y1: number): BuildingFeat {
  const ring: Ring = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  return { id, ring, holes: [], height: 20, use: "commercial", source: "none" };
}

const frame = { sideM: 1000 };

describe("straightRuns", () => {
  it("joins straight segments across junctions into one run", () => {
    const runs = straightRuns([road(1, [[0, 0], [100, 0]]), road(2, [[100, 0], [200, 1]]), road(3, [[100, 0], [100, 80]])]);
    const long = runs.find((r) => r.lengthM > 150)!;
    expect(long.points[0]).toEqual([0, 0]);
    expect(long.points[long.points.length - 1]).toEqual([200, 1]);
  });

  it("splits at a bend over 10°", () => {
    const runs = straightRuns([road(1, [[0, 0], [100, 0], [190, 40]])]);
    expect(runs).toHaveLength(2);
  });

  it("leaves out paths, service lanes and rail", () => {
    const runs = straightRuns([
      road(1, [[0, 0], [100, 0]], { grade: "path" }),
      road(2, [[0, 10], [100, 10]], { service: "alley" }),
      road(3, [[0, 20], [100, 20]], { kind: "rail" }),
    ]);
    expect(runs).toHaveLength(0);
  });
});

describe("measureVistas", () => {
  it("finds the building that closes a street, and a landmark by name", () => {
    const result = measureVistas(
      { roads: [road(1, [[-200, 0], [0, 0]])], buildings: [box(7, 20, -30, 60, 30), box(8, -260, -30, -220, 30)], areas: [], ...frame },
      new Map([[8, "Parliament House"]]),
    );
    expect(result.vistas).toHaveLength(2);
    const east = result.vistas.find((v) => v.from[0] === -200)!;
    expect(east.kind).toBe("building");
    expect(east.buildingId).toBe(7);
    expect(east.to[0]).toBeCloseTo(20);
    const west = result.vistas.find((v) => v.from[0] === 0)!;
    expect(west.kind).toBe("landmark");
    expect(result.top.find((t) => t.buildingId === 8)!.name).toBe("Parliament House");
  });

  it("ends at a park, or leaves the cut", () => {
    const park: AreaFeat = { id: 3, ring: [[50, -50], [150, -50], [150, 50], [50, 50], [50, -50]], holes: [], kind: "green" };
    const result = measureVistas({ roads: [road(1, [[-100, 0], [0, 0]])], buildings: [], areas: [park], ...frame }, new Map());
    expect(result.counts).toEqual({ landmark: 0, building: 0, park: 1, leaves: 1 });
    const out = result.vistas.find((v) => v.kind === "leaves")!;
    expect(out.to[0]).toBeCloseTo(-500);
  });

  it("drops runs shorter than the minimum", () => {
    const result = measureVistas({ roads: [road(1, [[0, 0], [80, 0]])], buildings: [], areas: [], ...frame }, new Map(), 100);
    expect(result.runs).toHaveLength(0);
  });

  it("ignores buildings beside the street before its far end", () => {
    const result = measureVistas(
      { roads: [road(1, [[0, 0], [200, 0]])], buildings: [box(1, 50, -2, 70, 30)], areas: [], ...frame },
      new Map(),
    );
    expect(result.vistas.every((v) => v.buildingId !== 1 || Math.abs(v.to[0] - 50) > 1)).toBe(true);
  });
});

describe("distanceToFrame", () => {
  it("reaches the square and circle edges", () => {
    expect(distanceToFrame(vistaFrame({ sideM: 1000 }), [0, 0], [1, 0])).toBeCloseTo(500);
    expect(distanceToFrame({ shape: "circle", halfW: 300, halfH: 300 }, [0, 0], [0, 1])).toBeCloseTo(300);
  });
});
