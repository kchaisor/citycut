import { describe, expect, it } from "vitest";
import { projectLocal } from "./crs";
import { wholeFileBuildings } from "./massingBuildings";
import { massingSceneBounds, onModelSite, withAnalysisExtent, withoutMapContext } from "./massingContext";
import { MASSING_EXTENT_MARGIN_M, massingExtent, massingGroundField } from "./massingGround";
import type { ImportedMassing } from "./massingImport";
import { sampleTerrain } from "./terrain";
import type { CityModel } from "../types";

const origin = { lon: 151.1816, lat: -33.8673 };
const zone = 56;
const sideM = 200;

function wideSite(withStray = false): ImportedMassing {
  const [e, n] = projectLocal([0, 0], origin, zone);
  const p: number[] = [];
  const idx: number[] = [];
  for (const [x, y] of [[-150, -60], [150, -60], [150, 60], [-150, 60]]) p.push(x!, y!, 4 + x! * 0.02);
  idx.push(0, 1, 2, 0, 2, 3);
  for (const [x, y, z] of [[10, -10, 4], [20, -10, 4], [15, 0, 90]]) p.push(x!, y!, z!);
  idx.push(4, 5, 6);
  if (withStray) {
    for (const [x, y] of [[-900_000, -900_000], [-899_990, -900_000], [-899_995, -899_990]]) p.push(x!, y!, 0);
    idx.push(7, 8, 9);
  }
  const positions = new Float32Array(p);
  const triangles = idx.length / 3;
  return {
    id: "wide", name: "Terrain.3dm", fileBytes: 1, mode: "mga", visible: true,
    buildings: wholeFileBuildings({ positions, triangles }, "Terrain.3dm"),
    positions, indices: new Uint32Array(idx), triangles, partTriangleStarts: [0, 2, triangles],
    anchor: { e, n, z: 0 }, halfExtent: { x: 150, y: 60 }, sourceUnits: "Meters", unitScale: 1,
    fileZone: zone, rejectedSurfaces: 0, notes: [],
    placement: { e, n, base: 0, rotDeg: 0 },
  };
}

function cut(): CityModel {
  return {
    placeLabel: "Test", center: origin, sideM, widthM: sideM, heightM: sideM * 0.7, frameShape: "a3",
    layers: {} as CityModel["layers"], buildings: [], roads: [], areas: [], trees: [], roadKm: 0,
    buildingCapHit: false, sourceNote: "",
  };
}

describe("imported model extent", () => {
  it("covers the whole model, past the cut", () => {
    const extent = massingExtent([wideSite()], origin, zone, sideM)!;
    expect(extent.halfE).toBeCloseTo(150 + MASSING_EXTENT_MARGIN_M, -1);
    expect(extent.halfN).toBeCloseTo(60 + MASSING_EXTENT_MARGIN_M, -1);
    expect(extent.maxZ).toBeCloseTo(90, 0);
  });

  it("ignores stray geometry far from the site", () => {
    const extent = massingExtent([wideSite(true)], origin, zone, sideM)!;
    expect(extent.halfE).toBeLessThan(sideM);
    expect(extent.halfN).toBeLessThan(sideM);
  });

  it("keeps the camera clip box around the whole model", () => {
    const bounds = massingSceneBounds(massingExtent([wideSite()], origin, zone, sideM))!;
    expect(bounds.max[0]).toBeGreaterThan(150);
    expect(bounds.max[1]).toBeCloseTo(90, 0);
    expect(massingSceneBounds(null)).toBeNull();
  });

  it("builds the model's ground beyond the cut", () => {
    const extent = massingExtent([wideSite()], origin, zone, sideM);
    const field = massingGroundField([wideSite()], origin, zone, sideM, extent)!;
    expect(field.extentM).toBeGreaterThan(300);
    expect(onModelSite(field, 140, 0, sideM)).toBe(true);
    expect(onModelSite(field, -140, 50, sideM)).toBe(true);
    expect(sampleTerrain(field, 140, 0, sideM)).toBeCloseTo(4 + 140 * 0.02, 0);
  });

  it("widens wind and sun hours to the model only with Use my model as context on", () => {
    const extent = massingExtent([wideSite()], origin, zone, sideM);
    const off = withAnalysisExtent(withoutMapContext(cut(), false, null, extent));
    expect(off.widthM).toBe(sideM);
    const on = withAnalysisExtent(withoutMapContext(cut(), true, null, extent));
    expect(on.widthM).toBeGreaterThanOrEqual(300);
    expect(on.heightM).toBeGreaterThanOrEqual(2 * 60);
    expect(on.sideM).toBe(on.widthM);
  });
});
