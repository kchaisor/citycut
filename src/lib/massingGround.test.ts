import { describe, expect, it } from "vitest";
import { projectLocal } from "./crs";
import { wholeFileBuildings } from "./massingBuildings";
import { MASSING_GROUND_OBSTACLE_M, onModelSite, withoutGroundLayers, withoutMapContext } from "./massingContext";
import { massingGroundField } from "./massingGround";
import type { ImportedMassing } from "./massingImport";
import { sampleTerrain } from "./terrain";
import type { BuildingFeat, CityModel, Pt } from "../types";

const origin = { lon: 151.1816, lat: -33.8673 };
const zone = 56;
const sideM = 200;
const slope = (x: number) => 5 + 0.05 * x;

function siteMassing(): ImportedMassing {
  const [e, n] = projectLocal([0, 0], origin, zone);
  const p: number[] = [];
  const idx: number[] = [];
  for (const [x, y] of [[-40, -40], [40, -40], [40, 40], [-40, 40]]) p.push(x!, y!, slope(x!));
  idx.push(0, 1, 2, 0, 2, 3);
  const base = slope(15);
  for (const z of [base, base + 20]) for (const [x, y] of [[15, -5], [25, -5], [25, 5], [15, 5]]) p.push(x!, y!, z);
  for (const [a, b, c, d] of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
    idx.push(4 + a!, 4 + b!, 4 + c!, 4 + a!, 4 + c!, 4 + d!);
  }
  const positions = new Float32Array(p);
  const triangles = idx.length / 3;
  return {
    id: "site", name: "Terrain.3dm", fileBytes: 1, mode: "mga", visible: true,
    buildings: wholeFileBuildings({ positions, triangles }, "Terrain.3dm"),
    positions, indices: new Uint32Array(idx), triangles, partTriangleStarts: [0, 2, triangles],
    anchor: { e, n, z: 0 }, halfExtent: { x: 40, y: 40 }, sourceUnits: "Meters", unitScale: 1,
    fileZone: zone, rejectedSurfaces: 0, notes: [],
    placement: { e, n, base: 0, rotDeg: 0 },
  };
}

function block(id: number, height: number): BuildingFeat {
  const ring: Pt[] = [[0, 0], [5, 0], [5, 5], [0, 5], [0, 0]];
  return { id, ring, holes: [], height, use: "unclassified", source: "none", importedMassing: true };
}

describe("ground from the imported model", () => {
  const field = massingGroundField([siteMassing()], origin, zone, sideM)!;

  it("follows the model's own ground surface, not the map", () => {
    expect(field.source).toBe("Your model");
    for (const x of [-30, 0, 35]) expect(sampleTerrain(field, x, 10, sideM)).toBeCloseTo(slope(x), 0);
  });

  it("keeps the ground under a building at ground level, not its roof", () => {
    expect(sampleTerrain(field, 20, 0, sideM)).toBeLessThan(slope(20) + 1);
  });

  it("keeps stacked floor plates standing as a building and ignores a base plane under the site", () => {
    const [e, n] = projectLocal([0, 0], origin, zone);
    const p: number[] = [];
    const idx: number[] = [];
    const starts: number[] = [];
    const plate = (x0: number, x1: number, y0: number, y1: number, z: number) => {
      starts.push(idx.length / 3);
      const v = p.length / 3;
      for (const zz of [z, z + 0.3]) for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) p.push(x!, y!, zz);
      for (const [a, b, c, d] of [[0, 3, 2, 1], [4, 5, 6, 7]]) idx.push(v + a!, v + b!, v + c!, v + a!, v + c!, v + d!);
    };
    plate(-90, 90, -90, 90, -2);
    plate(-40, 40, -40, 40, 4);
    plate(60, 66, -80, 80, 4);
    for (let level = 0; level < 8; level++) plate(-10, 10, -10, 10, 4.3 + level * 3.2);
    const positions = new Float32Array(p);
    const triangles = idx.length / 3;
    const slabs: ImportedMassing = {
      ...siteMassing(),
      id: "slabs",
      positions,
      indices: new Uint32Array(idx),
      triangles,
      partTriangleStarts: [...starts, triangles],
      buildings: wholeFileBuildings({ positions, triangles }, "Slabs.3dm"),
      anchor: { e, n, z: 0 },
      placement: { e, n, base: 0, rotDeg: 0 },
    };
    const ground = massingGroundField([slabs], origin, zone, sideM)!;
    expect(sampleTerrain(ground, 0, 0, sideM)).toBeCloseTo(4.3, 0);
    expect(sampleTerrain(ground, 30, 30, sideM)).toBeCloseTo(4.3, 0);
    expect(sampleTerrain(ground, 63, 0, sideM)).toBeCloseTo(4.3, 0);
    expect(sampleTerrain(ground, -80, -80, sideM)).toBeCloseTo(-1.7, 0);
  });

  it("marks only the model's footprint as the site", () => {
    expect(onModelSite(field, 0, 0, sideM)).toBe(true);
    expect(onModelSite(field, 20, 0, sideM)).toBe(true);
    expect(onModelSite(field, 80, 80, sideM)).toBe(false);
    expect(onModelSite(null, 80, 80, sideM)).toBe(true);
  });

  it("keeps each tall imported piece as an obstacle and drops ground pieces and layer outlines", () => {
    const model = withoutMapContext({ buildings: [] } as unknown as CityModel, true, field);
    expect(model.terrain).toBe(field);
    const tallPiece = { ...block(1, MASSING_GROUND_OBSTACLE_M + 10), importedMassingShadowCaster: true as const };
    const lawnPiece = { ...block(2, 0.5), importedMassingShadowCaster: true as const };
    const layerOutline = { ...block(3, 12), importedMassingSkipShadow: true as const };
    const mapBuilding = { ...block(4, 20), importedMassing: undefined };
    expect(withoutGroundLayers({ ...model, buildings: [tallPiece, lawnPiece, layerOutline, mapBuilding] }).buildings).toEqual([
      tallPiece,
      mapBuilding,
    ]);
    const mapModel = { buildings: [tallPiece, lawnPiece] } as unknown as CityModel;
    expect(withoutGroundLayers(mapModel)).toBe(mapModel);
  });
});
