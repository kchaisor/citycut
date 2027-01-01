import type { BuildingFeat, Ring } from "../types";

export type BuildingExtrusionSolid = { ring: Ring; holes: Ring[]; height: number; base: number };

export function buildingExtrusionParts(building: BuildingFeat, footBase = 0): BuildingExtrusionSolid[] {
  if (building.extrusionParts && building.extrusionParts.length > 0) {
    return building.extrusionParts.map((part) => ({
      ring: part.ring,
      holes: part.holes ?? [],
      height: part.height,
      base: footBase + (part.base ?? 0),
    }));
  }
  return [{ ring: building.ring, holes: building.holes, height: building.height, base: footBase }];
}
