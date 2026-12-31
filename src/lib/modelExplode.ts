import { SUN_DOME_SAFE_PAD_PX, type ScreenRect } from "./heliodonSunDome";
import { fitOrthoZoom, type Aabb, type Vec3 } from "./isoCamera";

export const EXPLODE_LAYERS = ["ground", "water", "parks", "transport", "buildings", "trees"] as const;

export type ExplodeLayerId = (typeof EXPLODE_LAYERS)[number];

export const EXPLODE_LAYER_LABELS: Record<ExplodeLayerId, string> = {
  ground: "Ground",
  water: "Water",
  parks: "Parks",
  transport: "Roads & transport",
  buildings: "Buildings",
  trees: "Trees",
};

export type ExplodeLayerBoxes = Record<ExplodeLayerId, Aabb | null>;

export type ExplodeLayerOffsets = Record<ExplodeLayerId, number>;

export const EXPLODE_DURATION_MS = 900;
export const EXPLODE_GAP_STEP_M = 5;
export const EXPLODE_GAP_MIN_M = 10;
export const EXPLODE_GAP_DEFAULT_RATIO = 0.3;
export const EXPLODE_GAP_MAX_RATIO = 0.8;
export const EXPLODE_LABEL_ROOM_PX = 136;
export const EXPLODE_LABEL_GAP_PX = 12;
export const EXPLODE_LABEL_HUD_PAD_PX = SUN_DOME_SAFE_PAD_PX;
const EXPLODE_LABEL_MIN_BAND_SHARE = 0.25;
export const EXPLODE_LABEL_FADE_START = 0.7;

const TRANSPORT_NAMES = new Set(["Roads", "RailLines", "TramLines"]);
const BUILDING_NAMES = new Set(["Buildings", "Buildings-manual", "Buildings-site", "BuildingEdges", "RoofLines", "HeightEditOverlay"]);

export function explodeLayerOfObjectName(name: string): ExplodeLayerId {
  if (name === "Trees") return "trees";
  if (name === "Water") return "water";
  if (name === "Green") return "parks";
  if (TRANSPORT_NAMES.has(name)) return "transport";
  if (BUILDING_NAMES.has(name) || name.startsWith("Buildings::") || name.startsWith("source:")) return "buildings";
  return "ground";
}

export function explodeLayerOfSelectionKind(kind: string | null | undefined): ExplodeLayerId {
  if (kind === "building" || kind === "imported") return "buildings";
  if (kind === "tree") return "trees";
  return "ground";
}

export function noExplodeOffsets(): ExplodeLayerOffsets {
  return { ground: 0, water: 0, parks: 0, transport: 0, buildings: 0, trees: 0 };
}

export function noExplodeBoxes(): ExplodeLayerBoxes {
  return { ground: null, water: null, parks: null, transport: null, buildings: null, trees: null };
}

export type ExplodeOutlineSpec = { layer: ExplodeLayerId; baseY: number };

export function explodeOutlineSpecs(boxes: ExplodeLayerBoxes, offsets: ExplodeLayerOffsets): ExplodeOutlineSpec[] {
  const specs: ExplodeOutlineSpec[] = [];
  for (const layer of EXPLODE_LAYERS) {
    const box = boxes[layer];
    if (box) specs.push({ layer, baseY: box.min[1] + offsets[layer] });
  }
  return specs;
}

export const EXPLODE_CORNER_MIN_TURN_DEG = 30;
export const EXPLODE_CORNER_DASH_PX = 6;
export const EXPLODE_CORNER_GAP_PX = 4;

export function explodeCornerPoints(
  ring: readonly (readonly [number, number])[],
  minTurnDeg = EXPLODE_CORNER_MIN_TURN_DEG,
): [number, number][] {
  const closed = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1];
  const points = closed ? ring.slice(0, -1) : ring;
  if (points.length < 3) return [];
  const corners: [number, number][] = [];
  for (let index = 0; index < points.length; index++) {
    const prev = points[(index + points.length - 1) % points.length];
    const here = points[index];
    const next = points[(index + 1) % points.length];
    const inX = here[0] - prev[0];
    const inY = here[1] - prev[1];
    const outX = next[0] - here[0];
    const outY = next[1] - here[1];
    if (Math.hypot(inX, inY) === 0 || Math.hypot(outX, outY) === 0) continue;
    const turn = Math.abs(Math.atan2(inX * outY - inY * outX, inX * outX + inY * outY)) * (180 / Math.PI);
    if (turn > minTurnDeg) corners.push([here[0], here[1]]);
  }
  return corners;
}

export type ExplodeCornerSpan = { baseY: number; heightM: number };

export function explodeCornerSpan(specs: readonly ExplodeOutlineSpec[]): ExplodeCornerSpan | null {
  if (specs.length < 2) return null;
  const baseY = specs[0].baseY;
  return { baseY, heightM: Math.max(0, specs[specs.length - 1].baseY - baseY) };
}

export function easeInOutCubic(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const EXPLODE_MAX_FRAME_MS = EXPLODE_DURATION_MS / 8;

export function explodeClockStep(clock: number, target: 0 | 1, frameMs: number, reducedMotion: boolean): number {
  if (reducedMotion) return target;
  const travelled = Math.min(EXPLODE_MAX_FRAME_MS, Math.max(0, frameMs)) / EXPLODE_DURATION_MS;
  return target === 1 ? Math.min(1, clock + travelled) : Math.max(0, clock - travelled);
}

export function layerOffsets(thicknesses: readonly number[], gapM: number, progress: number): number[] {
  const p = Math.min(1, Math.max(0, progress));
  const offsets: number[] = [];
  for (let index = 0; index < thicknesses.length; index++) {
    offsets.push(index === 0 ? 0 : offsets[index - 1] + (Math.max(0, thicknesses[index - 1]) + Math.max(0, gapM)) * p);
  }
  return offsets;
}

export function explodeOffsets(boxes: ExplodeLayerBoxes, gapM: number, progress: number): ExplodeLayerOffsets {
  const present = EXPLODE_LAYERS.filter((layer) => boxes[layer] != null);
  const overlaps = present.map((layer, index) => {
    const next = present[index + 1];
    return next ? Math.max(0, boxes[layer]!.max[1] - boxes[next]!.min[1]) : 0;
  });
  const stacked = layerOffsets(overlaps, gapM, progress);
  const offsets = noExplodeOffsets();
  let carried = 0;
  for (const layer of EXPLODE_LAYERS) {
    const index = present.indexOf(layer);
    if (index >= 0) carried = stacked[index];
    offsets[layer] = carried;
  }
  return offsets;
}

export function liftedBox(box: Aabb, offsetY: number): Aabb {
  return {
    min: [box.min[0], box.min[1] + offsetY, box.min[2]],
    max: [box.max[0], box.max[1] + offsetY, box.max[2]],
  };
}

export function explodedBounds(base: Aabb | null, boxes: ExplodeLayerBoxes, offsets: ExplodeLayerOffsets): Aabb | null {
  let bounds: Aabb | null = base ? { min: [...base.min], max: [...base.max] } : null;
  for (const layer of EXPLODE_LAYERS) {
    const box = boxes[layer];
    if (!box) continue;
    const lifted = liftedBox(box, offsets[layer]);
    if (!bounds) {
      bounds = lifted;
      continue;
    }
    for (let axis = 0; axis < 3; axis++) {
      bounds.min[axis] = Math.min(bounds.min[axis], lifted.min[axis]);
      bounds.max[axis] = Math.max(bounds.max[axis], lifted.max[axis]);
    }
  }
  return bounds;
}

export type ExplodeFit = { zoom: number; shiftXPx: number; shiftYPx: number };

export function explodeFreeArea(view: ScreenRect, safe: ScreenRect, progress: number): ScreenRect {
  const p = Math.min(1, Math.max(0, progress));
  const labelled = Math.min(safe.left + EXPLODE_LABEL_ROOM_PX, (safe.left + safe.right) / 2);
  return {
    left: view.left + (labelled - view.left) * p,
    top: view.top + (safe.top - view.top) * p,
    right: view.right + (safe.right - view.right) * p,
    bottom: view.bottom + (safe.bottom - view.bottom) * p,
  };
}

export function explodeFit(
  bounds: Aabb,
  offsetFromCentre: Vec3,
  view: ScreenRect,
  safe: ScreenRect,
  progress: number,
): ExplodeFit {
  const area = explodeFreeArea(view, safe, progress);
  return {
    zoom: fitOrthoZoom(bounds, offsetFromCentre, area.right - area.left, area.bottom - area.top),
    shiftXPx: (area.left + area.right - view.left - view.right) / 2,
    shiftYPx: (area.top + area.bottom - view.top - view.bottom) / 2,
  };
}

export const EXPLODE_LABEL_SPACING_PX = 4;

export type ScreenPoint = { x: number; y: number };

export function boundaryLabelAnchor(
  ring: readonly (readonly [number, number])[],
  baseY: number,
  screenRight: Vec3,
): Vec3 | null {
  let best: Vec3 | null = null;
  let bestDot = Infinity;
  for (const [east, north] of ring) {
    const along = screenRight[0] * east - screenRight[2] * north;
    if (along < bestDot) {
      bestDot = along;
      best = [east, baseY, -north];
    }
  }
  return best;
}

export function separateExplodeLabels(ys: readonly number[], spacing: number, minY = -Infinity, maxY = Infinity): number[] {
  const count = ys.length;
  if (count === 0) return [];
  const step = count > 1 ? Math.min(spacing, Math.max(0, (maxY - minY) / (count - 1))) : spacing;
  const order = ys.map((_, index) => index).sort((a, b) => ys[a] - ys[b] || b - a);
  const placed = new Array<number>(count);
  let floor = Infinity;
  for (let i = count - 1; i >= 0; i--) {
    floor = Math.min(ys[order[i]], i === count - 1 ? maxY : floor - step);
    placed[i] = floor;
  }
  let ceiling = -Infinity;
  for (let i = 0; i < count; i++) {
    ceiling = Math.max(placed[i], i === 0 ? minY : ceiling + step);
    placed[i] = ceiling;
  }
  const out = new Array<number>(count);
  order.forEach((original, i) => {
    out[original] = placed[i];
  });
  return out;
}

export function explodeLabelSafeRect(
  view: ScreenRect,
  huds: readonly ScreenRect[],
  labelWidth: number,
  anchors: readonly ScreenPoint[],
  pad = EXPLODE_LABEL_HUD_PAD_PX,
): ScreenRect {
  if (!anchors.length) return view;
  const anchorX = Math.min(...anchors.map((anchor) => anchor.x)) - EXPLODE_LABEL_GAP_PX;
  const rightX = Math.max(view.left + labelWidth, Math.min(view.right, anchorX));
  const leftX = rightX - labelWidth;
  const inColumn = huds.filter(
    (hud) =>
      hud.right > leftX && hud.left < rightX && hud.right > view.left && hud.left < view.right && hud.bottom > view.top && hud.top < view.bottom,
  );
  const safe = { ...view };
  const middle = (view.top + view.bottom) / 2;
  for (const hud of inColumn) {
    if ((hud.top + hud.bottom) / 2 < middle) safe.top = Math.max(safe.top, hud.bottom + pad);
    else safe.bottom = Math.min(safe.bottom, hud.top - pad);
  }
  return safe.bottom - safe.top < (view.bottom - view.top) * EXPLODE_LABEL_MIN_BAND_SHARE ? view : safe;
}

export type ExplodeLabelLayout = { rightX: number; ys: number[] };

export function layoutExplodeLabels(
  anchors: readonly ScreenPoint[],
  labelWidth: number,
  labelHeight: number,
  safe: ScreenRect,
): ExplodeLabelLayout {
  const leftmost = anchors.length ? Math.min(...anchors.map((anchor) => anchor.x)) : safe.right;
  const rightX = Math.max(safe.left + labelWidth, Math.min(safe.right, leftmost - EXPLODE_LABEL_GAP_PX));
  const ys = separateExplodeLabels(
    anchors.map((anchor) => anchor.y),
    labelHeight + EXPLODE_LABEL_SPACING_PX,
    safe.top + labelHeight / 2,
    safe.bottom - labelHeight / 2,
  );
  return { rightX, ys };
}

export function explodeLabelOpacity(progress: number, exploding: boolean): number {
  if (!exploding) return 0;
  return Math.min(1, Math.max(0, (progress - EXPLODE_LABEL_FADE_START) / (1 - EXPLODE_LABEL_FADE_START)));
}

export type ExplodeGapRange = { minM: number; maxM: number; stepM: number; defaultM: number };

function toGapStep(value: number): number {
  return Math.round(value / EXPLODE_GAP_STEP_M) * EXPLODE_GAP_STEP_M;
}

export function explodeGapRange(cutSideM: number): ExplodeGapRange {
  const side = Math.max(0, cutSideM);
  const maxM = Math.max(EXPLODE_GAP_MIN_M + EXPLODE_GAP_STEP_M, toGapStep(side * EXPLODE_GAP_MAX_RATIO));
  const defaultM = Math.min(maxM, Math.max(EXPLODE_GAP_MIN_M, toGapStep(side * EXPLODE_GAP_DEFAULT_RATIO)));
  return { minM: EXPLODE_GAP_MIN_M, maxM, stepM: EXPLODE_GAP_STEP_M, defaultM };
}

export function resolveExplodeGapM(range: ExplodeGapRange, chosenM: number | null): number {
  if (chosenM == null || !Number.isFinite(chosenM)) return range.defaultM;
  return Math.min(range.maxM, Math.max(range.minM, toGapStep(chosenM)));
}

export function explodeGapShare(range: ExplodeGapRange, gapM: number): number {
  return Math.min(1, Math.max(0, (gapM - range.minM) / Math.max(range.maxM - range.minM, 1e-6)));
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
