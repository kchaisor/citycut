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

export function withoutMapContext(model: CityModel, contextOnly: boolean, ground: TerrainField | null = null): CityModel {
  if (!contextOnly) return model;
  return {
    ...model,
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
  const half = sideM / 2;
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

export function modelSiteTest(model: CityModel): ((east: number, north: number) => boolean) | null {
  const field = model.groundless ? model.terrain : null;
  if (!field?.siteMask) return null;
  return (east, north) => onModelSite(field, east, north, model.sideM);
}

export function windWalls(model: CityModel): CityModel {
  if (!model.groundless) return withoutGroundLayers(model);
  return {
    ...model,
    buildings: model.buildings.filter(
      (building) =>
        !building.importedMassing || building.importedMassingShadowCaster,
    ),
  };
}

export function standsAboveGround(building: BuildingFeat): boolean {
  return (building.importedRise ?? building.height) >= MASSING_GROUND_OBSTACLE_M;
}

export function withAnalysisExtent(model: CityModel, extent: { sideM: number; field: TerrainField } | null): CityModel {
  if (!model.groundless || !extent) return model;
  return { ...model, sideM: extent.sideM, widthM: extent.sideM, heightM: extent.sideM, terrain: extent.field };
}

export function massingSceneBounds(extent: MassingExtent | null | undefined): Aabb | null {
  if (!extent) return null;
  return {
    min: [-extent.halfE, extent.minZ, -extent.halfN],
    max: [extent.halfE, extent.maxZ, extent.halfN],
  };
}
