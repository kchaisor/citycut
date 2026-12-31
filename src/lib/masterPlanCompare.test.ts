import { describe, expect, it } from "vitest";
import { DEFAULT_BLOCK_SETTINGS, type BlockSettings, type MasterPlanParcel } from "./masterPlan";
import type { SiteContext } from "./masterPlanAuto";
import { COMPARE, builtSettings, planParcel, runCompare, startRatio } from "./masterPlanCompare";
import { autoPlan } from "./masterPlanSearch";
import { planParcels } from "./masterPlanStore";
import type { Pt } from "../types";

const rect = (x: number, y: number, w: number, d: number): Pt[] => [[x, y], [x + w, y], [x + w, y + d], [x, y + d], [x, y]];
const site = (zoneCode?: string): SiteContext => ({
  lat: -37.81,
  lon: 144.96,
  roads: [[[-300, -70], [300, -70]]],
  neighbours: [],
  zoned: zoneCode ? [{ ring: rect(70, -10, 12, 12), zoneCode }] : [],
});
const lot = (w: number, d: number, settings: Partial<BlockSettings> = {}): MasterPlanParcel => ({
  id: "p",
  ring: rect(-w / 2, -d / 2, w, d),
  source: "drawn",
  settings: { ...DEFAULT_BLOCK_SETTINGS.perimeter, anyType: true, ...settings },
});

describe("Auto comparing block types", () => {
  it("offers three types at the floor area set", () => {
    const plan = planParcel(lot(50, 60, { floorRatio: 4.5 }), site());
    const options = plan.compare!.options;
    expect(options).toHaveLength(3);
    expect(new Set(options.map((o) => o.type)).size).toBe(3);
    for (const o of options) {
      expect(o.reach).toBe("on");
      expect(o.fsr).toBeGreaterThanOrEqual(4.5 * COMPARE.under);
      expect(o.fsr).toBeLessThanOrEqual(4.5 * COMPARE.over);
    }
    expect(plan.compare!.picked).toBe(options[0]!.key);
    expect(plan.built!.type).toBe(options[0]!.type);
    expect(plan.tries!.at(-1)!.buildings).toEqual(plan.buildings);
  });

  it("changes the best type as the floor area grows", () => {
    const low = planParcel(lot(100, 120, { floorRatio: 1.5 }), site());
    const high = planParcel(lot(100, 120, { floorRatio: 7 }), site());
    expect(low.built!.type).not.toBe("podiumTower");
    expect(high.built!.type).toBe("podiumTower");
  });

  it("reads the zone from the nearest buildings on an empty lot and keeps towers out of a low zone", () => {
    const plan = planParcel(lot(110, 110, { floorRatio: 6 }), site("GRZ1"));
    expect(plan.compare!.options.some((o) => o.type === "podiumTower")).toBe(false);
    expect(Math.max(...plan.buildings.map((b) => b.storeys))).toBeLessThanOrEqual(3);
    expect(plan.note).toContain("Nothing fits at 6:1");
    expect(plan.note).toContain("nearest buildings");
  });

  it("starts from four fifths of what a zone allows, or 3:1 without a height limit", () => {
    expect(startRatio(lot(110, 110), site())).toBe(3);
    const low = startRatio(lot(110, 110), site("GRZ1"));
    expect(low).toBeGreaterThan(0.5);
    expect(low).toBeLessThan(2);
    expect(planParcel(lot(110, 110), site("GRZ1")).compare!.options.length).toBeGreaterThan(1);
  });

  it("swaps to the option picked without searching or playing back again", () => {
    const ctx = site();
    const best = planParcel(lot(50, 60, { floorRatio: 4.5 }), ctx);
    const other = best.compare!.options[1]!;
    const swapped = planParcel(lot(50, 60, { floorRatio: 4.5, choice: other.key }), ctx);
    expect(swapped.built!.type).toBe(other.type);
    expect(swapped.compare!.picked).toBe(other.key);
    expect(swapped.compare!.options).toEqual(best.compare!.options);
    expect(swapped.tries).toBeUndefined();
  });

  it("rebuilds the same blocks once Auto is off", () => {
    const ctx = site();
    for (const floorRatio of [1, 2, 3, 4.5]) {
      const parcel = lot(100, 120, { floorRatio });
      for (const option of planParcel(parcel, ctx).compare!.options) {
        const chosen = { ...parcel, settings: { ...parcel.settings, choice: option.key } };
        const plan = planParcel(chosen, ctx);
        const frozen = planParcel({ ...chosen, settings: { ...builtSettings(chosen.settings, plan), auto: false, layout: plan.layout } }, ctx);
        expect(frozen.buildings).toEqual(plan.buildings);
      }
    }
  });

  it("leaves Auto held to one type as it was", () => {
    const parcel = lot(100, 120, { anyType: false });
    const plan = planParcel(parcel, site());
    expect(plan.compare).toBeUndefined();
    expect(plan.buildings).toEqual(autoPlan(parcel, site()).buildings);
  });

  it("works in short steps and holds the last plan until every type is done", () => {
    const ctx = site();
    const parcel = lot(100, 120, { floorRatio: 2 });
    const first = planParcels([parcel], ctx, 0)[0]!;
    expect(first.buildings).toHaveLength(0);
    expect(first.compare).toMatchObject({ done: 0, total: 4 });
    let slices = 1;
    while (!runCompare(parcel, ctx, 1)) slices++;
    expect(slices).toBeGreaterThan(5);
    const done = planParcels([parcel], ctx, 1)[0]!;
    expect(done.buildings.length).toBeGreaterThan(0);
    const next = planParcels([lot(100, 120, { floorRatio: 5 })], ctx, 2)[0]!;
    expect(next.buildings).toEqual(done.buildings);
    expect(next.compare!.done).toBe(0);
  });

  it("says so when nothing fits", () => {
    const plan = planParcel(lot(8, 9), site("NRZ1"));
    expect(plan.buildings).toHaveLength(0);
    expect(plan.warning).toContain("No block type fits");
  });
});
