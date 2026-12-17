import { getColour } from "./colours";
import { effectiveBuildingHeightM, inferHeightTier, STOREY_HEIGHT_M } from "./buildingHeightResolve";
import type { BuildingFeat } from "../types";

export const HEIGHT_BANDS = [
  { maxStoreys: 2, label: "1–2", keyLabel: "1", token: "--height-band-1" },
  { maxStoreys: 5, label: "3–5", keyLabel: "3", token: "--height-band-2" },
  { maxStoreys: 10, label: "6–10", keyLabel: "6", token: "--height-band-3" },
  { maxStoreys: 25, label: "11–25", keyLabel: "11", token: "--height-band-4" },
  { maxStoreys: 50, label: "26–50", keyLabel: "26", token: "--height-band-5" },
  { maxStoreys: Infinity, label: "51+", keyLabel: "51+", token: "--height-band-6" },
] as const;

export const HEIGHT_BAND_LAYER_PREFIX = "Buildings::Storeys ";

export const MAX_PLAUSIBLE_STOREY_M = 8;

export function buildingStoreys(building: BuildingFeat): number {
  const heightM = effectiveBuildingHeightM(building);
  const recorded = building.developmentFloors ?? building.numFloors;
  if (
    recorded != null &&
    recorded > 0 &&
    !building.heightManual &&
    inferHeightTier(building) !== "zone_default" &&
    heightM / recorded <= MAX_PLAUSIBLE_STOREY_M
  ) {
    return recorded;
  }
  return Math.max(1, Math.round(heightM / STOREY_HEIGHT_M));
}

export function heightBandIndexForStoreys(storeys: number): number {
  const index = HEIGHT_BANDS.findIndex((band) => storeys <= band.maxStoreys);
  return index < 0 ? HEIGHT_BANDS.length - 1 : index;
}

export function heightBandIndex(building: BuildingFeat): number {
  return heightBandIndexForStoreys(buildingStoreys(building));
}

export function heightBandLayerName(index: number): string {
  return `${HEIGHT_BAND_LAYER_PREFIX}${HEIGHT_BANDS[index].label}`;
}

export function heightBandFromLayerName(name: string): number | undefined {
  if (!name.startsWith(HEIGHT_BAND_LAYER_PREFIX)) return undefined;
  const label = name.slice(HEIGHT_BAND_LAYER_PREFIX.length);
  const index = HEIGHT_BANDS.findIndex((band) => band.label === label);
  return index < 0 ? undefined : index;
}

export function heightBandColour(index: number): string {
  return getColour(HEIGHT_BANDS[index].token);
}
