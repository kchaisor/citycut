import { describe, expect, it } from "vitest";
import { DEFAULT_BLOCK_SETTINGS, type MasterPlanParcel } from "./masterPlan";
import { applyLayout, autoPlan } from "./masterPlanAuto";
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
});
