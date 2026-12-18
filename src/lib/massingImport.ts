import type rhino3dm from "rhino3dm/rhino3dm.module.js";
import { mgaToLocal, projectLocal } from "./crs";
import { mgaZone } from "./crsZone";
import {
  buildingGroupingNote,
  isDefaultLayerPath,
  layerLeafName,
  layerScheme,
  levelsFromUserText,
  modelNameFromFile,
  visibleBuildings,
} from "./massingBuildings";
import type { CityModel, LonLat } from "../types";

export { normaliseMassingColour } from "./massingBuildings";

type Rhino = Awaited<ReturnType<typeof rhino3dm>>;
type RhinoDoc = InstanceType<Rhino["File3dm"]>;

export const MASSING_MAX_FILE_BYTES = 500 * 1024 * 1024;
export const MASSING_WARN_FILE_BYTES = 100 * 1024 * 1024;
export const MASSING_MAX_TRIANGLES = 2_000_000;

export const MASSING_NOT_SAVED =
  "Imported, but this browser has no room to keep the file. It will need importing again after a reload.";

export const MASSING_FILE_TOO_BIG = `This file is over ${MASSING_MAX_FILE_BYTES / 1048576} MB. Reduce the model or mesh it more coarsely in Rhino.`;
export const MASSING_MAX_MODELS = 20;

const MGA_MIN_EASTING = 100_000;
const MGA_MIN_NORTHING = 1_000_000;

export type MassingPlacementMode = "mga" | "click";

export type MassingPlacement = { e: number; n: number; base: number; rotDeg: number };

export type ParsedMassingBuilding = {
  id: string;
  name: string;
  layerPath: string | null;
  scheme: string | null;
  use: null;
  levels: number | null;
  groupedBy: "userText" | "layer" | "file";
  triStart: number;
  triEnd: number;
  vertexStart: number;
  vertexEnd: number;
  baseZ: number;
  topZ: number;
  height: number;
  edgeStart?: number;
  edgeEnd?: number;
  fileColour?: string;
};

export type ImportedMassingBuilding = ParsedMassingBuilding & { visible: boolean; colour?: string };

export type ParsedMassing = {
  buildings: ParsedMassingBuilding[];
  positions: Float32Array;
  edgePositions?: Float32Array;
  indices: Uint32Array;
  triangles: number;
  partTriangleStarts: number[];
  objectTriangleStarts?: number[];
  anchor: { e: number; n: number; z: number };
  halfExtent: { x: number; y: number };
  sourceUnits: string;
  unitScale: number;
  fileZone: number | null;
  rejectedSurfaces: number;
  notes: string[];
};

export type ImportedMassing = {
  id: string;
  name: string;
  fileBytes: number;
  mode: MassingPlacementMode;
  placement: MassingPlacement;
  visible: boolean;
  colour?: string;
} & Omit<ParsedMassing, "buildings"> & { buildings: ImportedMassingBuilding[] };

export type ImportedMassingFileFields = Pick<
  ImportedMassing,
  "id" | "name" | "fileBytes" | "mode" | "placement" | "visible" | "colour"
>;

export function toImportedMassing(parsed: ParsedMassing, file: ImportedMassingFileFields): ImportedMassing {
  return { ...parsed, ...file, buildings: visibleBuildings(parsed.buildings) };
}

export class MassingImportError extends Error {}

const UNIT_METRES: Record<string, number> = {
  Millimeters: 0.001,
  Centimeters: 0.01,
  Decimeters: 0.1,
  Meters: 1,
  Kilometers: 1000,
  Inches: 0.0254,
  Feet: 0.3048,
};

function unitInfo(rhino: Rhino, doc: RhinoDoc): { name: string; scale: number } {
  const value = doc.settings().modelUnitSystem as unknown;
  const enumObject = rhino.UnitSystem as unknown as Record<string, unknown>;
  let name = "Meters";
  for (const [key, entry] of Object.entries(enumObject)) {
    if (entry === value || (entry as { value?: unknown })?.value === (value as { value?: unknown })?.value) {
      name = key;
      break;
    }
  }
  if (name === "None") return { name: "unset", scale: 1 };
  const scale = UNIT_METRES[name];
  if (scale == null) throw new MassingImportError(`File units are ${name}. Save it in metres or millimetres.`);
  return { name, scale };
}

function sameEnum(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  const av = (a as { value?: unknown })?.value;
  return av != null && av === (b as { value?: unknown })?.value;
}

function fileZoneOf(doc: RhinoDoc): number | null {
  const getvalue = doc.strings().getvalue as unknown as (key: string) => string | undefined;
  let crs = "";
  try {
    crs = getvalue.call(doc.strings(), "CRS") ?? "";
  } catch {
    crs = "";
  }
  const epsg = /EPSG:78(\d\d)/.exec(crs);
  if (epsg) return Number(epsg[1]);
  const anchor = doc.settings().earthAnchorPoint;
  const lon = anchor?.earthBasepointLongitude;
  const lat = anchor?.earthBasepointLatitude;
  if (Number.isFinite(lon) && Number.isFinite(lat) && lon > 90 && lon < 174 && lat < 0) return mgaZone(lon);
  return null;
}

type MeshLike = {
  vertices(): { count: number; point3dAt(index: number): number[] };
  faces(): { count: number; get(index: number): number[] };
};

type RhinoObject = ReturnType<ReturnType<RhinoDoc["objects"]>["get"]>;

type BuildingGroup = Omit<
  ParsedMassingBuilding,
  "triStart" | "triEnd" | "vertexStart" | "vertexEnd" | "baseZ" | "topZ" | "height"
>;

function userText(object: RhinoObject): Map<string, string> {
  const out = new Map<string, string>();
  const attributes = object.attributes() as unknown as { getUserStrings?: () => [string, string][] };
  for (const [key, value] of attributes.getUserStrings?.() ?? []) {
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (trimmed && !out.has(key.trim().toLowerCase())) out.set(key.trim().toLowerCase(), trimmed);
  }
  return out;
}

function layerPathOf(doc: RhinoDoc, object: RhinoObject): string | null {
  const index = object.attributes().layerIndex;
  const layers = doc.layers();
  if (!Number.isInteger(index) || index < 0 || index >= layers.count) return null;
  return layers.get(index)?.fullPath || null;
}

type RhinoColour = { r: number; g: number; b: number };

export function rhinoColourHex(colour: RhinoColour | null | undefined): string | undefined {
  if (!colour || ![colour.r, colour.g, colour.b].every((v) => Number.isFinite(v))) return undefined;
  return `#${[colour.r, colour.g, colour.b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
}

function fileColourOf(rhino: Rhino, doc: RhinoDoc, object: RhinoObject): string | undefined {
  const attributes = object.attributes() as unknown as { colorSource: unknown; objectColor: RhinoColour; layerIndex: number };
  if (sameEnum(attributes.colorSource, rhino.ObjectColorSource.ColorFromObject)) return rhinoColourHex(attributes.objectColor);
  const layers = doc.layers();
  const index = attributes.layerIndex;
  if (!Number.isInteger(index) || index < 0 || index >= layers.count) return undefined;
  const colour = (layers.get(index) as unknown as { color?: RhinoColour } | null)?.color;
  if (!colour || colour.r + colour.g + colour.b === 0) return undefined;
  return rhinoColourHex(colour);
}

function buildingGroupFor(rhino: Rhino, doc: RhinoDoc, object: RhinoObject, modelName: string): BuildingGroup {
  const text = userText(object);
  const layerPath = layerPathOf(doc, object);
  const levels = levelsFromUserText(text.get("levels"));
  const named = text.get("building");
  const base = { layerPath, scheme: layerScheme(layerPath), use: null, levels, fileColour: fileColourOf(rhino, doc, object) };
  if (named) return { ...base, id: `text:${named}`, name: named, groupedBy: "userText" };
  if (!isDefaultLayerPath(layerPath)) {
    return { ...base, id: `layer:${layerPath}`, name: layerLeafName(layerPath!), groupedBy: "layer" };
  }
  return { ...base, id: "file", name: modelName, layerPath: null, scheme: null, groupedBy: "file" };
}

/**
 * Read a Rhino .3dm into one triangle soup, grouped into buildings by `building` user text, then
 * by layer, else one building for the whole file. Meshes are used as is; Extrusions and Breps use
 * their cached render meshes. A surface without a render mesh is rejected (rhino3dm cannot mesh
 * NURBS), with a note to run _Mesh in Rhino. Coordinates are scaled to metres and kept in the
 * file's frame.
 */
export function parseMassing3dm(rhino: Rhino, bytes: Uint8Array, fileName?: string): ParsedMassing {
  if (bytes.byteLength > MASSING_MAX_FILE_BYTES) {
    throw new MassingImportError(MASSING_FILE_TOO_BIG);
  }
  const doc = rhino.File3dm.fromByteArray(bytes);
  if (!doc) throw new MassingImportError("This is not a Rhino .3dm file rhino3dm can read.");
  try {
    const units = unitInfo(rhino, doc);
    const fileZone = fileZoneOf(doc);
    const modelName = modelNameFromFile(fileName);
    const groups = new Map<string, BuildingGroup>();
    const groupMeshes = new Map<string, MeshLike[][]>();
    const addMeshes = (object: RhinoObject, found: MeshLike[]) => {
      const candidate = buildingGroupFor(rhino, doc, object, modelName);
      const group = groups.get(candidate.id);
      if (group) {
        group.levels ??= candidate.levels;
      } else {
        groups.set(candidate.id, candidate);
      }
      groupMeshes.set(candidate.id, [...(groupMeshes.get(candidate.id) ?? []), found]);
    };
    let rejectedSurfaces = 0;
    let blocks = 0;
    const objects = doc.objects();
    for (let i = 0; i < objects.count; i++) {
      const object = objects.get(i);
      const geometry = object.geometry() as unknown as {
        objectType: unknown;
        getMesh?: (type: unknown) => MeshLike | null;
        faces?: () => { count: number; get(index: number): { getMesh(type: unknown): MeshLike | null } };
      };
      const type = geometry.objectType;
      if (sameEnum(type, rhino.ObjectType.Mesh)) {
        addMeshes(object, [geometry as unknown as MeshLike]);
      } else if (sameEnum(type, rhino.ObjectType.Extrusion)) {
        const mesh = geometry.getMesh?.(rhino.MeshType.Any) ?? null;
        if (mesh) addMeshes(object, [mesh]);
        else rejectedSurfaces++;
      } else if (sameEnum(type, rhino.ObjectType.Brep)) {
        const faces = geometry.faces!();
        const parts: MeshLike[] = [];
        let ok = faces.count > 0;
        for (let f = 0; f < faces.count && ok; f++) {
          const mesh = faces.get(f).getMesh(rhino.MeshType.Any);
          if (mesh) parts.push(mesh);
          else ok = false;
        }
        if (ok) addMeshes(object, parts);
        else rejectedSurfaces++;
      } else if (sameEnum(type, rhino.ObjectType.Surface) || sameEnum(type, rhino.ObjectType.SubD)) {
        rejectedSurfaces++;
      } else if (sameEnum(type, rhino.ObjectType.InstanceReference)) {
        blocks++;
      }
    }

    let triangles = 0;
    for (const objects of groupMeshes.values()) {
      for (const mesh of objects.flat()) {
        const faces = mesh.faces();
        for (let f = 0; f < faces.count; f++) {
          const [, , c, d] = faces.get(f);
          triangles += c === d ? 1 : 2;
        }
      }
    }
    if (triangles > MASSING_MAX_TRIANGLES) {
      throw new MassingImportError(
        `This model has ${triangles.toLocaleString()} triangles; the limit is ${MASSING_MAX_TRIANGLES.toLocaleString()}. Reduce the mesh in Rhino.`,
      );
    }
    if (triangles === 0) {
      throw new MassingImportError(
        rejectedSurfaces > 0
          ? "No meshes found. Surfaces need a render mesh: run _Mesh (or shade the viewport) in Rhino, then save."
          : "No meshes, extrusions or polysurfaces found in this file.",
      );
    }

    const world: number[] = [];
    const indices = new Uint32Array(triangles * 3);
    const partTriangleStarts: number[] = [];
    const objectTriangleStarts: number[] = [];
    const ranges: { triStart: number; triEnd: number; vertexStart: number; vertexEnd: number }[] = [];
    let t = 0;
    for (const group of groups.values()) {
      const triStart = t / 3;
      const vertexStart = world.length / 3;
      for (const object of groupMeshes.get(group.id)!) {
        objectTriangleStarts.push(t / 3);
        for (const mesh of object) {
          partTriangleStarts.push(t / 3);
          const base = world.length / 3;
          const vertices = mesh.vertices();
          for (let v = 0; v < vertices.count; v++) {
            const [x, y, z] = vertices.point3dAt(v);
            world.push(x * units.scale, y * units.scale, z * units.scale);
          }
          const faces = mesh.faces();
          for (let f = 0; f < faces.count; f++) {
            const [a, b, c, d] = faces.get(f);
            indices[t++] = base + a;
            indices[t++] = base + b;
            indices[t++] = base + c;
            if (c !== d) {
              indices[t++] = base + a;
              indices[t++] = base + c;
              indices[t++] = base + d;
            }
          }
        }
      }
      ranges.push({ triStart, triEnd: t / 3, vertexStart, vertexEnd: world.length / 3 });
    }
    partTriangleStarts.push(t / 3);
    objectTriangleStarts.push(t / 3);

    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < world.length; i += 3) {
      minX = Math.min(minX, world[i]!);
      maxX = Math.max(maxX, world[i]!);
      minY = Math.min(minY, world[i + 1]!);
      maxY = Math.max(maxY, world[i + 1]!);
      minZ = Math.min(minZ, world[i + 2]!);
    }
    const anchor = { e: (minX + maxX) / 2, n: (minY + maxY) / 2, z: minZ };
    const positions = new Float32Array(world.length);
    for (let i = 0; i < world.length; i += 3) {
      positions[i] = world[i]! - anchor.e;
      positions[i + 1] = world[i + 1]! - anchor.n;
      positions[i + 2] = world[i + 2]! - anchor.z;
    }

    const buildings: ParsedMassingBuilding[] = [...groups.values()].map((group, index) => {
      const range = ranges[index]!;
      let baseZ = Infinity;
      let topZ = -Infinity;
      for (let v = range.vertexStart; v < range.vertexEnd; v++) {
        baseZ = Math.min(baseZ, world[v * 3 + 2]! - anchor.z);
        topZ = Math.max(topZ, world[v * 3 + 2]! - anchor.z);
      }
      return { ...group, ...range, baseZ, topZ, height: topZ - baseZ };
    }).filter((building) => building.triEnd > building.triStart);

    const notes: string[] = [];
    if (units.name === "unset") notes.push("File units are not set. Read as metres.");
    else if (units.scale !== 1) notes.push(`File units are ${units.name.toLowerCase()}. Scaled ×${units.scale} to metres.`);
    if (rejectedSurfaces > 0) {
      notes.push(
        `${rejectedSurfaces} surface${rejectedSurfaces === 1 ? "" : "s"} left out: no render mesh. Run _Mesh in Rhino and save, or shade the viewport before saving.`,
      );
    }
    if (blocks > 0) notes.push(`${blocks} block instance${blocks === 1 ? "" : "s"} left out. Explode blocks in Rhino first.`);
    notes.push(buildingGroupingNote(buildings));
    return {
      buildings,
      positions,
      indices,
      triangles,
      partTriangleStarts,
      objectTriangleStarts,
      anchor,
      halfExtent: { x: (maxX - minX) / 2, y: (maxY - minY) / 2 },
      sourceUnits: units.name,
      unitScale: units.scale,
      fileZone,
      rejectedSurfaces,
      notes,
    };
  } finally {
    doc.destroy();
  }
}

export function looksLocal(parsed: Pick<ParsedMassing, "anchor">): boolean {
  return Math.abs(parsed.anchor.e) < MGA_MIN_EASTING || Math.abs(parsed.anchor.n) < MGA_MIN_NORTHING;
}

export function mgaPlacement(parsed: Pick<ParsedMassing, "anchor">): MassingPlacement {
  return { e: parsed.anchor.e, n: parsed.anchor.n, base: parsed.anchor.z, rotDeg: 0 };
}

export function cutCentrePlacement(model: Pick<CityModel, "center">, zone: number, base: number): MassingPlacement {
  const [e, n] = projectLocal([0, 0], model.center, zone);
  return { e, n, base, rotDeg: 0 };
}

export function placedMga(
  massing: Pick<ParsedMassing, "positions">,
  placement: MassingPlacement,
  i: number,
): [number, number, number] {
  const x = massing.positions[i * 3]!;
  const y = massing.positions[i * 3 + 1]!;
  const z = massing.positions[i * 3 + 2]!;
  const r = (placement.rotDeg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  return [placement.e + x * cos - y * sin, placement.n + x * sin + y * cos, placement.base + z];
}

const PROJECTION_GRID = 32;

export type MgaToLocalGrid = { minE: number; minN: number; stepE: number; stepN: number; xy: Float64Array };

export function mgaToLocalGrid(
  minE: number,
  minN: number,
  maxE: number,
  maxN: number,
  origin: LonLat,
  zone: number,
): MgaToLocalGrid {
  const stepE = Math.max(maxE - minE, 1) / PROJECTION_GRID;
  const stepN = Math.max(maxN - minN, 1) / PROJECTION_GRID;
  const xy = new Float64Array((PROJECTION_GRID + 1) * (PROJECTION_GRID + 1) * 2);
  for (let j = 0; j <= PROJECTION_GRID; j++) {
    for (let i = 0; i <= PROJECTION_GRID; i++) {
      const [x, y] = mgaToLocal(minE + i * stepE, minN + j * stepN, origin, zone);
      const k = (j * (PROJECTION_GRID + 1) + i) * 2;
      xy[k] = x;
      xy[k + 1] = y;
    }
  }
  return { minE, minN, stepE, stepN, xy };
}

export function gridToLocal(grid: MgaToLocalGrid, e: number, n: number, out: [number, number]): void {
  const u = Math.min(Math.max((e - grid.minE) / grid.stepE, 0), PROJECTION_GRID);
  const v = Math.min(Math.max((n - grid.minN) / grid.stepN, 0), PROJECTION_GRID);
  const i = Math.min(Math.floor(u), PROJECTION_GRID - 1);
  const j = Math.min(Math.floor(v), PROJECTION_GRID - 1);
  const fu = u - i;
  const fv = v - j;
  const row = PROJECTION_GRID + 1;
  const k00 = (j * row + i) * 2;
  const k10 = k00 + 2;
  const k01 = k00 + row * 2;
  const k11 = k01 + 2;
  const xy = grid.xy;
  out[0] = (xy[k00]! * (1 - fu) + xy[k10]! * fu) * (1 - fv) + (xy[k01]! * (1 - fu) + xy[k11]! * fu) * fv;
  out[1] = (xy[k00 + 1]! * (1 - fu) + xy[k10 + 1]! * fu) * (1 - fv) + (xy[k01 + 1]! * (1 - fu) + xy[k11 + 1]! * fu) * fv;
}

const placedCache = new WeakMap<Float32Array, { key: string; out: Float64Array }>();

export function placedLocal(
  massing: Pick<ParsedMassing, "positions">,
  placement: MassingPlacement,
  origin: LonLat,
  zone: number,
): Float64Array {
  const key = `${placement.e},${placement.n},${placement.base},${placement.rotDeg}|${origin.lat},${origin.lon}|${zone}`;
  const cached = placedCache.get(massing.positions);
  if (cached?.key === key) return cached.out;
  const positions = massing.positions;
  const count = positions.length / 3;
  const out = new Float64Array(count * 3);
  const r = (placement.rotDeg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  let minE = Infinity;
  let maxE = -Infinity;
  let minN = Infinity;
  let maxN = -Infinity;
  for (let i = 0; i < count; i++) {
    const x = positions[i * 3]!;
    const y = positions[i * 3 + 1]!;
    const e = placement.e + x * cos - y * sin;
    const n = placement.n + x * sin + y * cos;
    out[i * 3] = e;
    out[i * 3 + 1] = n;
    out[i * 3 + 2] = placement.base + positions[i * 3 + 2]!;
    if (e < minE) minE = e;
    if (e > maxE) maxE = e;
    if (n < minN) minN = n;
    if (n > maxN) maxN = n;
  }
  if (count > 0) {
    const grid = mgaToLocalGrid(minE, minN, maxE, maxN, origin, zone);
    const xy: [number, number] = [0, 0];
    for (let i = 0; i < count; i++) {
      gridToLocal(grid, out[i * 3]!, out[i * 3 + 1]!, xy);
      out[i * 3] = xy[0];
      out[i * 3 + 1] = xy[1];
    }
  }
  placedCache.set(massing.positions, { key, out });
  return out;
}

export function fractionOutsideCut(local: Float64Array, sideM: number): number {
  const half = sideM / 2;
  const count = local.length / 3;
  if (count === 0) return 0;
  let outside = 0;
  for (let i = 0; i < count; i++) {
    if (Math.abs(local[i * 3]!) > half || Math.abs(local[i * 3 + 1]!) > half) outside++;
  }
  return outside / count;
}

export function massingWarnings(
  massing: ImportedMassing,
  local: Float64Array,
  model: Pick<CityModel, "sideM">,
  cutZone: number,
): string[] {
  const out: string[] = [];
  if (massing.fileBytes > MASSING_WARN_FILE_BYTES) {
    out.push(`Large file (${(massing.fileBytes / 1048576).toFixed(0)} MB). Exports and reloads will be slow.`);
  }
  const outside = fractionOutsideCut(local, model.sideM);
  if (outside >= 0.999) out.push("The model is entirely outside this cut.");
  else if (outside > 0) out.push(`${Math.round(outside * 100)}% of the model falls outside this cut.`);
  if (massing.unitScale !== 1 || massing.sourceUnits === "unset") {
    out.push(massing.notes.find((note) => note.startsWith("File units")) ?? "File units are not metres.");
  }
  if (looksLocal(massing)) {
    out.push("Coordinates look local, not MGA 2020. Use Click to place.");
  }
  if (massing.fileZone != null && massing.fileZone !== cutZone) {
    out.push(`The file is in MGA zone ${massing.fileZone}; this cut is zone ${cutZone} (EPSG:78${cutZone}).`);
  }
  if (massing.rejectedSurfaces > 0) {
    out.push(massing.notes.find((note) => note.includes("render mesh")) ?? "Some surfaces were left out.");
  }
  return out;
}

export function canAddMassing(existing: Pick<ImportedMassing, "triangles">[], triangles: number): string | null {
  if (existing.length >= MASSING_MAX_MODELS) return "Up to 20 imported models. Remove one first.";
  const total = existing.reduce((sum, item) => sum + item.triangles, 0) + triangles;
  if (total > MASSING_MAX_TRIANGLES) {
    return `Imported models would total ${total.toLocaleString()} triangles; the limit is ${MASSING_MAX_TRIANGLES.toLocaleString()}.`;
  }
  return null;
}
