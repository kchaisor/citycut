import { describe, expect, it } from "vitest";
import { blendBox, boxShadow, massBox, matchBoxes, sunAt } from "./masterPlanPlayback";
import { DEFAULT_BLOCK_SETTINGS, type MasterPlanParcel } from "./masterPlan";
import { autoPlan } from "./masterPlanSearch";
import type { Pt } from "../types";

const rect = (x: number, y: number, w: number, d: number): Pt[] => [[x, y], [x + w, y], [x + w, y + d], [x, y + d], [x, y]];

describe("Auto playback", () => {
  it("reads a block as a box with its centre, long side and height", () => {
    const box = massBox({ ring: rect(0, 0, 40, 12), heightM: 18 });
    expect(box.x).toBeCloseTo(20);
    expect(box.y).toBeCloseTo(6);
    expect(box.len).toBeCloseTo(40);
    expect(box.wid).toBeCloseTo(12);
    expect(box.h).toBe(18);
  });

  it("pairs each block with its nearest match and grows or sinks the rest", () => {
    const a = [massBox({ ring: rect(0, 0, 40, 12), heightM: 18 })];
    const b = [massBox({ ring: rect(2, 1, 40, 12), heightM: 24 }), massBox({ ring: rect(0, 40, 40, 12), heightM: 24 })];
    const pairs = matchBoxes(a, b);
    expect(pairs).toHaveLength(2);
    expect(pairs[0]!.a).toBe(a[0]);
    expect(pairs[1]!.a).toBeNull();
    const half = blendBox(pairs[0]!.a, pairs[0]!.b, 0.5);
    expect(half.h).toBeCloseTo(21);
    expect(blendBox(null, b[1]!, 0).h).toBeLessThan(1);
    expect(blendBox(null, b[1]!, 1).h).toBe(24);
  });

  it("keeps a sample of real tries with the winner last", () => {
    const parcel: MasterPlanParcel = {
      id: "p",
      ring: rect(-50, -50, 100, 100),
      source: "drawn",
      settings: { ...DEFAULT_BLOCK_SETTINGS.slabs, auto: true },
    };
    const plan = autoPlan(parcel, { lat: -37.81, lon: 144.96, roads: [], neighbours: [] });
    const tries = plan.tries!;
    expect(tries.length).toBeGreaterThan(2);
    expect(tries.length).toBeLessThanOrEqual(11);
    expect(tries.at(-1)!.best).toBe(true);
    expect(tries.at(-1)!.buildings).toEqual(plan.buildings);
    expect(tries.every((t) => t.total === tries[0]!.total && t.index >= 1)).toBe(true);
  });

  it("casts a block's shadow away from the sun, longer when the sun is low", () => {
    const box = massBox({ ring: rect(-10, -5, 20, 10), heightM: 20 });
    const north = { dir: [0, 1] as Pt, tanAlt: 0.5 };
    const low = boxShadow(box, north);
    const high = boxShadow(box, { ...north, tanAlt: 2 });
    expect(Math.min(...low.map((p) => p[1]))).toBeCloseTo(-45);
    expect(Math.min(...high.map((p) => p[1]))).toBeCloseTo(-15);
    expect(Math.max(...low.map((p) => p[1]))).toBeCloseTo(5);
  });

  it("moves the sun along the day and gives every try its own sun glow from Auto's numbers", () => {
    const path = [{ dir: [-1, 0] as Pt, tanAlt: 0.2 }, { dir: [0, 1] as Pt, tanAlt: 0.6 }, { dir: [1, 0] as Pt, tanAlt: 0.2 }];
    expect(sunAt(path, 0)!.dir[0]).toBeCloseTo(-1);
    expect(sunAt(path, 0.5)!.tanAlt).toBeCloseTo(0.6);
    expect(sunAt(path, 1)!.dir[0]).toBeCloseTo(1);
    const ring: Pt[] = rect(-50, -50, 100, 100);
    const parcel: MasterPlanParcel = { id: "p", ring, source: "drawn", settings: { ...DEFAULT_BLOCK_SETTINGS.slabs, auto: true } };
    const tries = autoPlan(parcel, { lat: -37.81, lon: 144.96, roads: [], neighbours: [] }).tries!;
    for (const t of tries) {
      expect(t.sunCells!.length).toBeGreaterThan(50);
      expect(t.sunPath!.length).toBeGreaterThan(5);
      const lit = t.sunCells!.filter((c) => c[3] >= 2).length / t.sunCells!.length;
      expect(Math.abs(lit - t.sun)).toBeLessThan(0.15);
    }
  });
});
