import { describe, expect, it } from "vitest";
import { DEFAULT_BLOCK_SETTINGS, type BlockType, type MasterPlanParcel } from "./masterPlan";
import type { SiteContext } from "./masterPlanAuto";
import { autoPlan } from "./masterPlanSearch";
import { parcelZone, standardRules } from "./masterPlanStandards";
import type { Pt } from "../types";

function square(size: number, type: BlockType, storeys: number): MasterPlanParcel {
  const h = size / 2;
  return {
    id: "p",
    ring: [[-h, -h], [h, -h], [h, h], [-h, h], [-h, -h]],
    source: "drawn",
    settings: { ...DEFAULT_BLOCK_SETTINGS[type], storeys, auto: true },
  };
}

function zonedCtx(zoneCode: string): SiteContext {
  const ring: Pt[] = [[-5, -5], [5, -5], [5, 5], [-5, 5], [-5, -5]];
  return { lat: -37.81, lon: 144.96, roads: [[[-200, -60], [200, -60]]], neighbours: [], zoned: [{ ring, zoneCode }] };
}

describe("Victorian housing standards", () => {
  it("reads the zone of the buildings that sat on the lot", () => {
    const ring: Pt[] = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]];
    const zoned = [
      { ring, zoneCode: "GRZ1" },
      { ring, zoneCode: "GRZ1" },
      { ring: ring.map(([x, y]) => [x + 100, y] as Pt), zoneCode: "C1Z" },
    ];
    expect(parcelZone([[-20, -20], [40, -20], [40, 40], [-20, 40], [-20, -20]], zoned)).toBe("GRZ1");
  });

  it("caps General Residential at 3 storeys under Clause 55 with 65% coverage", () => {
    const r = standardRules("GRZ1", 6, 3, { areaM2: 800, frontageM: 20 })!;
    expect(r.clause).toBe(55);
    expect(r.maxStoreys).toBe(3);
    expect(r.coverageCap).toBe(0.65);
    expect(r.frontM).toBe(4);
  });

  it("uses Clause 57 for 4 storeys in Residential Growth, with 4.5 m setbacks and 9 m between buildings", () => {
    const r = standardRules("RGZ1", 4, 3, { areaM2: 2000, frontageM: 40 })!;
    expect(r.clause).toBe(57);
    expect(r.sideM).toBe(4.5);
    expect(r.separationM).toBe(9);
    expect(r.coverageCap).toBe(0.7);
  });

  it("lets a large Housing Choice and Transport 1 site go to 21.5 m instead of 13.5 m", () => {
    expect(standardRules("HCTZ1", 10, 3, { areaM2: 1200, frontageM: 25 })!.maxStoreys).toBe(7);
    expect(standardRules("HCTZ1", 10, 3, { areaM2: 600, frontageM: 15 })!.maxStoreys).toBe(4);
  });

  it("says Clause 58 sets no numbers in the Capital City zone", () => {
    const r = standardRules("CCZ1", 20, 3, { areaM2: 3000, frontageM: 50 })!;
    expect(r.clause).toBe(58);
    expect(r.coverageCap).toBeNull();
  });

  it("has no rules without a known Victorian zone", () => {
    expect(standardRules(null, 4, 3, { areaM2: 1000, frontageM: 20 })).toBeNull();
    expect(standardRules("R2", 4, 3, { areaM2: 1000, frontageM: 20 })).toBeNull();
  });

  it("shapes an Auto plan to the clause and names it in the why line", () => {
    const plan = autoPlan(square(60, "slabs", 6), zonedCtx("GRZ1"));
    expect(plan.buildings.every((b) => b.storeys <= 3)).toBe(true);
    expect(plan.note).toMatch(/Clause 55 in General Residential/);
    expect(plan.stats.coverage).toBeLessThanOrEqual(0.65 + 1e-6);
    const growth = autoPlan(square(80, "slabs", 5), zonedCtx("RGZ1"));
    expect(growth.note).toMatch(/Clause 57 in Residential Growth/);
    expect(growth.layout!.gapM).toBeGreaterThanOrEqual(9);
    const none = autoPlan(square(60, "slabs", 6), { ...zonedCtx("GRZ1"), zoned: [] });
    expect(none.note).toMatch(/typical sizes/);
  });
});
