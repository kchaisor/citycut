import { describe, expect, it } from "vitest";
import { DEFAULT_BLOCK_SETTINGS, centroidOf, type MasterPlanParcel } from "./masterPlan";
import { applyLayout } from "./masterPlanAuto";
import { autoPlan } from "./masterPlanSearch";
import { mixStoreys, splitBuildings } from "./masterPlanMassing";
import type { Pt } from "../types";

const ctx = { lat: -37.81, lon: 144.96, roads: [], neighbours: [] };

function parcel(size: number): MasterPlanParcel {
  const h = size / 2;
  const ring: Pt[] = [[-h, -h], [h, -h], [h, h], [-h, h], [-h, -h]];
  return { id: "p", ring, source: "drawn", settings: { ...DEFAULT_BLOCK_SETTINGS.slabs, auto: true } };
}

const eastWest = { axisDeg: 0, depthM: 18, gapM: 38, towerWidthM: null, towersSouth: false, northStep: false, streetFront: false, neighbourCap: false };

describe("split blocks with varied heights", () => {
  it("breaks long bars into shorter buildings with open gaps between them", () => {
    const plain = applyLayout(parcel(100), eastWest, null);
    const split = splitBuildings(plain.buildings, 6);
    expect(plain.buildings).toHaveLength(2);
    expect(split.buildings).toHaveLength(4);
    expect(split.gaps.length).toBeGreaterThan(0);
  });

  it("steps heights up from north to south and alternates them along a row", () => {
    const { buildings } = splitBuildings(applyLayout(parcel(100), eastWest, null).buildings, 6);
    const stepped = mixStoreys(buildings, 8, "stepped", null)!;
    const ys = buildings.map((b) => b.ring[0]![1]);
    const north = stepped[ys.indexOf(Math.max(...ys))]!;
    const south = stepped[ys.indexOf(Math.min(...ys))]!;
    expect(north).toBeLessThan(south);
    expect(new Set(mixStoreys(buildings, 8, "varied", null)).size).toBe(2);
    expect(Math.max(...mixStoreys(buildings, 8, "stepped", 9)!)).toBeLessThanOrEqual(9);
  });

  it("picks split buildings of different heights on a 100 m lot, keeps floor area, and says so", () => {
    const p = parcel(100);
    const plan = autoPlan(p, ctx);
    const even = autoPlan({ ...p, settings: { ...p.settings, auto: false, layout: { ...plan.layout!, breakM: null, heights: "even", storeyMix: null } } }, ctx);
    const levels = new Set(plan.buildings.map((b) => b.storeys));
    expect(plan.layout?.breakM).toBeTruthy();
    expect(levels.size).toBeGreaterThan(1);
    expect(plan.note).toMatch(/split into \d+ buildings/);
    expect(plan.stats.gfaM2).toBeGreaterThanOrEqual(even.stats.gfaM2 * 0.95);
    expect(plan.tries?.some((t) => t.label.includes("split"))).toBe(true);
  });

  it("keeps every building under the zone's height cap", () => {
    const p = parcel(100);
    const zoned = [{ ring: p.ring, zoneCode: "GRZ1" }];
    const plan = autoPlan(p, { ...ctx, zoned });
    const cap = plan.layout?.rules?.maxStoreys;
    expect(cap).toBeTruthy();
    for (const b of plan.buildings) expect(b.storeys).toBeLessThanOrEqual(cap!);
  });

  it("cuts a perimeter block into U-shaped courtyards of joined segments that step in height", () => {
    const w = 150;
    const h = 100;
    const ring: Pt[] = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]];
    const p: MasterPlanParcel = { id: "p", ring, source: "drawn", settings: { ...DEFAULT_BLOCK_SETTINGS.perimeter, auto: true } };
    const base = { axisDeg: 0, depthM: 14, gapM: 8, towerWidthM: null, towersSouth: false, northStep: false, streetFront: false, neighbourCap: false };
    const plain = applyLayout(p, base, ctx);
    const both = applyLayout(p, { ...base, courts: "both" }, ctx);
    expect(both.buildings.length).toBeGreaterThan(plain.buildings.length * 2);
    expect(new Set(both.buildings.map((b) => b.storeys)).size).toBeGreaterThan(2);
    const northMiddle = both.buildings.filter((b) => {
      const [x, y] = centroidOf(b.ring);
      return y > 20 && Math.abs(x) > 25 && Math.abs(x) < 50;
    });
    expect(northMiddle).toHaveLength(0);
    expect(both.stats.gfaM2).toBeGreaterThanOrEqual(plain.stats.gfaM2 * 0.95);
    const plan = autoPlan(p, ctx);
    expect(plan.layout?.courts).toBeTruthy();
    expect(plan.note).toMatch(/U-shaped courtyard/);
    expect(plan.tries?.some((t) => /courtyards|open to the north/.test(t.label))).toBe(true);
  });

  it("keeps courtyard segments under the zone cap", () => {
    const ring: Pt[] = [[-75, -50], [75, -50], [75, 50], [-75, 50], [-75, -50]];
    const p: MasterPlanParcel = { id: "p", ring, source: "drawn", settings: { ...DEFAULT_BLOCK_SETTINGS.perimeter, auto: true } };
    const plan = autoPlan(p, { ...ctx, zoned: [{ ring, zoneCode: "RGZ1" }] });
    const cap = plan.layout?.rules?.maxStoreys;
    expect(cap).toBeTruthy();
    for (const b of plan.buildings) expect(b.storeys).toBeLessThanOrEqual(cap!);
  });
});
