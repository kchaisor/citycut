import { describe, expect, it } from "vitest";
import type { Pt } from "../types";
import { computeRain, depthStep, flowStep, rainAtSite, type RainGrid } from "./cloudburst";

function grid(cols: number, rows: number, z: (c: number, r: number) => number, spacingM = 1): RainGrid {
  const heights = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) heights[r * cols + c] = z(c, r);
  return { cols, rows, heights, spacingM, originE: 0, originN: 0 };
}

describe("cloudburst", () => {
  it("drains a tilted plane straight off its low edge with no pools", () => {
    const result = computeRain({ grid: grid(40, 40, (c) => c * 0.1), roofs: [], stormMm: 100 });
    expect(result.pools).toHaveLength(0);
    for (const f of result.flows) {
      expect(f.to[0]).toBeLessThan(f.from[0]);
      expect(f.to[1]).toBe(f.from[1]);
    }
  });

  it("fills a bowl to the depth the rain gives", () => {
    const bowl = (c: number, r: number) => {
      const d = Math.hypot(c - 20, r - 20);
      return d < 8 ? 0 : d < 12 ? (d - 8) * 0.25 : 1;
    };
    const small = computeRain({ grid: grid(41, 41, bowl, 1), roofs: [], stormMm: 25 });
    const big = computeRain({ grid: grid(41, 41, bowl, 1), roofs: [], stormMm: 100 });
    expect(small.pools).toHaveLength(1);
    const catchment = 41 * 41;
    const rimInside = small.pools[0]!;
    expect(rimInside.volumeM3).toBeLessThanOrEqual(catchment * 0.025 + 1e-6);
    expect(big.pools[0]!.maxDepthM).toBeGreaterThan(rimInside.maxDepthM);
    expect(big.pools[0]!.areaM2).toBeGreaterThanOrEqual(rimInside.areaM2);
  });

  it("routes water around a building", () => {
    const roof: Pt[] = [
      [50, 75],
      [150, 75],
      [150, 125],
      [50, 125],
      [50, 75],
    ];
    const result = computeRain({ grid: grid(41, 41, (c) => c * 0.5, 5), roofs: [roof], stormMm: 100 });
    for (const f of result.flows) {
      const inside = f.from[0] > 50 && f.from[0] < 150 && f.from[1] > 75 && f.from[1] < 125;
      expect(inside).toBe(false);
    }
    const site = rainAtSite(result, roof);
    expect(site.onFlow).toBe(true);
  });

  it("steps flow and depth", () => {
    expect(flowStep(2000, 50000)).toBe(0);
    expect(flowStep(50000, 50000)).toBe(3);
    expect([0.05, 0.2, 0.5].map(depthStep)).toEqual([0, 1, 2]);
  });
});
