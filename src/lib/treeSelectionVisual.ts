import * as THREE from "three";
import type { CityModel } from "../types";
import { HEIGHT_EDIT_EDGE_DASH_M, HEIGHT_EDIT_EDGE_GAP_M, SELECTED_BUILDING_FILL_OPACITY, SELECTION_OVERLAY_RENDER_ORDER, disposeObject } from "./buildCity";
import { BUILDING_EDGE_THRESHOLD_DEG } from "./buildingEdges";
import { getColour } from "./colours";
import { matteStandardMaterial } from "./matteMaterial";
import { selectionEdgeColour, selectionFillColour } from "./selectionStyle";
import { sampleTerrain } from "./terrain";
import { treeSolidGeometries } from "./treeMassing";

export const TREE_SELECTION_GROW = 1.04;

function grow(geometry: THREE.BufferGeometry, factor: number): void {
  geometry.computeBoundingBox();
  const centre = geometry.boundingBox!.getCenter(new THREE.Vector3());
  geometry.translate(-centre.x, -centre.y, -centre.z);
  geometry.scale(factor, factor, factor);
  geometry.translate(centre.x, centre.y, centre.z);
}

function ignoreRaycast(): void {
  return;
}

export function buildTreeSelectionOverlay(model: CityModel, treeId: number): THREE.Group | null {
  const tree = model.trees.find((item) => item.id === treeId);
  if (!tree) return null;
  const ground = model.terrain ? sampleTerrain(model.terrain, tree.at[0], tree.at[1], model.sideM) : 0;
  const { trunk, crown } = treeSolidGeometries(tree, ground);
  grow(crown, TREE_SELECTION_GROW);
  crown.computeVertexNormals();
  const group = new THREE.Group();
  group.name = "TreeSelectionOverlay";
  group.userData.treeId = treeId;
  const edgeMaterial = new THREE.LineDashedMaterial({
    color: selectionEdgeColour(),
    dashSize: HEIGHT_EDIT_EDGE_DASH_M,
    gapSize: HEIGHT_EDIT_EDGE_GAP_M,
    transparent: true,
    opacity: 1,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  for (const [geometry, base] of [
    [crown, getColour("--tree-crown")],
    [trunk, getColour("--tree-trunk")],
  ] as const) {
    const fill = matteStandardMaterial({
      color: selectionFillColour(base),
      transparent: true,
      opacity: SELECTED_BUILDING_FILL_OPACITY,
      depthWrite: false,
      flatShading: true,
    });
    fill.toneMapped = false;
    const mesh = new THREE.Mesh(geometry, fill);
    mesh.renderOrder = SELECTION_OVERLAY_RENDER_ORDER;
    mesh.raycast = ignoreRaycast;
    group.add(mesh);
  }
  const lines = new THREE.LineSegments(new THREE.EdgesGeometry(crown, BUILDING_EDGE_THRESHOLD_DEG), edgeMaterial);
  lines.computeLineDistances();
  lines.renderOrder = SELECTION_OVERLAY_RENDER_ORDER + 1;
  lines.raycast = ignoreRaycast;
  group.add(lines);
  return group;
}

export function mountSelectedTreeVisual(cityRoot: THREE.Object3D, model: CityModel, treeId: number): (() => void) | null {
  const overlay = buildTreeSelectionOverlay(model, treeId);
  if (!overlay) return null;
  cityRoot.add(overlay);
  return () => {
    cityRoot.remove(overlay);
    disposeObject(overlay);
  };
}
