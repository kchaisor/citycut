import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { computeBoundsTree, acceleratedRaycast, disposeBoundsTree } from "three-mesh-bvh";
import { buildingExtrusionParts } from "./buildingParts";
import { extrudePart } from "./buildCity";
import { castsSunHoursShadow } from "./sunHoursBuildings";
import { footprintBase } from "./terrain";
import type { CityModel } from "../types";

const BUILDING_SURFACE_LIFT_M = 0.05;

THREE.Mesh.prototype.raycast = acceleratedRaycast;

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;

export function buildFacadeOcclusionMesh(model: CityModel): THREE.Mesh | null {
  const geometries: THREE.BufferGeometry[] = [];
  for (const building of model.buildings) {
    if (building.meshDrawnBy != null || !castsSunHoursShadow(building)) continue;
    const footBase = (model.terrain ? footprintBase(model.terrain, building.ring, model.sideM) : 0) + BUILDING_SURFACE_LIFT_M;
    for (const part of buildingExtrusionParts(building, footBase)) {
      const geometry = extrudePart(part.ring, part.holes, part.height, part.base);
      if (geometry) geometries.push(geometry);
    }
  }
  if (geometries.length === 0) return null;
  const merged = mergeGeometries(geometries, false);
  if (!merged) return null;
  merged.computeBoundsTree();
  const material = new THREE.MeshBasicMaterial();
  material.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(merged, material);
  mesh.name = "FacadeOcclusion";
  return mesh;
}
