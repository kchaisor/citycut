import { describe, expect, it } from "vitest";
import { DEFAULT_BLOCK_SETTINGS, type MasterPlanParcel, type ProposedBuilding } from "./masterPlan";
import { APARTMENTS, fitBlock, fitHomes, homeMix, homeModuleM, homesWords, windowWallM } from "./masterPlanApartments";
import { splitBuildings } from "./masterPlanMassing";
import { autoPlan, planParcel } from "./masterPlanAuto";
import { setBlockSize, setBlockStoreys } from "./masterPlanEdit";
import type { Pt } from "../types";

const rect = (x: number, y: number, w: number, d: number): Pt[] => [[x, y], [x + w, y], [x + w, y + d], [x, y + d], [x, y]];
const slab = (length: number, depth: number, storeys = 6): ProposedBuilding => ({ ring: rect(0, 0, length, depth), holes: [], storeys, heightM: storeys * 3, role: "building" });
const mix = homeMix(DEFAULT_BLOCK_SETTINGS.slabs);

describe("apartments and cores", () => {
  it("double loads deep wings, single loads thin ones, and skips wings that are too thin", () => {
    expect(fitBlock(slab(60, 18), 6, mix).loaded).toBe("double");
    expect(fitBlock(slab(60, 9), 6, mix).loaded).toBe("single");
    const thin = fitBlock(slab(60, 6), 6, mix);
    expect(thin.loaded).toBeNull();
    expect(thin.homes).toBe(0);
    const deep = fitBlock(slab(60, 18), 6, mix);
    expect(deep.homes).toBeGreaterThan(fitBlock(slab(60, 9), 6, mix).homes);
    expect(deep.netM2 / deep.gfaM2).toBeGreaterThan(0.6);
    expect(deep.netM2 / deep.gfaM2).toBeLessThan(1);
  });

  it("adds stairs until every front door is in reach, with a core that rises above the roof", () => {
    const short = fitBlock(slab(30, 18), 6, mix);
    const long = fitBlock(slab(120, 18), 6, mix);
    expect(short.coreCount).toBe(1);
    expect(long.coreCount).toBe(3);
    expect(long.cores).toHaveLength(long.coreCount);
    expect(long.coreHeightM).toBeCloseTo(18 + APARTMENTS.coreRiseM);
    expect(long.lifts).toBeGreaterThanOrEqual(1);
  });

  it("gives every floor two stairs once the top floor is more than 25 m up", () => {
    expect(fitBlock(slab(30, 18, 9), 9, mix).stairs).toBe(1);
    expect(fitBlock(slab(30, 18, 10), 10, mix).stairs).toBe(2);
    const joined = [slab(20, 14, 6), { ...slab(20, 14, 12), ring: rect(20, 0, 20, 14) }, { ...slab(20, 14, 6), ring: rect(40, 0, 20, 14) }];
    const plan = fitHomes(joined, DEFAULT_BLOCK_SETTINGS.perimeter)!;
    expect(plan.blocks[1]!.stairs).toBe(2);
  });

  it("gives enough window wall to the living room and every bedroom", () => {
    expect([0, 1, 2, 3].map((i) => Math.round(windowWallM(i) * 10) / 10)).toEqual([3.7, 6.9, 10.4, 13.6]);
  });

  it("shares a lift between 40 homes from 10 storeys and 80 below", () => {
    const low = fitBlock(slab(60, 18, 9), 9, mix);
    const high = fitBlock(slab(60, 18, 10), 10, mix);
    expect(low.lifts).toBe(Math.ceil(low.homes / 80));
    expect(high.lifts).toBe(Math.min(APARTMENTS.maxLiftsPerCore, Math.ceil(high.homes / 40)));
  });

  it("counts homes per floor and follows the chosen sizes", () => {
    const six = fitBlock(slab(60, 18), 6, mix);
    const three = fitBlock(slab(60, 18), 3, mix);
    expect(six.homes).toBe(three.homes * 2);
    const big = fitBlock(slab(60, 18), 6, { sizesM2: [60, 80, 110, 140], shares: mix.shares });
    expect(big.homes).toBeLessThan(six.homes);
    const studios = fitBlock(slab(60, 18), 6, { sizesM2: mix.sizesM2, shares: [1, 0, 0, 0] });
    expect(studios.counts[0]).toBe(studios.homes);
    expect(homesWords([2, 1, 0, 0])).toBe("2 studios, 1 one-bed");
  });

  it("leaves townhouses out and re-fits homes after a hand edit", () => {
    expect(fitHomes([slab(30, 10)], DEFAULT_BLOCK_SETTINGS.townhouses)).toBeNull();
    const ring = rect(-50, -50, 100, 100);
    const blocks = [{ ring: rect(-30, -10, 60, 18), storeys: 6, role: "building" as const }];
    const parcel: MasterPlanParcel = { id: "p", ring, source: "drawn", settings: { ...DEFAULT_BLOCK_SETTINGS.slabs }, blocks };
    const base = planParcel(parcel, null).homes!;
    const taller = planParcel({ ...parcel, blocks: setBlockStoreys(blocks, 0, 12) }, null).homes!;
    expect(taller.homes).toBe(base.homes * 2);
    const thin = planParcel({ ...parcel, blocks: setBlockSize(blocks, 0, 60, 5, ring) }, null).homes!;
    expect(thin.homes).toBe(0);
  });

  it("weighs apartment space in Auto and says so", () => {
    const ring = rect(-50, -50, 100, 100);
    const plan = autoPlan({ id: "p", ring, source: "drawn", settings: { ...DEFAULT_BLOCK_SETTINGS.slabs, auto: true } }, { lat: -37.81, lon: 144.96, roads: [], neighbours: [] });
    expect(plan.note).toMatch(/\d+% apartment space, \d+ cores? \(estimates\)/);
  });

  it("fills leftover frontage with homes and cuts split blocks to whole homes", () => {
    const fit = fitBlock(slab(37, 18), 6, mix, false, []);
    expect(fit.netM2 / fit.gfaM2).toBeCloseTo((18 - APARTMENTS.corridorM) / 18, 2);
    const moduleM = homeModuleM(DEFAULT_BLOCK_SETTINGS.slabs, 18)!;
    const { buildings } = splitBuildings([slab(92, 18)], 7, moduleM);
    expect(buildings.length).toBeGreaterThan(1);
    for (const b of buildings) {
      const len = Math.max(...b.ring.map((p) => p[0])) - Math.min(...b.ring.map((p) => p[0]));
      expect(len / moduleM - Math.round(len / moduleM)).toBeCloseTo(0, 6);
    }
  });
});
