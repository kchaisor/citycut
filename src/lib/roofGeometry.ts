import * as THREE from "three";
import { openRing, signedArea } from "./geo";
import type { PartRoof, Pt, Ring } from "../types";
import type { ExtrusionPartRecord } from "./buildCity";

const PITCH_DEG = 30;
const SHED_PITCH_DEG = 12;
const MIN_RISE_M = 0.5;

type RoofFrame = { cx: number; cy: number; ax: number; ay: number; hu: number; hv: number };

function convexHull(points: Pt[]): Pt[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Pt[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Pt[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

export function roofFrame(points: Pt[]): RoofFrame | null {
  const hull = convexHull(points);
  if (hull.length < 3) return null;
  let best: RoofFrame | null = null;
  let bestArea = Infinity;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i];
    const b = hull[(i + 1) % hull.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const ux = (b[0] - a[0]) / len;
    const uy = (b[1] - a[1]) / len;
    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    for (const p of hull) {
      const u = p[0] * ux + p[1] * uy;
      const v = -p[0] * uy + p[1] * ux;
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
    const area = (maxU - minU) * (maxV - minV);
    if (area >= bestArea) continue;
    bestArea = area;
    const cu = (minU + maxU) / 2;
    const cv = (minV + maxV) / 2;
    const cx = cu * ux - cv * uy;
    const cy = cu * uy + cv * ux;
    const hu = (maxU - minU) / 2;
    const hv = (maxV - minV) / 2;
    best = hu >= hv ? { cx, cy, ax: ux, ay: uy, hu, hv } : { cx, cy, ax: -uy, ay: ux, hu: hv, hv: hu };
  }
  return best && best.hv > 0.5 ? best : null;
}

export function roofRise(roof: PartRoof, frame: RoofFrame, partHeight: number): number {
  const pitched =
    roof.shape === "shed"
      ? 2 * frame.hv * Math.tan((SHED_PITCH_DEG * Math.PI) / 180)
      : frame.hv * Math.tan((PITCH_DEG * Math.PI) / 180);
  return Math.min(roof.maxRiseM, pitched, partHeight * 0.9);
}

export function roofHeightAt(shape: PartRoof["shape"], frame: RoofFrame, rise: number, x: number, y: number): number {
  const dx = x - frame.cx;
  const dy = y - frame.cy;
  const u = dx * frame.ax + dy * frame.ay;
  const v = -dx * frame.ay + dy * frame.ax;
  const across = 1 - Math.abs(v) / frame.hv;
  let t: number;
  if (shape === "gable") t = across;
  else if (shape === "hip") t = Math.min(across, (frame.hu - Math.abs(u)) / frame.hv);
  else if (shape === "pyramid") t = Math.min(across, 1 - Math.abs(u) / frame.hu);
  else t = (v + frame.hv) / (2 * frame.hv);
  return rise * Math.min(1, Math.max(0, t));
}

function densify(points: Pt[], maxEdge: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / maxEdge));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

type Tri = [Pt, Pt, Pt];

function splitLong(tri: Tri, maxEdge: number, depth: number, out: Tri[]) {
  const [a, b, c] = tri;
  const lab = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const lbc = Math.hypot(b[0] - c[0], b[1] - c[1]);
  const lca = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const longest = Math.max(lab, lbc, lca);
  if (longest <= maxEdge || depth > 10) {
    out.push(tri);
    return;
  }
  const mid = (p: Pt, q: Pt): Pt => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  if (longest === lab) {
    const m = mid(a, b);
    splitLong([a, m, c], maxEdge, depth + 1, out);
    splitLong([m, b, c], maxEdge, depth + 1, out);
  } else if (longest === lbc) {
    const m = mid(b, c);
    splitLong([a, b, m], maxEdge, depth + 1, out);
    splitLong([a, m, c], maxEdge, depth + 1, out);
  } else {
    const m = mid(c, a);
    splitLong([a, b, m], maxEdge, depth + 1, out);
    splitLong([m, b, c], maxEdge, depth + 1, out);
  }
}

export function roofedPartGeometry(
  ring: Ring,
  holes: Ring[],
  height: number,
  base: number,
  roof: PartRoof,
): THREE.BufferGeometry | null {
  if (holes.length > 0) return null;
  const outer = openRing(ring);
  if (outer.length < 3) return null;
  if (signedArea(outer) < 0) outer.reverse();
  const frame = roofFrame(outer);
  if (!frame) return null;
  const rise = roofRise(roof, frame, height);
  if (!(rise >= MIN_RISE_M)) return null;
  const eave = height - rise;
  const maxEdge = Math.max(0.6, Math.min(1.5, frame.hv / 4));
  const contour = densify(outer, maxEdge);
  const top = (p: Pt) => base + eave + roofHeightAt(roof.shape, frame, rise, p[0], p[1]);

  const positions: number[] = [];
  const push = (x: number, y: number, n: number) => positions.push(x, y, -n);

  for (let i = 0; i < contour.length; i++) {
    const p = contour[i];
    const q = contour[(i + 1) % contour.length];
    const tp = top(p);
    const tq = top(q);
    push(p[0], base, p[1]);
    push(q[0], base, q[1]);
    push(q[0], tq, q[1]);
    push(p[0], base, p[1]);
    push(q[0], tq, q[1]);
    push(p[0], tp, p[1]);
  }

  const vectors = contour.map(([x, y]) => new THREE.Vector2(x, y));
  let faces: number[][];
  try {
    faces = THREE.ShapeUtils.triangulateShape(vectors, []);
  } catch {
    return null;
  }
  if (faces.length === 0) return null;
  const tris: Tri[] = [];
  for (const [i, j, k] of faces) splitLong([contour[i], contour[j], contour[k]], maxEdge, 0, tris);
  for (const tri of tris) {
    const ccw = signedArea(tri) > 0;
    const [a, b, c] = ccw ? tri : [tri[0], tri[2], tri[1]];
    push(a[0], top(a), a[1]);
    push(b[0], top(b), b[1]);
    push(c[0], top(c), c[1]);
  }
  for (const [i, j, k] of faces) {
    const tri: Tri = [contour[i], contour[j], contour[k]];
    const ccw = signedArea(tri) > 0;
    const [a, b, c] = ccw ? tri : [tri[0], tri[2], tri[1]];
    push(a[0], base, a[1]);
    push(c[0], base, c[1]);
    push(b[0], base, b[1]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  const record: ExtrusionPartRecord = { ring, holes, height, base };
  geometry.userData.extrusionPart = record;
  return geometry;
}
