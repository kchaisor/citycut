import { describe, expect, it } from "vitest";
import type { Pt } from "../types";
import { computeRain, depthStep, flowStep, rainAtSite, type RainGrid } from "./cloudburst";

function grid(cols: number, rows: number, z: (c: number, r: number) => number, spacingM = 1): RainGrid {
  const heights = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) heights[r * cols + c] = z(c, r);
  return { cols, rows, heights, spacingM, originE: 0, originN: 0 };
}

const box = (e0: number, n0: number, e1: number, n1: number): Pt[] => [
  [e0, n0],
  [e1, n0],
  [e1, n1],
  [e0, n1],
  [e0, n0],
];

describe("cloudburst", () => {
  it("drains a tilted plane straight off its low edge with no pools", () => {
    const result = computeRain({ grid: grid(40, 40, (c) => c * 0.1), roofs: [], roads: [], stormMm: 100 });
    expect(result.pools).toHaveLength(0);
    const i = 20 * 40 + 20;
    expect(result.receiver[i]).toBe(i - 1);
  });

  it("splits a ridge into two catchments", () => {
    const result = computeRain({ grid: grid(41, 21, (c) => 5 - Math.abs(c - 20) * 0.2, 5), roofs: [], roads: [], stormMm: 50 });
    const west = result.catchment[10 * 41 + 5]!;
    const east = result.catchment[10 * 41 + 35]!;
    expect(west).not.toBe(east);
  });

  it("fills a bowl more under a bigger storm", () => {
    const bowl = (c: number, r: number) => {
      const d = Math.hypot(c - 20, r - 20);
      return d < 8 ? 0 : d < 12 ? (d - 8) * 0.25 : 1;
    };
    const small = computeRain({ grid: grid(41, 41, bowl, 2), roofs: [], roads: [], stormMm: 25 });
    const big = computeRain({ grid: grid(41, 41, bowl, 2), roofs: [], roads: [], stormMm: 100 });
    expect(small.pools).toHaveLength(1);
    expect(big.pools[0]!.maxDepthM).toBeGreaterThan(small.pools[0]!.maxDepthM);
    expect(small.pools[0]!.likelyFalse).toBe(false);
  });

  it("flags a pit walled in by buildings as likely false", () => {
    const pit = (c: number, r: number) => (c >= 18 && c <= 22 && r >= 18 && r <= 22 ? -0.5 : 0.002 * c);
    const walls = [
      box(20, 20, 35, 60),
      box(45, 20, 60, 60),
      box(35, 20, 45, 35),
      box(35, 45, 39, 60),
      box(41, 45, 45, 60),
    ];
    const result = computeRain({ grid: grid(41, 41, pit, 2), roofs: walls, roads: [], stormMm: 100 });
    expect(result.pools.length).toBeGreaterThan(0);
    expect(result.pools.every((p) => p.likelyFalse)).toBe(true);
  });

  it("matches flow to the nearest named street and ranks it", () => {
    const result = computeRain({
      grid: grid(41, 41, (c) => c * 0.5, 10),
      roofs: [],
      roads: [
        { line: [[0, 100], [400, 100]], name: "Low St" },
        { line: [[0, 300], [400, 300]], name: "High St" },
      ],
      stormMm: 100,
    });
    expect(result.streets.map((s) => s.name)).toEqual(expect.arrayContaining(["Low St", "High St"]));
    expect(result.pieces.every((p) => !p.downhill)).toBe(true);
  });

  it("gives a site the strip uphill as its catchment", () => {
    const roof = box(50, 75, 150, 125);
    const result = computeRain({ grid: grid(41, 41, (c) => c * 0.5, 5), roofs: [roof], roads: [], stormMm: 100 });
    const site = rainAtSite(result, roof);
    expect(site.roofStoreM3).toBeCloseTo(100 * 50 * 0.1);
    expect(site.catchmentM2).toBeGreaterThan(100 * 50);
    expect(site.catchmentM2).toBeLessThan(200 * 60);
    expect(site.arrivesM3).toBeCloseTo(site.catchmentM2 * 0.1);
    expect(site.onFlow).toBe(true);
    expect(site.outflow.length).toBeGreaterThan(1);
    expect(site.outflow[site.outflow.length - 1]![0]).toBeLessThan(site.outflow[0]![0]);
    expect(site.wetEdges[0]?.facing).toBe("east");
    for (const stream of site.streams) expect(stream.points[stream.points.length - 1]![0]).toBeLessThan(stream.points[0]![0]);
  });

  it("steps flow and depth", () => {
    expect(flowStep(2000, 50000)).toBe(0);
    expect(flowStep(50000, 50000)).toBe(3);
    expect([0.05, 0.2, 0.4, 0.8].map(depthStep)).toEqual([0, 1, 2, 3]);
  });
});
