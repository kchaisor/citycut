import { describe, expect, it } from "vitest";
import { projectLocal } from "./crs";
import { rasterGroundWindObstacles, groundWindCellIndex } from "./groundWindField";
import { wholeFileBuildings } from "./massingBuildings";
import { onModelSite, standsAboveGround, windWalls, withAnalysisExtent } from "./massingContext";
import { massingAnalysisSide, massingGroundField } from "./massingGround";
import type { ImportedMassing } from "./massingImport";
import { sampleTerrain } from "./terrain";
import type { BuildingFeat, CityModel, Pt, TerrainField } from "../types";

const origin = { lon: 151.1816, lat: -33.8673 };
const zone = 56;
const sideM = 200;

type Box = [x0: number, y0: number, x1: number, y1: number, z0: number, z1: number];

function fileOf(objects: Box[]): ImportedMassing {
  const [e, n] = projectLocal([0, 0], origin, zone);
  const p: number[] = [];
  const idx: number[] = [];
  const objectStarts: number[] = [];
  for (const [x0, y0, x1, y1, z0, z1] of objects) {
    objectStarts.push(idx.length / 3);
    const v = p.length / 3;
    for (const z of [z0, z1]) for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) p.push(x!, y!, z);
    const faces = z1 > z0
      ? [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
      : [[4, 5, 6, 7]];
    for (const [a, b, c, d] of faces) idx.push(v + a!, v + b!, v + c!, v + a!, v + c!, v + d!);
  }
  const positions = new Float32Array(p);
  const triangles = idx.length / 3;
  objectStarts.push(triangles);
  return {
    id: "f", name: "Site.3dm", fileBytes: 1, mode: "mga", visible: true,
    buildings: wholeFileBuildings({ positions, triangles }, "Site.3dm"),
    positions, indices: new Uint32Array(idx), triangles,
    partTriangleStarts: objectStarts, objectTriangleStarts: objectStarts,
    anchor: { e, n, z: 0 }, halfExtent: { x: 100, y: 100 }, sourceUnits: "Meters", unitScale: 1,
    fileZone: zone, rejectedSurfaces: 0, notes: [],
    placement: { e, n, base: 0, rotDeg: 0 },
  };
}

function ground(objects: Box[]): TerrainField {
  return massingGroundField([fileOf(objects)], origin, zone, sideM)!;
}

describe("ground from stacked and solid model parts", () => {
  it("counts a gap enclosed by the model as part of the site", () => {
    const field = ground([[-40, -40, 40, -20, 0, 0], [-40, 20, 40, 40, 0, 0], [-40, -20, -20, 20, 0, 0], [20, -20, 40, 20, 0, 0]]);
    expect(onModelSite(field, 0, 0, sideM)).toBe(true);
    expect(onModelSite(field, 70, 70, sideM)).toBe(false);
  });

  it("reads a stack of floor plates as a building, not as raised ground", () => {
    const floors: Box[] = Array.from({ length: 10 }, (_, k) => [10, -5, 20, 5, 5 + 3 * k, 5 + 3 * k + 0.3]);
    const field = ground([[-40, -40, 40, 40, 5, 5], ...floors]);
    expect(sampleTerrain(field, 15, 0, sideM)).toBeCloseTo(5, 0);
  });

  it("reads stacked white-card contour sheets as ground at the top sheet", () => {
    const field = ground([[-40, -40, 40, 40, 0, 1], [-30, -30, 30, 30, 1, 2], [-20, -20, 20, 20, 2, 3]]);
    expect(sampleTerrain(field, 0, 0, sideM)).toBeCloseTo(3, 0);
    expect(sampleTerrain(field, 35, 0, sideM)).toBeCloseTo(1, 0);
  });

  it("takes the top of a deep landform slab as ground, but not the roof of a solid tower on it", () => {
    const field = ground([[-40, -40, 0, 40, -13, 2], [0, -40, 40, 40, 2, 2], [-30, -5, -20, 5, 2, 60]]);
    expect(sampleTerrain(field, -10, 20, sideM)).toBeCloseTo(2, 0);
    expect(sampleTerrain(field, -25, 0, sideM)).toBeCloseTo(2, 0);
  });
});

function caster(id: number, ring: Pt[], topZ: number, holes: Pt[][] = []): BuildingFeat {
  return {
    id, ring, holes, height: topZ, use: "unclassified", source: "none",
    importedMassing: true, importedMassingShadowCaster: true, importedTopZ: topZ,
  };
}

function flat(z: number): TerrainField {
  const cols = 41;
  return {
    cols, rows: cols, heights: new Float32Array(cols * cols).fill(z), min: z, max: z,
    spacingM: sideM / (cols - 1), zoom: 0, metresPerPixel: 5, source: "Your model",
  };
}

function groundless(buildings: BuildingFeat[]): CityModel {
  return {
    center: origin, sideM, buildings, trees: [], roads: [], areas: [], terrain: flat(4), groundless: true,
  } as unknown as CityModel;
}

describe("wind walls in a model used as context", () => {
  const square = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];

  it("blocks wind only where a part stands 3 m or more above the ground beneath it", () => {
    const model = windWalls(groundless([caster(1, square(-50, -50, 0, 0), 5), caster(2, square(20, 20, 40, 40), 30)]));
    const obs = rasterGroundWindObstacles(model);
    expect(obs.solid[groundWindCellIndex(obs, -25, -25)]).toBe(0);
    expect(obs.solid[groundWindCellIndex(obs, 30, 30)]).toBe(1);
  });

  it("leaves a hole in a raised sheet open to the wind", () => {
    const model = windWalls(groundless([caster(1, square(-60, -60, 60, 60), 20, [square(-20, -20, 20, 20)])]));
    const obs = rasterGroundWindObstacles(model);
    expect(obs.solid[groundWindCellIndex(obs, 0, 0)]).toBe(0);
    expect(obs.solid[groundWindCellIndex(obs, 40, 40)]).toBe(1);
  });

  it("draws only parts that stand above the ground as buildings on the plan", () => {
    expect(standsAboveGround({ ...caster(1, square(0, 0, 1, 1), 5), importedRise: 0.5 })).toBe(false);
    expect(standsAboveGround({ ...caster(1, square(0, 0, 1, 1), 5), importedRise: 12 })).toBe(true);
  });
});

describe("analysis area for a model used as context", () => {
  it("grows past the cut to cover the model, ignoring parts placed far away", () => {
    const file = fileOf([[-300, -100, 450, 100, 0, 0], [8_000_000, 0, 8_000_100, 100, 0, 0]]);
    expect(Math.abs(massingAnalysisSide([file], origin, zone, 400) - 900)).toBeLessThan(10);
    expect(massingAnalysisSide([file], origin, zone, 1200)).toBe(1200);
  });

  it("swaps in the larger square and its ground only for a model used as context", () => {
    const field = flat(0);
    const model = groundless([]);
    expect(withAnalysisExtent(model, { sideM: 900, field })).toMatchObject({ sideM: 900, widthM: 900, heightM: 900, terrain: field });
    expect(withAnalysisExtent({ ...model, groundless: false }, { sideM: 900, field }).sideM).toBe(sideM);
    expect(withAnalysisExtent(model, null)).toBe(model);
  });
});
