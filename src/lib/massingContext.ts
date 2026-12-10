import type { Aabb } from "./isoCamera";
import type { BuildingFeat, CityModel, TerrainField } from "../types";

export type MassingExtent = { halfE: number; halfN: number; minZ: number; maxZ: number };

export const MASSING_GROUND_OBSTACLE_M = 3;

export const MASSING_CONTEXT_STORAGE_PREFIX = "citycut:massing-context:";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function readMassingContext(storage: StorageLike | undefined, cutKey: string): boolean {
  try {
    return storage?.getItem(MASSING_CONTEXT_STORAGE_PREFIX + cutKey) === "1";
  } catch {
    return false;
  }
}

export function writeMassingContext(storage: StorageLike | undefined, cutKey: string, on: boolean): void {
  try {
    if (on) storage?.setItem(MASSING_CONTEXT_STORAGE_PREFIX + cutKey, "1");
    else storage?.removeItem(MASSING_CONTEXT_STORAGE_PREFIX + cutKey);
  } catch {
    return;
  }
}

export function massingContextActive(requested: boolean, importedCount: number): boolean {
  return requested && importedCount > 0;
}

export function withoutMapContext(
  model: CityModel,
  contextOnly: boolean,
  ground: TerrainField | null = null,
  extent: MassingExtent | null = null,
): CityModel {
  if (!contextOnly) return model;
  const widthM = model.widthM ?? model.sideM;
  const heightM = model.heightM ?? model.sideM;
  return {
    ...model,
    analysisSize: extent
      ? { widthM: Math.max(widthM, 2 * extent.halfE), heightM: Math.max(heightM, 2 * extent.halfN) }
      : undefined,
    terrain: ground,
    buildings: [],
    trees: [],
    roads: [],
    tramLines: [],
    areas: [],
    carParks: [],
    blocks: [],
    contours: false,
    contourLayer: null,
    siteBoundaryLines: [],
    nsw: null,
    roadKm: 0,
    groundless: true,
  };
}

export function onModelSite(field: TerrainField | null | undefined, east: number, north: number, sideM: number): boolean {
  const mask = field?.siteMask;
  if (!field || !mask) return true;
  const half = (field.extentM ?? sideM) / 2;
  const col = Math.round((east + half) / field.spacingM);
  const row = Math.round((north + half) / field.spacingM);
  if (col < 0 || row < 0 || col >= field.cols || row >= field.rows) return false;
  return mask[row * field.cols + col] === 1;
}

export function withoutGroundLayers(model: CityModel): CityModel {
  if (!model.groundless) return model;
  return {
    ...model,
    buildings: model.buildings.filter(
      (building: BuildingFeat) => !building.importedMassing || (building.importedRise ?? building.height) >= MASSING_GROUND_OBSTACLE_M,
    ),
  };
}

export function withAnalysisExtent<T extends Pick<CityModel, "sideM" | "widthM" | "heightM" | "frameShape" | "analysisSize">>(
  model: T,
): T {
  const size = model.analysisSize;
  if (!size) return model;
  const widthM = Math.max(model.widthM ?? model.sideM, size.widthM);
  const heightM = Math.max(model.heightM ?? model.sideM, size.heightM);
  const frameShape = model.frameShape === "circle" ? "square" : model.frameShape;
  return { ...model, widthM, heightM, sideM: Math.max(model.sideM, widthM, heightM), frameShape };
}

export function massingSceneBounds(
  extent: MassingExtent | null | undefined,
): Aabb | null {
  if (!extent) return null;
  return {
    min: [-extent.halfE, extent.minZ, -extent.halfN],
    max: [extent.halfE, extent.maxZ, extent.halfN],
  };
}
