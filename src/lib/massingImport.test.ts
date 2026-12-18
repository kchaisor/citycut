import { describe, expect, it } from "vitest";
import { mgaToLocal, projectLocal } from "./crs";
import { mgaCrs } from "./crsZone";
import { cityModelTo3dm, IMPORTED_MASSING_LAYER, loadRhino } from "./rhinoExport";
import {
  canAddMassing,
  fractionOutsideCut,
  looksLocal,
  massingWarnings,
  MassingImportError,
  mgaPlacement,
  parseMassing3dm,
  placedLocal,
  placedMga,
  rhinoColourHex,
  toImportedMassing,
  type ImportedMassing,
} from "./massingImport";
import { massingBuildingColour } from "./massingBuildings";
import type { CityModel, Pt } from "../types";

const origin = { lon: 144.98038, lat: -37.81356 };
const zone = mgaCrs(origin.lon).zone;

function square(center: Pt, size: number): Pt[] {
  const h = size / 2;
  return [
    [center[0] - h, center[1] - h],
    [center[0] + h, center[1] - h],
    [center[0] + h, center[1] + h],
    [center[0] - h, center[1] + h],
    [center[0] - h, center[1] - h],
  ];
}

const model: CityModel = {
  placeLabel: "East Melbourne",
  center: origin,
  sideM: 1000,
  layers: { buildings: true, roads: false, waterGreen: false, trees: false },
  buildings: [{ id: 1, ring: square([0, 0], 40), holes: [], height: 73.1, use: "residential", source: "none" }],
  roads: [],
  areas: [],
  trees: [],
  roadKm: 0,
  buildingCapHit: false,
  sourceNote: "test",
};

type Rhino = Awaited<ReturnType<typeof loadRhino>>;

function addBox(
  rhino: Rhino,
  doc: InstanceType<Rhino["File3dm"]>,
  min: number[],
  max: number[],
  attributes = new rhino.ObjectAttributes(),
) {
  const mesh = new rhino.Mesh();
  const v = mesh.vertices();
  v.useDoublePrecisionVertices = true;
  const [x0, y0, z0] = min as [number, number, number];
  const [x1, y1, z1] = max as [number, number, number];
  for (const [x, y, z] of [
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
  ] as const) (v as unknown as { addPoint3d(x: number, y: number, z: number): number }).addPoint3d(x, y, z);
  const f = mesh.faces();
  f.addQuadFace(0, 3, 2, 1);
  f.addQuadFace(4, 5, 6, 7);
  f.addQuadFace(0, 1, 5, 4);
  f.addQuadFace(1, 2, 6, 5);
  f.addQuadFace(2, 3, 7, 6);
  f.addQuadFace(3, 0, 4, 7);
  doc.objects().addMesh(mesh, attributes);
}

function asImported(parsed: ReturnType<typeof parseMassing3dm>, bytes: number): ImportedMassing {
  return toImportedMassing(parsed, { id: "t", name: "box", fileBytes: bytes, mode: "mga", placement: mgaPlacement(parsed), visible: true });
}

describe(".3dm massing import", () => {
  it("round-trips: a box drawn at known MGA on a CityCut export lands within 0.05 m", async () => {
    const rhino = await loadRhino();
    const exported = await cityModelTo3dm(model, { hideTrees: true });
    const doc = rhino.File3dm.fromByteArray(exported);
    const [e0, n0] = projectLocal([110, 65], origin, zone);
    const [e1, n1] = projectLocal([130, 95], origin, zone);
    addBox(rhino, doc, [e0, n0, 12.5], [e1, n1, 57.5]);
    const bytes = doc.toByteArray();
    doc.destroy();

    const parsed = parseMassing3dm(rhino, bytes);
    expect(parsed.sourceUnits).toBe("Meters");
    expect(parsed.fileZone).toBe(55);
    expect(looksLocal(parsed)).toBe(false);
    const local = placedLocal(parsed, mgaPlacement(parsed), origin, zone);
    const want = [
      [110, 65, 12.5], [130, 95, 57.5],
    ];
    for (const [x, y, z] of want) {
      let best = Infinity;
      for (let i = 0; i < local.length; i += 3) {
        best = Math.min(best, Math.hypot(local[i]! - x!, local[i + 1]! - y!, local[i + 2]! - z!));
      }
      expect(best).toBeLessThan(0.05);
    }
    for (let i = 0; i < parsed.positions.length / 3; i++) {
      const [e, n] = placedMga(parsed, mgaPlacement(parsed), i);
      const back = projectLocal(mgaToLocal(e, n, origin, zone), origin, zone);
      expect(Math.hypot(back[0] - e, back[1] - n)).toBeLessThan(0.001);
    }
  });

  it("writes imports to their own .3dm layer at the same MGA coordinates", async () => {
    const rhino = await loadRhino();
    const doc = new rhino.File3dm();
    doc.settings().modelUnitSystem = rhino.UnitSystem.Meters;
    const [e0, n0] = projectLocal([-50, -50], origin, zone);
    addBox(rhino, doc, [e0, n0, 10], [e0 + 15, n0 + 15, 40]);
    const parsed = parseMassing3dm(rhino, doc.toByteArray());
    doc.destroy();
    const out = rhino.File3dm.fromByteArray(
      await cityModelTo3dm(model, { importedMassing: [asImported(parsed, 1)] }),
    );
    try {
      let found = 0;
      for (let i = 0; i < out.objects().count; i++) {
        const object = out.objects().get(i);
        if (out.layers().get(object.attributes().layerIndex).fullPath !== IMPORTED_MASSING_LAYER) continue;
        found++;
        const vertices = (object.geometry() as unknown as { vertices(): { count: number; point3dAt(i: number): number[] } }).vertices();
        let minE = Infinity, minN = Infinity, minZ = Infinity;
        for (let v = 0; v < vertices.count; v++) {
          const [x, y, z] = vertices.point3dAt(v);
          minE = Math.min(minE, x!); minN = Math.min(minN, y!); minZ = Math.min(minZ, z!);
        }
        expect(Math.abs(minE - e0)).toBeLessThan(0.05);
        expect(Math.abs(minN - n0)).toBeLessThan(0.05);
        expect(Math.abs(minZ - 10)).toBeLessThan(0.05);
      }
      expect(found).toBe(1);
    } finally {
      out.destroy();
    }
  });

  it("scales millimetres, flags local coordinates, outside-cut and wrong zone", async () => {
    const rhino = await loadRhino();
    const doc = new rhino.File3dm();
    doc.settings().modelUnitSystem = rhino.UnitSystem.Millimeters;
    addBox(rhino, doc, [0, 0, 0], [10000, 20000, 30000]);
    const parsed = parseMassing3dm(rhino, doc.toByteArray());
    doc.destroy();
    expect(parsed.unitScale).toBe(0.001);
    expect(parsed.halfExtent.x).toBeCloseTo(5, 6);
    expect(looksLocal(parsed)).toBe(true);
    expect(parsed.fileZone).toBeNull();
    const imported = { ...asImported(parsed, 1), fileZone: 54 };
    const local = placedLocal(imported, imported.placement, origin, zone);
    const warnings = massingWarnings(imported, local, model, zone).join(" ");
    expect(warnings).toMatch(/millimeters/);
    expect(warnings).toMatch(/look local/);
    expect(warnings).toMatch(/zone 54/);
    expect(warnings).toMatch(/entirely outside/);
    expect(fractionOutsideCut(new Float64Array([0, 0, 0, 600, 0, 0]), 1000)).toBe(0.5);
  });

  it("rotates about the vertical axis through the base centre only", () => {
    const massing = { positions: new Float32Array([10, 0, 5]) };
    const [e, n, z] = placedMga(massing, { e: 1000, n: 2000, base: 3, rotDeg: 90 }, 0);
    expect(e).toBeCloseTo(1000, 6);
    expect(n).toBeCloseTo(2010, 6);
    expect(z).toBe(8);
  });

  it("rejects surfaces without a render mesh, and enforces limits", async () => {
    const rhino = await loadRhino();
    const doc = new rhino.File3dm();
    const sphere = new rhino.Sphere([0, 0, 0], 5);
    doc.objects().add(sphere.toBrep(), new rhino.ObjectAttributes());
    const bytes = doc.toByteArray();
    doc.destroy();
    expect(() => parseMassing3dm(rhino, bytes)).toThrow(/_Mesh/);
    expect(() => parseMassing3dm(rhino, new Uint8Array(500 * 1024 * 1024 + 1))).toThrow(MassingImportError);
    expect(canAddMassing(Array.from({ length: 20 }, () => ({ triangles: 1 })), 1)).toMatch(/20/);
    expect(canAddMassing([{ triangles: 1_999_999 }], 2)).toMatch(/2,000,000/);
    expect(canAddMassing([], 12)).toBeNull();
  });
});

describe("imported layer colours", () => {
  it("takes each layer's Rhino colour, or the object's own colour when it has one", async () => {
    const rhino = await loadRhino();
    const doc = new rhino.File3dm();
    doc.settings().modelUnitSystem = rhino.UnitSystem.Meters;
    const layer = (name: string, color: { r: number; g: number; b: number; a: number }) => {
      const l = new rhino.Layer();
      l.name = name;
      l.color = color;
      return doc.layers().add(l);
    };
    const red = layer("Towers", { r: 200, g: 30, b: 40, a: 255 });
    const blue = layer("Podium", { r: 20, g: 60, b: 220, a: 255 });
    const onLayer = (index: number) => {
      const attributes = new rhino.ObjectAttributes();
      attributes.layerIndex = index;
      return attributes;
    };
    addBox(rhino, doc, [331000, 6250000, 0], [331010, 6250010, 30], onLayer(red));
    const own = onLayer(blue);
    own.colorSource = rhino.ObjectColorSource.ColorFromObject;
    own.objectColor = { r: 10, g: 160, b: 90, a: 255 };
    addBox(rhino, doc, [331020, 6250000, 0], [331030, 6250010, 10], own);
    addBox(rhino, doc, [331040, 6250000, 0], [331050, 6250010, 10], onLayer(layer("Black", { r: 0, g: 0, b: 0, a: 255 })));
    const parsed = parseMassing3dm(rhino, doc.toByteArray());
    doc.destroy();
    const byName = new Map(parsed.buildings.map((building) => [building.name, building]));
    expect(byName.get("Towers")!.fileColour).toBe("#c81e28");
    expect(byName.get("Podium")!.fileColour).toBe("#0aa05a");
    expect(byName.get("Black")!.fileColour).toBeUndefined();

    const item = asImported(parsed, 1);
    const towers = item.buildings.find((building) => building.name === "Towers")!;
    expect(massingBuildingColour(item, towers)).toBe("#c81e28");
    expect(massingBuildingColour({ ...item, colour: "#123456" }, towers)).toBe("#123456");
    expect(massingBuildingColour(item, { ...towers, colour: "#abcdef" })).toBe("#abcdef");
  });

  it("formats Rhino colours as hex", () => {
    expect(rhinoColourHex({ r: 0, g: 0, b: 0 })).toBe("#000000");
    expect(rhinoColourHex({ r: 255, g: 128, b: 1 })).toBe("#ff8001");
    expect(rhinoColourHex(null)).toBeUndefined();
  });
});

describe("placedLocal accuracy and reuse", () => {
  it("matches the exact projection within 1 mm across a 4 km model, rotated", () => {
    const origin = { lon: 145.21555, lat: -37.98382 };
    const zone = 55;
    const [e0, n0] = projectLocal([0, 0], origin, zone);
    const positions = new Float32Array([-2000, -2000, 0, 2000, -2000, 10, 2000, 2000, 20, -2000, 2000, 30, 137, -911, 5]);
    const placement = { e: e0 + 250, n: n0 - 400, base: 3, rotDeg: 17 };
    const local = placedLocal({ positions }, placement, origin, zone);
    for (let i = 0; i < positions.length / 3; i++) {
      const [e, n, z] = placedMga({ positions }, placement, i);
      const [x, y] = mgaToLocal(e, n, origin, zone);
      expect(Math.abs(local[i * 3]! - x)).toBeLessThan(0.001);
      expect(Math.abs(local[i * 3 + 1]! - y)).toBeLessThan(0.001);
      expect(local[i * 3 + 2]).toBeCloseTo(z, 6);
    }
  });

  it("reuses the result until the placement changes", () => {
    const origin = { lon: 145.21555, lat: -37.98382 };
    const positions = new Float32Array([0, 0, 0, 10, 0, 0, 10, 10, 5]);
    const placement = { e: 350_000, n: 5_794_000, base: 0, rotDeg: 0 };
    const first = placedLocal({ positions }, placement, origin, 55);
    expect(placedLocal({ positions }, { ...placement }, origin, 55)).toBe(first);
    expect(placedLocal({ positions }, { ...placement, rotDeg: 90 }, origin, 55)).not.toBe(first);
  });
});
