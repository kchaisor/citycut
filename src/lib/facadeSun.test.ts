import { describe, expect, it } from "vitest";
import {
  FACADE_SUN_MARKS_H,
  buildingFloorM,
  facadeFacing,
  facadeSunBenchmarkNote,
  facadeSunBlocksLine,
  facadeSunCellsForBuilding,
  facadeSunParams,
  facadeSunToneKey,
  facadeSunToneShares,
  facadeSunRecords,
  facadeSunScope,
  facadeSunStats,
} from "./facadeSun";
import { assessDirectSunHoursOverlay } from "./sunHoursDirectAssess";
import { sunHoursOverlayForBuildings } from "./sunHoursPicked";
import { FAST_SUN_HOURS_PARAMS, sunHoursQualityParams } from "./sunHoursQuality";
import type { BuildingFeat, CityModel, Ring } from "../types";

function boxRing(east: number, north: number, width: number, depth: number): Ring {
  return [
    [east, north],
    [east + width, north],
    [east + width, north + depth],
    [east, north + depth],
    [east, north],
  ];
}

function box(id: number, east: number, north: number, width: number, depth: number, height: number, extra: Partial<BuildingFeat> = {}): BuildingFeat {
  return { id, ring: boxRing(east, north, width, depth), holes: [], height, use: "residential", source: "none", ...extra };
}

function city(buildings: BuildingFeat[]): CityModel {
  return {
    placeLabel: "Test",
    center: { lat: -37.8136, lon: 144.9631 },
    sideM: 160,
    layers: { buildings: true, roads: false, waterGreen: false, trees: false },
    buildings,
    roads: [],
    areas: [],
    trees: [],
    roadKm: 0,
    buildingCapHit: false,
    sourceNote: "test",
  };
}

describe("facade sun cells", () => {
  it("splits each wall into floors and about 3 m bays", () => {
    const cells = facadeSunCellsForBuilding(box(1, 0, 0, 12, 6, 9.3), 0, 3);
    const floors = new Set(cells.map((cell) => cell.y0.toFixed(2)));
    expect(floors.size).toBe(3);
    expect(cells).toHaveLength((4 + 2 + 4 + 2) * 3);
    const area = cells.reduce((sum, cell) => sum + cell.areaM2, 0);
    expect(area).toBeCloseTo((12 + 6) * 2 * 9.3, 5);
  });

  it("names the four facings from the outward normal", () => {
    expect(facadeFacing(0, 1)).toBe("N");
    expect(facadeFacing(1, 0)).toBe("E");
    expect(facadeFacing(0, -1)).toBe("S");
    expect(facadeFacing(-1, 0)).toBe("W");
    const cells = facadeSunCellsForBuilding(box(1, 0, 0, 12, 6, 3), 0, 3);
    const north = cells.filter((cell) => cell.facing === "N");
    expect(north.every((cell) => Math.abs(cell.a[1] - 6) < 1e-9)).toBe(true);
  });

  it("uses the building's own storey height when it is believable", () => {
    expect(buildingFloorM({ height: 16, numFloors: 4 })).toBe(4);
    expect(buildingFloorM({ height: 40, numFloors: 2 })).toBe(3.1);
    expect(buildingFloorM({ height: 12 })).toBe(3.1);
  });

  it("skips proposed cores", () => {
    const core = box(2, 0, 0, 4, 4, 20, { proposed: { parcelId: "p", role: "core" } });
    expect(facadeSunCellsForBuilding(core, 0, 3)).toEqual([]);
  });
});

describe("facade sun numbers", () => {
  const cells = facadeSunCellsForBuilding(box(1, 0, 0, 12, 12, 3.1), 0, 3);
  const hours = cells.map((cell) => ({ N: 5, E: 2.5, S: 0, W: 3 })[cell.facing]);
  const records = facadeSunRecords(cells, hours, 3, 3.1);

  it("shares facade area by 2 h, 3 h and no sun", () => {
    const stats = facadeSunStats(records)!;
    expect(stats.at2).toBeCloseTo(0.75, 5);
    expect(stats.at3).toBeCloseTo(0.5, 5);
    expect(stats.none).toBeCloseTo(0.25, 5);
    expect(stats.byFacing).toEqual({ N: 1, E: 1, S: 0, W: 1 });
    expect(facadeSunBlocksLine(stats)).toBe("Facade sun, 21 Jun: 75% at 2 h+");
  });

  it("sorts bands into three calm tones and shares them out", () => {
    expect([facadeSunToneKey(5), facadeSunToneKey(2.5), facadeSunToneKey(1.9), facadeSunToneKey(0)]).toEqual([
      "--facade-sun-3h",
      "--facade-sun-2h",
      "--facade-sun-under",
      "--facade-sun-under",
    ]);
    const shares = facadeSunToneShares(facadeSunStats(records)!);
    expect(shares.map((share) => Math.round(share * 100))).toEqual([50, 25, 25]);
  });

  it("returns nothing for a pick with no facades", () => {
    expect(facadeSunStats(records, new Set([99]))).toBeNull();
  });

  it("picks the scope: picked, then proposed, then the whole cut", () => {
    expect(facadeSunScope([4], [7]).label).toBe("Picked building");
    expect(facadeSunScope([], [7]).label).toBe("Proposed blocks");
    expect(facadeSunScope([], []).ids).toBeUndefined();
  });

  it("labels the marks as a reference outside NSW", () => {
    expect(FACADE_SUN_MARKS_H).toEqual([2, 3]);
    expect(facadeSunBenchmarkNote("vic")).toContain("for reference");
    expect(facadeSunBenchmarkNote("nsw")).toContain("70%");
  });
});

describe("facade sun study", () => {
  it("trades High's 5 minute steps for 15 minute steps and three times the wall budget", () => {
    const high = sunHoursQualityParams("high", 500);
    const facade = facadeSunParams(high, true);
    expect(facade.stepMinutes).toBe(15);
    expect(facade.wallSampleCap).toBe(high.wallSampleCap * 3);
    expect(facadeSunParams(high, false)).toBe(high);
    expect(facadeSunParams(FAST_SUN_HOURS_PARAMS, true)).toBe(FAST_SUN_HOURS_PARAMS);
  });

  it("gives open north walls more winter sun than south walls or walls behind a tall neighbour", () => {
    const low = box(1, -20, -10, 20, 10, 12.4);
    const tower = box(2, -20, 20, 20, 10, 40);
    const overlay = assessDirectSunHoursOverlay(city([low, tower]), 2026, 6, 21, 6, FAST_SUN_HOURS_PARAMS, undefined, "9to3", true)!;
    const facade = overlay.facade!;
    expect(facade.floorM).toBeCloseTo(3.1, 1);
    const towerStats = facadeSunStats(facade, new Set([2]))!;
    const lowStats = facadeSunStats(facade, new Set([1]))!;
    expect(towerStats.byFacing.N).toBe(1);
    expect(towerStats.byFacing.S).toBe(0);
    expect(lowStats.at3).toBeLessThan(towerStats.at3);
    expect(overlay.facadeLinePositions!.length).toBeGreaterThan(0);
    const picked = sunHoursOverlayForBuildings(overlay, [1]);
    expect(picked.facadeLineRanges!.every((range) => range.buildingId === 1)).toBe(true);
  });
});
