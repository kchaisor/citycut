import { clipDifference, type Polygon } from "./safePolygonClip";
import { openRing } from "./geo";
import { pointInRing } from "./useCascade";
import {
  buildableArea,
  closeRing,
  multiAreaM2,
  planStats,
  polygonToParts,
  sanitizeSettings,
  type EditedBlock,
  type MasterPlanParcel,
  type ParcelPlan,
} from "./masterPlan";
import type { Pt } from "../types";

export const BLOCK_EDIT = { minSideM: 4, maxStoreys: 80, history: 50, setbackSlackM: 0.05 };

export type BlockSide = "len+" | "len-" | "wid+" | "wid-";

export type BlockFrame = { u: Pt; v: Pt; t0: number; t1: number; w0: number; w1: number; centre: Pt };

export function blockFrame(ring: Pt[]): BlockFrame {
  const open = openRing(ring);
  let best = 0;
  let u: Pt = [1, 0];
  for (let i = 0; i < open.length; i++) {
    const a = open[i]!;
    const b = open[(i + 1) % open.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len > best) {
      best = len;
      u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    }
  }
  const v: Pt = [-u[1], u[0]];
  const ts = open.map((p) => p[0] * u[0] + p[1] * u[1]);
  const ws = open.map((p) => p[0] * v[0] + p[1] * v[1]);
  const [t0, t1, w0, w1] = [Math.min(...ts), Math.max(...ts), Math.min(...ws), Math.max(...ws)];
  const tm = (t0 + t1) / 2;
  const wm = (w0 + w1) / 2;
  return { u, v, t0, t1, w0, w1, centre: [u[0] * tm + v[0] * wm, u[1] * tm + v[1] * wm] };
}

export function blocksFromPlan(plan: ParcelPlan): EditedBlock[] {
  return plan.buildings.map((b) => ({ ring: closeRing(b.ring), storeys: b.storeys, role: b.role }));
}

function inside(ring: Pt[], parcel: Pt[]): boolean {
  const open = openRing(parcel);
  return openRing(ring).every((p) => pointInRing(p, open));
}

function clampTo(parcel: Pt[], make: (f: number) => Pt[]): Pt[] | null {
  if (inside(make(1), parcel)) return make(1);
  let lo = 0;
  let hi = 1;
  for (let k = 0; k < 20; k++) {
    const mid = (lo + hi) / 2;
    if (inside(make(mid), parcel)) lo = mid;
    else hi = mid;
  }
  return lo > 1e-3 ? make(lo) : null;
}

function replace(blocks: EditedBlock[], i: number, next: EditedBlock): EditedBlock[] {
  return blocks.map((b, k) => (k === i ? next : b));
}

export function moveBlock(blocks: EditedBlock[], i: number, dx: number, dy: number, parcel: Pt[]): EditedBlock[] {
  const b = blocks[i];
  if (!b) return blocks;
  const ring = clampTo(parcel, (f) => openRing(b.ring).map(([x, y]) => [x + dx * f, y + dy * f] as Pt));
  return ring ? replace(blocks, i, { ...b, ring: closeRing(ring) }) : blocks;
}

export function resizeBlock(blocks: EditedBlock[], i: number, side: BlockSide, delta: number, parcel: Pt[]): EditedBlock[] {
  const b = blocks[i];
  if (!b) return blocks;
  const f = blockFrame(b.ring);
  const alongLen = side === "len+" || side === "len-";
  const plus = side === "len+" || side === "wid+";
  const axis = alongLen ? f.u : f.v;
  const [lo, hi] = alongLen ? [f.t0, f.t1] : [f.w0, f.w1];
  const span = hi - lo;
  const d = Math.max(delta, BLOCK_EDIT.minSideM - span);
  const mid = (lo + hi) / 2;
  const make = (k: number): Pt[] =>
    openRing(b.ring).map((p) => {
      const t = p[0] * axis[0] + p[1] * axis[1];
      const moves = plus ? t > mid : t < mid;
      if (!moves) return p;
      const s = (plus ? d : -d) * k;
      return [p[0] + axis[0] * s, p[1] + axis[1] * s] as Pt;
    });
  const ring = d < 0 ? make(1) : clampTo(parcel, make);
  return ring ? replace(blocks, i, { ...b, ring: closeRing(ring) }) : blocks;
}

export function setBlockSize(blocks: EditedBlock[], i: number, lengthM: number, depthM: number, parcel: Pt[]): EditedBlock[] {
  const b = blocks[i];
  if (!b || !Number.isFinite(lengthM) || !Number.isFinite(depthM)) return blocks;
  const f = blockFrame(b.ring);
  const dl = (Math.max(BLOCK_EDIT.minSideM, lengthM) - (f.t1 - f.t0)) / 2;
  const dw = (Math.max(BLOCK_EDIT.minSideM, depthM) - (f.w1 - f.w0)) / 2;
  let next = blocks;
  for (const [side, d] of [["len+", dl], ["len-", dl], ["wid+", dw], ["wid-", dw]] as const) if (Math.abs(d) > 1e-6) next = resizeBlock(next, i, side, d, parcel);
  return next;
}

export function setBlockStoreys(blocks: EditedBlock[], i: number, storeys: number): EditedBlock[] {
  const b = blocks[i];
  if (!b || !Number.isFinite(storeys)) return blocks;
  return replace(blocks, i, { ...b, storeys: Math.min(BLOCK_EDIT.maxStoreys, Math.max(1, Math.round(storeys))) });
}

export function deleteBlock(blocks: EditedBlock[], i: number): EditedBlock[] {
  return blocks.filter((_, k) => k !== i);
}

export function inSetback(parcel: MasterPlanParcel, block: EditedBlock): boolean {
  const area = buildableArea({ ...parcel, blocks: null }).area;
  if (area.length === 0) return true;
  const outside = clipDifference([block.ring] as Polygon, area);
  return multiAreaM2(outside) > BLOCK_EDIT.setbackSlackM;
}

export function editedPlan(parcel: MasterPlanParcel, blocks: EditedBlock[]): ParcelPlan {
  const s = sanitizeSettings(parcel.settings);
  const base = buildableArea({ ...parcel, blocks: null });
  const buildings = blocks.map((b) => ({ ring: closeRing(b.ring), holes: [], storeys: b.storeys, heightM: b.storeys * s.storeyHeightM, role: b.role }));
  const outer = [closeRing(parcel.ring)] as Polygon;
  const green = buildings.length > 0 ? clipDifference(outer, ...buildings.map((b) => [b.ring] as Polygon)).map(polygonToParts) : [];
  const n = blocks.length;
  return {
    parcelId: parcel.id,
    buildings,
    green,
    stats: planStats(buildings, base.parcelAreaM2, s.podiumStoreys),
    warning: null,
    note: `Edited by hand: ${n} block${n === 1 ? "" : "s"}. Reset edits to go back to the generated layout.`,
    layout: parcel.settings.layout ?? null,
  };
}
