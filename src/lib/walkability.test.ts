import { describe, expect, it } from "vitest";
import type { Pt, RoadFeat } from "../types";
import { buildWalkGraph, clampWalkRadius, computeWalkability, pedshedAreaM2, walkDistanceBand, walkJunctions } from "./walkability";

function road(id: number, line: Pt[], extra: Partial<RoadFeat> = {}): RoadFeat {
  return { id, line, width: 6, kind: "road", grade: "local", ...extra };
}

function grid(halfM: number, stepM: number): RoadFeat[] {
  const roads: RoadFeat[] = [];
  let id = 1;
  for (let v = -halfM; v <= halfM; v += stepM) {
    const ns: Pt[] = [];
    const ew: Pt[] = [];
    for (let u = -halfM; u <= halfM; u += stepM) {
      ns.push([v, u]);
      ew.push([u, v]);
    }
    roads.push(road(id++, ns), road(id++, ew));
  }
  return roads;
}

const centre = { kind: "centre" as const, at: [0, 0] as Pt };

describe("walkability", () => {
  it("measures a 100 m street grid", () => {
    const result = computeWalkability({ roads: grid(500, 100), sideM: 1000 }, centre);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.junctions).toHaveLength(49);
    expect(result.junctions.every((j) => j.ways === 4)).toBe(true);
    expect(result.junctionsPerKm2).toBeCloseTo(49 / (Math.PI * 0.16), 3);
    expect(result.pedshedRatio).toBeGreaterThan(0.64);
    expect(result.pedshedRatio).toBeLessThan(0.97);
  });

  it("holds the numbers when the 400 m circle leaves the cut", () => {
    expect(computeWalkability({ roads: grid(300, 100), sideM: 600 }, centre).status).toBe("too-small");
    expect(computeWalkability({ roads: grid(500, 100), sideM: 1000 }, { kind: "centre", at: [150, 0] }).status).toBe(
      "too-small",
    );
  });

  it("says when no street is within 50 m of the site", () => {
    const roads = [road(1, [[200, -500], [200, 500]])];
    expect(computeWalkability({ roads, sideM: 1000 }, centre).status).toBe("no-street-near-site");
    expect(computeWalkability({ roads: [], sideM: 1000 }, centre).status).toBe("no-streets");
  });

  it("does not walk along a motorway", () => {
    const roads = [road(1, [[-500, 0], [500, 0]], { motorway: true }), road(2, [[0, -500], [0, 500]])];
    const result = computeWalkability({ roads, sideM: 1000 }, centre);
    if (result.status !== "ready") throw new Error(result.status);
    const length = result.reached.reduce((sum, { a, b }) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
    expect(length).toBeCloseTo(900, 0);
    expect(result.junctions).toHaveLength(0);
  });

  it("drops dead ends but keeps streets that run out of the cut", () => {
    const roads = [
      road(1, [[-500, 0], [0, 0], [200, 0], [500, 0]]),
      road(2, [[0, 0], [0, 80]]),
      road(3, [[200, 0], [200, -500]]),
    ];
    const graph = buildWalkGraph(roads);
    const edge = (p: Pt) => Math.max(Math.abs(p[0]), Math.abs(p[1])) >= 499;
    const junctions = walkJunctions(graph, [0, 0], edge);
    expect(junctions).toEqual([{ at: [200, 0], ways: 3 }]);
  });

  it("merges junctions within 25 m and ignores service ways", () => {
    const roads = [
      road(1, [[-500, 0], [0, 0], [10, 0], [500, 0]]),
      road(2, [[0, -500], [0, 0]]),
      road(3, [[10, 0], [10, 500]]),
      road(4, [[100, 0], [100, 500]], { service: "driveway" }),
    ];
    const edge = (p: Pt) => Math.max(Math.abs(p[0]), Math.abs(p[1])) >= 499;
    const junctions = walkJunctions(buildWalkGraph(roads), [0, 0], edge);
    expect(junctions).toHaveLength(1);
    expect(junctions[0]!.at[0]).toBeCloseTo(5, 6);
  });

  it("buffers reached streets 50 m and clips to the circle", () => {
    const area = pedshedAreaM2([{ a: [-400, 0], b: [400, 0], distM: 0 }], [0, 0]);
    expect(area / (800 * 100)).toBeGreaterThan(0.95);
    expect(area / (800 * 100)).toBeLessThan(1.0);
  });

  it("starts from streets within 50 m of a picked footprint", () => {
    const ring: Pt[] = [[-30, 40], [30, 40], [30, 100], [-30, 100], [-30, 40]];
    const roads = [road(1, [[-500, 0], [500, 0]])];
    const result = computeWalkability({ roads, sideM: 1000 }, { kind: "building", buildingId: 9, at: [0, 70], ring });
    if (result.status !== "ready") throw new Error(result.status);
    const length = result.reached.reduce((sum, { a, b }) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
    expect(length).toBeCloseTo(920, 0);
  });

  it("scales the circle with the radius and tags each piece with its walking distance", () => {
    const roads = grid(500, 100);
    const small = computeWalkability({ roads, sideM: 1000 }, centre, 200);
    if (small.status !== "ready") throw new Error(small.status);
    expect(small.radiusM).toBe(200);
    expect(small.junctions).toHaveLength(13);
    expect(small.reached.every((piece) => piece.distM <= 200)).toBe(true);
    expect(computeWalkability({ roads, sideM: 1000 }, centre, 600).status).toBe("too-small");
    const far = small.reached.find((piece) => Math.abs(piece.a[0]) > 190 && Math.abs(piece.a[1]) < 1);
    expect(far?.distM).toBeGreaterThan(130);
  });

  it("steps and clamps the radius", () => {
    expect(clampWalkRadius(120)).toBe(200);
    expect(clampWalkRadius(437)).toBe(450);
    expect(clampWalkRadius(900)).toBe(600);
    expect(walkDistanceBand(0, 400)).toBe(0);
    expect(walkDistanceBand(399, 400)).toBe(3);
    expect(walkDistanceBand(400, 400)).toBe(3);
  });
});
