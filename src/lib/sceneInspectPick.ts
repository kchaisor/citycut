import * as THREE from "three";
import type { TreeFeat } from "../types";
import { buildingIdFromIntersection } from "./buildingPick";
import { cardPassesAnyPick, isCardPassThrough } from "./shiftPickPass";
import { sampleTerrain } from "./terrain";

export const INSPECT_CLICK_MAX_PX = 14;
export const INSPECT_ADDITIVE_CLICK_MAX_PX = 14;
export const INSPECT_NEAR_MISS_PX = 8;

export function picksThroughCard(selection: SceneSelection | null): boolean {
  return selection?.kind === "building" || selection?.kind === "tree";
}

export function isInspectClick(movementPx: number, additive: boolean): boolean {
  return movementPx <= (additive ? INSPECT_ADDITIVE_CLICK_MAX_PX : INSPECT_CLICK_MAX_PX);
}

const NEAR_MISS_DIRECTIONS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [Math.SQRT1_2, Math.SQRT1_2],
  [-Math.SQRT1_2, Math.SQRT1_2],
  [Math.SQRT1_2, -Math.SQRT1_2],
  [-Math.SQRT1_2, -Math.SQRT1_2],
];

export function inspectNearMissOffsets(radiusPx = INSPECT_NEAR_MISS_PX): [number, number][] {
  return [radiusPx / 2, radiusPx].flatMap((radius) =>
    NEAR_MISS_DIRECTIONS.map(([x, y]): [number, number] => [x * radius, y * radius]),
  );
}

export type SceneInspectWorld = {
  east: number;
  north: number;
  up: number;
};

export type SceneSelection =
  | {
      kind: "building";
      buildingId: number;
      clientX: number;
      clientY: number;
      world: SceneInspectWorld;
      additive?: boolean;
    }
  | {
      kind: "tree";
      treeId: number;
      clientX: number;
      clientY: number;
      world: SceneInspectWorld;
    }
  | {
      kind: "imported";
      fileId: string;
      buildingId: string;
      clientX: number;
      clientY: number;
      world: SceneInspectWorld;
    }
  | {
      kind: "terrain";
      clientX: number;
      clientY: number;
      world: SceneInspectWorld;
      elevation: number;
    };

export function sceneSelectionBuildingId(selection: SceneSelection | null): number | null {
  if (!selection || selection.kind !== "building") return null;
  return selection.buildingId;
}

export function nearestTreeIdAt(east: number, north: number, trees: TreeFeat[], searchRadiusM: number): number | null {
  let best: { id: number; dist: number } | null = null;
  for (const tree of trees) {
    const dist = Math.hypot(tree.at[0] - east, tree.at[1] - north);
    const radius = Math.max(tree.crown_diameter_m / 2, 2);
    const limit = Math.max(searchRadiusM, radius * 1.25);
    if (dist > limit) continue;
    if (!best || dist < best.dist) best = { id: tree.id, dist };
  }
  return best?.id ?? null;
}

export type SceneInspectPickHandlers = {
  onPick: (selection: SceneSelection) => void;
  onClear?: () => void;
  onPressStart?: () => void;
};

export type SceneInspectPickContext = {
  trees: TreeFeat[];
  terrain?: import("../types").TerrainField | null;
  sideM: number;
  buildingsPickable?: boolean;
  treesPickable?: boolean;
  extraRoots?: THREE.Object3D[];
};

export function importedBuildingFromObject(
  object: THREE.Object3D | null,
): { fileId: string; buildingId: string } | null {
  let node = object;
  while (node) {
    const fileId = node.userData.importedMassingId;
    const buildingId = node.userData.importedBuildingId;
    if (typeof fileId === "string" && typeof buildingId === "string") return { fileId, buildingId };
    node = node.parent;
  }
  return null;
}

function isHeightEditOverlayObject(object: THREE.Object3D): boolean {
  let node: THREE.Object3D | null = object;
  while (node) {
    if (node.name === "HeightEditOverlay") return true;
    node = node.parent;
  }
  return false;
}

export function pickSceneSelectionFromHits(
  hits: THREE.Intersection[],
  context: SceneInspectPickContext,
  clientX: number,
  clientY: number,
  additive: boolean,
): SceneSelection | null {
  const { trees, terrain, sideM } = context;
  const buildingsPickable = context.buildingsPickable !== false;
  const treesPickable = context.treesPickable !== false;
  for (const hit of hits) {
    const imported = (hit.object as THREE.Mesh).isMesh ? importedBuildingFromObject(hit.object) : null;
    if (imported) {
      return {
        kind: "imported",
        ...imported,
        clientX,
        clientY,
        world: { east: hit.point.x, north: -hit.point.z, up: hit.point.y },
      };
    }
    if (isHeightEditOverlayObject(hit.object)) {
      const overlayId = buildingIdFromIntersection(hit);
      if (overlayId != null && buildingsPickable) {
        return {
          kind: "building",
          buildingId: overlayId,
          clientX,
          clientY,
          world: { east: hit.point.x, north: -hit.point.z, up: hit.point.y },
          additive,
        };
      }
      continue;
    }
    const buildingId = buildingIdFromIntersection(hit);
    if (buildingId != null && buildingsPickable) {
      return {
        kind: "building",
        buildingId,
        clientX,
        clientY,
        world: { east: hit.point.x, north: -hit.point.z, up: hit.point.y },
        additive,
      };
    }
    let object: THREE.Object3D | null = hit.object;
    let onTrees = false;
    while (object) {
      if (object.name === "Trees") {
        onTrees = true;
        break;
      }
      if (object.userData.noScenePick) break;
      object = object.parent;
    }
    if (onTrees && treesPickable && trees.length > 0) {
      const east = hit.point.x;
      const north = -hit.point.z;
      const treeId = nearestTreeIdAt(east, north, trees, 8);
      if (treeId != null) {
        const tree = trees.find((item) => item.id === treeId)!;
        return {
          kind: "tree",
          treeId,
          clientX,
          clientY,
          world: { east: tree.at[0], north: tree.at[1], up: hit.point.y },
        };
      }
    }
    const meshName = hit.object.name || hit.object.parent?.name || "";
    if (meshName === "Terrain" || meshName === "Ground") {
      const east = hit.point.x;
      const north = -hit.point.z;
      const elevation = terrain != null ? sampleTerrain(terrain, east, north, sideM) : hit.point.y;
      return {
        kind: "terrain",
        clientX,
        clientY,
        world: { east, north, up: hit.point.y },
        elevation,
      };
    }
  }
  return null;
}

export function attachSceneInspectPick(
  canvas: HTMLCanvasElement,
  camera: THREE.Camera,
  root: THREE.Object3D,
  context: SceneInspectPickContext,
  handlers: SceneInspectPickHandlers,
): () => void {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downX = 0;
  let downY = 0;
  let downAdditive = false;
  let downThroughCard = false;
  let downCardPicksAny = false;
  let downRays: THREE.Ray[] = [];

  function rayAt(clientX: number, clientY: number): THREE.Ray {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    return raycaster.ray.clone();
  }

  function selectionAlong(ray: THREE.Ray, additive: boolean): SceneSelection | null {
    raycaster.ray.copy(ray);
    const hits = raycaster.intersectObjects([root, ...(context.extraRoots ?? [])], true);
    return pickSceneSelectionFromHits(hits, context, downX, downY, additive);
  }

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    downX = event.clientX;
    downY = event.clientY;
    downAdditive = event.shiftKey;
    downThroughCard = isCardPassThrough(event);
    downCardPicksAny = cardPassesAnyPick(event);
    handlers.onPressStart?.();
    camera.updateMatrixWorld();
    downRays = [[0, 0] as [number, number], ...inspectNearMissOffsets()].map(([x, y]) => rayAt(downX + x, downY + y));
    if (downAdditive) event.stopImmediatePropagation();
  }

  function onPointerUp(event: PointerEvent) {
    if (event.button !== 0) return;
    const rays = downRays;
    downRays = [];
    if (rays.length === 0) return;
    const moved = Math.hypot(event.clientX - downX, event.clientY - downY);
    if (!isInspectClick(moved, downAdditive && event.shiftKey)) return;
    const exact = selectionAlong(rays[0], event.shiftKey);
    let selection = exact;
    if (context.buildingsPickable !== false && (!exact || exact.kind === "terrain")) {
      for (const ray of rays.slice(1)) {
        const near = selectionAlong(ray, event.shiftKey);
        if (near?.kind === "building") {
          selection = near;
          break;
        }
      }
    }
    if (downThroughCard && !downCardPicksAny && !picksThroughCard(selection)) return;
    if (selection) {
      handlers.onPick(selection);
      return;
    }
    handlers.onClear?.();
  }

  canvas.addEventListener("pointerdown", onPointerDown, true);
  canvas.addEventListener("pointerup", onPointerUp, true);
  return () => {
    canvas.removeEventListener("pointerdown", onPointerDown, true);
    canvas.removeEventListener("pointerup", onPointerUp, true);
  };
}
