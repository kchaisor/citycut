import type { CityModel } from "../types";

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

export function withoutMapContext(model: CityModel, contextOnly: boolean): CityModel {
  if (!contextOnly) return model;
  return {
    ...model,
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
