import { clipDifference, clipIntersection, type Polygon } from "./safePolygonClip";
import { openRing } from "./geo";
import { centroidOf, multiAreaM2, polygonToParts, type HeightMix, type ProposedBuilding, type ProposedGreen } from "./masterPlan";
import type { Pt } from "../types";

export const MASSING = {
  splitOverM: 45,
  pieceM: { min: 25, max: 45 },
  breakM: { min: 6, max: 9 },
  minPieceAreaM2: 60,
  northShare: 0.6,
  varyShare: 0.25,
  gfaTolerance: 0.05,
  refineTop: 3,
  cornerLift: 1,
};

function longAxis(ring: Pt[]): Pt {
  let best = 0;
  let u: Pt = [1, 0];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len > best) {
      best = len;
      u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    }
  }
  return u;
}

export function breakWidth(separationM: number | null | undefined): number {
  return Math.min(MASSING.breakM.max, Math.max(MASSING.breakM.min, separationM ?? MASSING.breakM.min));
}

export function splitBuildings(
  buildings: ProposedBuilding[],
  breakM: number,
  moduleM: number | null = null,
): { buildings: ProposedBuilding[]; gaps: ProposedGreen[] } {
  const out: ProposedBuilding[] = [];
  const gaps: ProposedGreen[] = [];
  for (const b of buildings) {
    const ring = openRing(b.ring);
    const u = longAxis(ring);
    const v: Pt = [-u[1], u[0]];
    const ts = ring.map((p) => p[0] * u[0] + p[1] * u[1]);
    const ws = ring.map((p) => p[0] * v[0] + p[1] * v[1]);
    const [t0, t1] = [Math.min(...ts), Math.max(...ts)];
    const [w0, w1] = [Math.min(...ws) - 1, Math.max(...ws) + 1];
    const length = t1 - t0;
    let n = Math.ceil((length + breakM) / (MASSING.pieceM.max + breakM));
    while (n > 1 && (length - (n - 1) * breakM) / n < MASSING.pieceM.min) n--;
    if (b.role !== "building" || length <= MASSING.splitOverM || n < 2) {
      out.push(b);
      continue;
    }
    let piece = (length - (n - 1) * breakM) / n;
    let gapM = breakM;
    if (moduleM) {
      const whole = Math.max(1, Math.floor(piece / moduleM)) * moduleM;
      const widened = (length - n * whole) / (n - 1);
      if (widened <= MASSING.breakM.max + 1e-6) {
        piece = whole;
        gapM = widened;
      }
    }
    const at = (t: number, w: number): Pt => [u[0] * t + v[0] * w, u[1] * t + v[1] * w];
    const cutters: Polygon[] = [];
    for (let k = 1; k < n; k++) {
      const a = t0 + k * piece + (k - 1) * gapM;
      const c = a + gapM;
      const r = [at(a, w0), at(c, w0), at(c, w1), at(a, w1)];
      cutters.push([[...r, r[0]!]]);
    }
    const shape: Polygon = [b.ring, ...b.holes];
    const pieces = clipDifference(shape, ...cutters).filter((p) => multiAreaM2([p]) >= MASSING.minPieceAreaM2);
    if (pieces.length < 2) {
      out.push(b);
      continue;
    }
    for (const p of pieces) out.push({ ...b, ...polygonToParts(p) });
    for (const p of clipIntersection(shape, cutters))
      if (multiAreaM2([p]) > 1) gaps.push(polygonToParts(p));
  }
  return { buildings: out, gaps };
}

export function mixRange(storeys: number, mix: HeightMix): { low: number; high: number } {
  if (mix === "varied") {
    const d = Math.max(1, Math.round(storeys * MASSING.varyShare));
    return { low: Math.max(1, storeys - d), high: storeys + d };
  }
  const low = Math.max(2, Math.round(storeys * MASSING.northShare));
  return { low: Math.min(low, storeys), high: storeys + (storeys - Math.min(low, storeys)) };
}

function alongRow(b: ProposedBuilding, u: Pt): number {
  const c = centroidOf(b.ring);
  return c[0] * u[0] + c[1] * u[1];
}

export function mixStoreys(buildings: ProposedBuilding[], storeys: number, mix: HeightMix, cap: number | null): number[] | null {
  const idx = buildings.map((b, i) => (b.role === "podium" ? -1 : i)).filter((i) => i >= 0);
  if (idx.length < 2 || mix === "even" || mix === "tuned") return null;
  const { low, high } = mixRange(storeys, mix);
  const top = cap !== null ? Math.min(high, cap) : high;
  if (top <= low) return null;
  const out = buildings.map((b) => b.storeys);
  if (mix === "stepped") {
    const ys = idx.map((i) => centroidOf(buildings[i]!.ring)[1]);
    const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
    if (hi - lo < 1) return null;
    idx.forEach((i, k) => {
      out[i] = Math.round(top - ((ys[k]! - lo) / (hi - lo)) * (top - low));
    });
  } else {
    const u = longAxis(openRing(buildings[idx[0]!]!.ring));
    const v: Pt = [-u[1], u[0]];
    const rows = new Map<number, number[]>();
    for (const i of idx) {
      const key = Math.round(alongRow(buildings[i]!, v) / 6);
      rows.set(key, [...(rows.get(key) ?? []), i]);
    }
    let r = 0;
    for (const key of [...rows.keys()].sort((a, b) => a - b)) {
      const row = rows.get(key)!.sort((a, b) => alongRow(buildings[a]!, u) - alongRow(buildings[b]!, u));
      row.forEach((i, k) => {
        out[i] = (k + r) % 2 === 0 ? top : low;
      });
      r++;
    }
  }
  return out;
}

export function withStoreyMix(buildings: ProposedBuilding[], mix: number[] | null | undefined, storeyHeightM: number): ProposedBuilding[] {
  if (!mix || mix.length !== buildings.length) return buildings;
  return buildings.map((b, i) => (b.role === "podium" ? b : { ...b, storeys: mix[i]!, heightM: mix[i]! * storeyHeightM }));
}

export function isCornerPiece(b: Pick<ProposedBuilding, "ring">): boolean {
  const ring = openRing(b.ring);
  const u = longAxis(ring);
  const ts = ring.map((p) => p[0] * u[0] + p[1] * u[1]);
  const ws = ring.map((p) => -p[0] * u[1] + p[1] * u[0]);
  const box = (Math.max(...ts) - Math.min(...ts)) * (Math.max(...ws) - Math.min(...ws));
  return box > 0 && multiAreaM2([[b.ring]]) < box * 0.97;
}

export function courtHeights(buildings: ProposedBuilding[], storeys: number, cap: number | null, storeyHeightM: number): ProposedBuilding[] {
  const stepped = mixStoreys(buildings, storeys, "stepped", cap) ?? buildings.map((b) => b.storeys);
  const top = cap ?? Infinity;
  return buildings.map((b, i) => {
    const corner = isCornerPiece(b);
    const n = Math.min(top, stepped[i]! + (corner ? MASSING.cornerLift + (storeys >= 6 ? 1 : 0) : 0));
    return { ...b, storeys: n, heightM: n * storeyHeightM };
  });
}
