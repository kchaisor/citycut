import type { BuildingFeat, CityModel, Pt, Ring } from "../types";
import { footprintBase, sampleTerrain } from "./terrain";
import { ringCentroid } from "./walkability";

export const VIEW_EYE_M = 1.6;
export const VIEW_TOP = 5;
export const VIEW_OVER_MIN_M = 0.1;

export type ProtectLevel = "whole" | "half" | "skyline";

export const PROTECT_LEVELS: readonly [ProtectLevel, string][] = [
  ["whole", "Whole landmark"],
  ["half", "Top half"],
  ["skyline", "Skyline only"],
];

export type ViewPart = "front" | "behind";

export type ViewBreak = { buildingId: number; part: ViewPart; overM: number; at: Pt };

export type ProtectedView =
  | { status: "no-height" }
  | { status: "inside-landmark" }
  | {
      status: "ready";
      viewer: Pt;
      eyeZ: number;
      landmarkId: number;
      left: Pt;
      right: Pt;
      nearM: number;
      farM: number;
      protectZ: number;
      topZ: number;
      breaks: ViewBreak[];
    };

export type ViewSiteLimit = { status: "outside" } | { status: "ready"; maxM: number; nowM: number };

type Ground = (at: Pt) => number;
type Ready = Extract<ProtectedView, { status: "ready" }>;

function groundOf(model: Pick<CityModel, "terrain" | "sideM">): { at: Ground; base: (ring: Ring) => number } {
  const field = model.terrain;
  if (!field) return { at: () => 0, base: () => 0 };
  return {
    at: (p) => sampleTerrain(field, p[0], p[1], model.sideM),
    base: (ring) => footprintBase(field, ring, model.sideM),
  };
}

function wrap(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function samplePoints(ring: Ring): Pt[] {
  const points: Pt[] = [ringCentroid(ring)];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    points.push(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
  }
  return points;
}

type Cone = { viewer: Pt; axis: number; minA: number; maxA: number; nearM: number; farM: number };

function inCone(cone: Cone, p: Pt): { d: number } | null {
  const dx = p[0] - cone.viewer[0];
  const dy = p[1] - cone.viewer[1];
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) return null;
  const a = wrap(Math.atan2(dy, dx) - cone.axis);
  return a >= cone.minA && a <= cone.maxA ? { d } : null;
}

function limitZ(view: Ready, d: number): { part: ViewPart; z: number } | null {
  if (d < view.nearM) return { part: "front", z: view.eyeZ + ((view.protectZ - view.eyeZ) * d) / view.nearM };
  if (d > view.farM) return { part: "behind", z: view.eyeZ + ((view.topZ - view.eyeZ) * d) / view.nearM };
  return null;
}

function coneOf(view: Ready): Cone {
  const axis = Math.atan2(
    (view.left[1] + view.right[1]) / 2 - view.viewer[1],
    (view.left[0] + view.right[0]) / 2 - view.viewer[0],
  );
  const angle = (p: Pt) => wrap(Math.atan2(p[1] - view.viewer[1], p[0] - view.viewer[0]) - axis);
  const a = angle(view.left);
  const b = angle(view.right);
  return { viewer: view.viewer, axis, minA: Math.min(a, b), maxA: Math.max(a, b), nearM: view.nearM, farM: view.farM };
}

export function computeProtectedView(
  model: Pick<CityModel, "buildings" | "terrain" | "sideM">,
  viewer: Pt,
  landmark: BuildingFeat,
  level: ProtectLevel,
): ProtectedView {
  if (!(landmark.height > 0)) return { status: "no-height" };
  const ground = groundOf(model);
  const centre = ringCentroid(landmark.ring);
  const axis = Math.atan2(centre[1] - viewer[1], centre[0] - viewer[0]);
  let minA = Infinity;
  let maxA = -Infinity;
  let left: Pt = centre;
  let right: Pt = centre;
  let nearM = Infinity;
  let farM = 0;
  for (const p of landmark.ring) {
    const a = wrap(Math.atan2(p[1] - viewer[1], p[0] - viewer[0]) - axis);
    if (a < minA) {
      minA = a;
      right = p;
    }
    if (a > maxA) {
      maxA = a;
      left = p;
    }
    const d = Math.hypot(p[0] - viewer[0], p[1] - viewer[1]);
    nearM = Math.min(nearM, d);
    farM = Math.max(farM, d);
  }
  if (!(nearM > 1) || maxA - minA >= Math.PI) return { status: "inside-landmark" };
  const eyeZ = ground.at(viewer) + VIEW_EYE_M;
  const baseZ = ground.base(landmark.ring);
  const topZ = baseZ + landmark.height;
  const protectZ = level === "whole" ? baseZ : level === "half" ? baseZ + landmark.height / 2 : topZ;
  const view: Ready = {
    status: "ready",
    viewer,
    eyeZ,
    landmarkId: landmark.id,
    left,
    right,
    nearM,
    farM,
    protectZ,
    topZ,
    breaks: [],
  };
  const cone = coneOf(view);
  for (const building of model.buildings) {
    if (building.id === landmark.id) continue;
    const top = ground.base(building.ring) + building.height;
    let worst: ViewBreak | null = null;
    for (const p of samplePoints(building.ring)) {
      const hit = inCone(cone, p);
      if (!hit) continue;
      const limit = limitZ(view, hit.d);
      if (!limit) continue;
      const overM = top - limit.z;
      if (overM > VIEW_OVER_MIN_M && (!worst || overM > worst.overM)) {
        worst = { buildingId: building.id, part: limit.part, overM, at: p };
      }
    }
    if (worst) view.breaks.push(worst);
  }
  view.breaks.sort((x, y) => y.overM - x.overM);
  return view;
}

export function viewSiteLimit(
  model: Pick<CityModel, "terrain" | "sideM">,
  view: Ready,
  building: BuildingFeat,
): ViewSiteLimit {
  const cone = coneOf(view);
  const base = groundOf(model).base(building.ring);
  let maxM = Infinity;
  for (const p of samplePoints(building.ring)) {
    const hit = inCone(cone, p);
    if (!hit) continue;
    const limit = limitZ(view, hit.d);
    if (limit) maxM = Math.min(maxM, limit.z - base);
  }
  if (!Number.isFinite(maxM)) return { status: "outside" };
  return { status: "ready", maxM: Math.max(0, maxM), nowM: building.height };
}

export function viewConeRing(view: Ready, reachM: number): Ring {
  const cone = coneOf(view);
  const ray = (a: number): Pt => [
    view.viewer[0] + Math.cos(cone.axis + a) * reachM,
    view.viewer[1] + Math.sin(cone.axis + a) * reachM,
  ];
  return [view.viewer, ray(cone.minA), ray(cone.maxA)];
}
