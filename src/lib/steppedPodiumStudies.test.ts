import { beforeEach, describe, expect, it } from "vitest";
import type { BuildingFeat, CityModel, Pt, Ring } from "../types";
import { buildingExtrusionParts } from "./buildingParts";
import { clearPlanShadowCache, planShadowOffset, planShadowRings, type PlanShadowInput } from "./buildingShadows";
import { sunAtMelbourneLocal } from "./solar";
import { computeSunHoursGroundGrid, sampleSunHoursGroundCell } from "./sunHoursGroundPlan";
import { VIEWSHED_TARGET_LIFT_M, buildHeightGrid, viewshedFrame, CELL_VISIBLE } from "./viewshed";
import { buildGroundWindGrid, groundWindCellIndex, rasterGroundWindObstacles, sampleGroundWindFlow } from "./groundWindField";
import { skyScene, skySection } from "./skyAngle";

const rect = (x0: number, y0: number, x1: number, y1: number): Ring => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];

function feat(id: number, ring: Ring, height: number, extra: Partial<BuildingFeat> = {}): BuildingFeat {
  return { id, ring, holes: [], height, use: "commercial", source: "none", ...extra };
}

function model(buildings: BuildingFeat[], sideM = 300): CityModel {
  return {
    placeLabel: "Test",
    center: { lat: -37.8136, lon: 144.9631 },
    sideM,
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

const PODIUM = rect(-20, -15, 20, 15);
const TOWER = rect(-10, 0, 10, 15);

function steppedTower(id = 1, extra: Partial<BuildingFeat> = {}): BuildingFeat {
  return feat(id, PODIUM, 60, {
    extrusionParts: [
      { ring: PODIUM, holes: [], height: 12 },
      { ring: TOWER, holes: [], height: 60 },
    ],
    ...extra,
  });
}

const fullTower = (id = 1): BuildingFeat => feat(id, PODIUM, 60);

function ringsArea(polygons: Ring[][]): number {
  const area = (ring: Ring) => {
    let sum = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!;
      const b = ring[(i + 1) % ring.length]!;
      sum += a[0] * b[1] - b[0] * a[1];
    }
    return Math.abs(sum / 2);
  };
  return polygons.reduce((total, [outer, ...holes]) => total + area(outer!) - holes.reduce((s, h) => s + area(h), 0), 0);
}

const juneNoon: PlanShadowInput = { lat: -37.8136, lon: 144.9631, year: 2026, month: 6, day: 21, hour: 13, minute: 0 };

function shadowArea(buildings: BuildingFeat[], input = juneNoon): number {
  clearPlanShadowCache();
  return ringsArea(planShadowRings(model(buildings), input, true));
}

beforeEach(() => clearPlanShadowCache());

describe("buildingExtrusionParts", () => {
  it("uses the stepped parts, offset by the footing, when present", () => {
    const parts = buildingExtrusionParts(
      feat(1, PODIUM, 60, { extrusionParts: [{ ring: PODIUM, holes: [], height: 12 }, { ring: TOWER, holes: [], height: 48, base: 12 }] }),
      2,
    );
    expect(parts.map((p) => [p.height, p.base])).toEqual([[12, 2], [48, 14]]);
  });

  it("falls back to the whole footprint", () => {
    expect(buildingExtrusionParts(fullTower(), 1.5)).toEqual([{ ring: PODIUM, holes: [], height: 60, base: 1.5 }]);
  });
});

describe("plan shadows", () => {
  it("cast the podium and the setback tower, not a full-width tower", () => {
    const stepped = shadowArea([steppedTower()]);
    const full = shadowArea([fullTower()]);
    const union = shadowArea([feat(1, PODIUM, 12), feat(2, TOWER, 60)]);
    expect(stepped).toBeLessThan(full * 0.8);
    expect(stepped).toBeCloseTo(union, -1);
  });

  it("keeps a single-part building at its swept-rectangle area", () => {
    const sample = sunAtMelbourneLocal(juneNoon.lat, juneNoon.lon, 2026, 6, 21, 13, 0);
    const [ox, oy] = planShadowOffset(sample, 20)!;
    const expected = 40 * 30 + 40 * Math.abs(oy) + 30 * Math.abs(ox);
    expect(shadowArea([feat(1, PODIUM, 20)])).toBeCloseTo(expected, 0);
  });
});

describe("ground sun hours", () => {
  const cell: Pt = [15, -60];
  const hoursAt = (buildings: BuildingFeat[], at: Pt = cell) =>
    sampleSunHoursGroundCell(computeSunHoursGroundGrid(model(buildings, 240), 2026, 6, 21, 4)!, at[0], at[1]).hours;

  it("gives cells that only a full-width tower shades more sun with the stepped shape", () => {
    expect(hoursAt([steppedTower()])).toBeGreaterThan(hoursAt([fullTower()]) + 0.25);
  });

  it("leaves a single-part building unchanged", () => {
    const single = feat(1, PODIUM, 24);
    const explicit = feat(1, PODIUM, 24, { extrusionParts: [{ ring: PODIUM, holes: [], height: 24 }] });
    expect(hoursAt([explicit])).toBe(hoursAt([single]));
  });

  it("lets sun into a courtyard instead of filling it as solid shade", () => {
    const courtyard = feat(1, rect(-20, -20, 20, 20), 10, { holes: [rect(-10, -10, 10, 10)] });
    const grid = computeSunHoursGroundGrid(model([courtyard], 120), 2026, 12, 21, 2)!;
    const centre = sampleSunHoursGroundCell(grid, 0, 0);
    expect(centre.masked).toBe(false);
    expect(centre.hours).toBeGreaterThan(2);
  });
});

describe("viewshed", () => {
  const eye = { east: 15, north: -50, z: 60 };
  const visible = (buildings: BuildingFeat[]) => {
    const box = { x0: -60, y0: -60, x1: 60, y1: 60 };
    const grid = buildHeightGrid({ buildings, terrain: undefined, sideM: 120 }, box);
    const frame = viewshedFrame(grid, eye.east, eye.north, eye.z, 120);
    const c = Math.floor((15 - box.x0) / grid.cell);
    const r = Math.floor((40 - box.y0) / grid.cell);
    return { value: frame[r * grid.cols + c], target: VIEWSHED_TARGET_LIFT_M };
  };

  it("sees over the podium and beside the setback tower", () => {
    expect(visible([fullTower()]).value).not.toBe(CELL_VISIBLE);
    expect(visible([steppedTower()]).value).toBe(CELL_VISIBLE);
  });

  it("blocks a sightline through the tower itself", () => {
    const grid = buildHeightGrid({ buildings: [steppedTower()], terrain: undefined, sideM: 120 }, { x0: -60, y0: -60, x1: 60, y1: 60 });
    const at = (e: number, n: number) => grid.surface[Math.floor((n + 60) / grid.cell) * grid.cols + Math.floor((e + 60) / grid.cell)];
    expect(at(0, 8)).toBe(60);
    expect(at(15, 8)).toBe(12);
    expect(at(0, -10)).toBe(12);
  });
});

describe("wind", () => {
  it("rasterises each part at its own height", () => {
    const obs = rasterGroundWindObstacles(model([steppedTower()], 240));
    const heightAt = (e: number, n: number) => obs.heights[groundWindCellIndex(obs, e, n)];
    expect(heightAt(0, 8)).toBe(60);
    expect(heightAt(15, 8)).toBe(12);
    expect(heightAt(0, -10)).toBe(12);
  });

  it("leaves a shorter wake behind the podium than behind a full-width tower", () => {
    const speed = (building: BuildingFeat) =>
      sampleGroundWindFlow(buildGroundWindGrid(model([building], 240), 12), 100, 12, { east: 0, north: 0, speed: 0 }).speed;
    expect(speed(steppedTower())).toBeGreaterThan(speed(fullTower()) + 0.2);
  });

  it("keeps a single-part building at its own height and leaves courtyards open", () => {
    const courtyard = feat(1, rect(-20, -20, 20, 20), 10, { holes: [rect(-8, -8, 8, 8)] });
    const obs = rasterGroundWindObstacles(model([courtyard], 240));
    expect(obs.heights[groundWindCellIndex(obs, 15, 0)]).toBe(10);
    expect(obs.heights[groundWindCellIndex(obs, 0, 0)]).toBe(0);
  });
});

describe("sky angle", () => {
  const neighbour = feat(1, rect(-20, 0, 20, 10), 12);
  const pieceFacing = (scene: ReturnType<typeof skyScene>) => {
    let best = -1;
    scene.pieces.forEach((piece, index) => {
      const wall = scene.walls[piece.wall]!;
      if (wall.buildingId !== 1 || wall.normal[1] < 0.9) return;
      if (best < 0 || Math.abs(piece.mid[0]) < Math.abs(scene.pieces[best]!.mid[0])) best = index;
    });
    return best;
  };
  const across = (building: BuildingFeat) => {
    const scene = skyScene({ buildings: [neighbour, building], terrain: null, sideM: 500 });
    return skySection(scene, pieceFacing(scene), 2);
  };
  const shift = (ring: Ring, dy: number): Ring => ring.map(([x, y]) => [x, y + dy] as Pt);
  const podium = shift(rect(-20, 0, 20, 20), 30);
  const tower = shift(rect(-10, 10, 10, 20), 30);

  it("reads the podium at the near distance and the setback tower further back", () => {
    const section = across(feat(2, podium, 60, { extrusionParts: [{ ring: podium, holes: [], height: 12 }, { ring: tower, holes: [], height: 60 }] }));
    const full = across(feat(2, podium, 60));
    expect(section.obstructions.map((o) => [Math.round(o.nearM), o.topZ])).toEqual([[20, 12], [30, 60]]);
    expect(section.angleDeg!).toBeLessThan(full.angleDeg!);
  });

  it("keeps a single-part neighbour as one obstruction", () => {
    const section = across(feat(2, podium, 22));
    expect(section.obstructions).toHaveLength(1);
    expect(section.angleDeg!).toBeCloseTo((Math.atan(20 / 20) * 180) / Math.PI, 0);
  });
});
