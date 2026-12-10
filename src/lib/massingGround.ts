import { placedLocal, type ImportedMassing } from "./massingImport";
import { visibleMassingBuildings } from "./massingBuildings";
import { MASSING_GROUND_OBSTACLE_M, type MassingExtent } from "./massingContext";
import type { LonLat, TerrainField } from "../types";

export const MASSING_GROUND_SOURCE = "Your model";
const MAX_NODES_PER_SIDE = 401;
const MAX_EXTENDED_NODES_PER_SIDE = 801;
const MIN_SPACING_M = 1;
const STEEP_NZ = 0.2;
export const MASSING_EXTENT_REACH_SIDES = 1;
export const MASSING_EXTENT_MARGIN_M = 20;

export function massingGroundSpacing(sideM: number, extentM = sideM): { cols: number; spacingM: number } {
  const side = Math.max(sideM, extentM);
  const target = Math.max(MIN_SPACING_M, sideM / (MAX_NODES_PER_SIDE - 1), side / (MAX_EXTENDED_NODES_PER_SIDE - 1));
  const cols = Math.max(2, Math.round(side / target) + 1);
  return { cols, spacingM: side / (cols - 1) };
}

export function massingExtent(
  imported: ImportedMassing[],
  origin: LonLat,
  zone: number,
  sideM: number,
): MassingExtent | null {
  const reach = sideM * MASSING_EXTENT_REACH_SIDES;
  let halfE = 0;
  let halfN = 0;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const { massing, building } of visibleMassingBuildings(imported)) {
    const local = placedLocal(massing, massing.placement, origin, zone);
    const idx = massing.indices;
    for (let i = building.triStart * 3; i < building.triEnd * 3; i++) {
      const v = idx[i]! * 3;
      const e = Math.abs(local[v]!);
      const n = Math.abs(local[v + 1]!);
      if (e > reach || n > reach) continue;
      const z = local[v + 2]!;
      if (e > halfE) halfE = e;
      if (n > halfN) halfN = n;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }
  if (!Number.isFinite(minZ)) return null;
  return {
    halfE: Math.min(reach, halfE + MASSING_EXTENT_MARGIN_M),
    halfN: Math.min(reach, halfN + MASSING_EXTENT_MARGIN_M),
    minZ,
    maxZ,
  };
}

type Raster = {
  cols: number;
  half: number;
  spacingM: number;
  stamp: Int32Array;
  top: Float32Array;
  bot: Float32Array;
  touched: number[];
  objectId: number;
};

function mark(raster: Raster, node: number, z: number): void {
  if (raster.stamp[node] !== raster.objectId) {
    raster.stamp[node] = raster.objectId;
    raster.top[node] = z;
    raster.bot[node] = z;
    raster.touched.push(node);
    return;
  }
  if (z > raster.top[node]!) raster.top[node] = z;
  if (z < raster.bot[node]!) raster.bot[node] = z;
}

function rasterTriangle(
  raster: Raster,
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number,
): void {
  const ux = bx - ax, uy = by - ay, uz = bz - az;
  const vx = cx - ax, vy = cy - ay, vz = cz - az;
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  if (len === 0 || Math.abs(nz) / len < STEEP_NZ) return;
  const { cols, half, spacingM } = raster;
  const toCol = (e: number) => (e + half) / spacingM;
  const c0 = Math.max(0, Math.ceil(toCol(Math.min(ax, bx, cx))));
  const c1 = Math.min(cols - 1, Math.floor(toCol(Math.max(ax, bx, cx))));
  const r0 = Math.max(0, Math.ceil(toCol(Math.min(ay, by, cy))));
  const r1 = Math.min(cols - 1, Math.floor(toCol(Math.max(ay, by, cy))));
  const det = ux * vy - uy * vx;
  let hit = false;
  for (let row = r0; row <= r1; row++) {
    const py = row * spacingM - half - ay;
    for (let col = c0; col <= c1; col++) {
      const px = col * spacingM - half - ax;
      const s = (px * vy - py * vx) / det;
      const t = (ux * py - uy * px) / det;
      if (s < -1e-9 || t < -1e-9 || s + t > 1 + 1e-9) continue;
      mark(raster, row * cols + col, az + s * uz + t * vz);
      hit = true;
    }
  }
  if (hit) return;
  const col = Math.round(toCol((ax + bx + cx) / 3));
  const row = Math.round(toCol((ay + by + cy) / 3));
  if (col < 0 || row < 0 || col >= cols || row >= cols) return;
  mark(raster, row * cols + col, Math.max(az, bz, cz));
}

function fillFromNearest(heights: Float32Array, known: Uint8Array, cols: number): void {
  const queue = new Int32Array(heights.length);
  let head = 0;
  let tail = 0;
  for (let i = 0; i < heights.length; i++) if (known[i]) queue[tail++] = i;
  const seen = Uint8Array.from(known);
  while (head < tail) {
    const node = queue[head++]!;
    const col = node % cols;
    const row = (node - col) / cols;
    const z = heights[node]!;
    const visit = (next: number) => {
      if (seen[next]) return;
      seen[next] = 1;
      heights[next] = z;
      queue[tail++] = next;
    };
    if (col > 0) visit(node - 1);
    if (col < cols - 1) visit(node + 1);
    if (row > 0) visit(node - cols);
    if (row < cols - 1) visit(node + cols);
  }
}

export function massingGroundField(
  imported: ImportedMassing[],
  origin: LonLat,
  zone: number,
  sideM: number,
  extent: MassingExtent | null = null,
): TerrainField | null {
  const extentM = Math.max(sideM, extent ? 2 * Math.max(extent.halfE, extent.halfN) : 0);
  const { cols, spacingM } = massingGroundSpacing(sideM, extentM);
  const count = cols * cols;
  const raster: Raster = {
    cols,
    half: extentM / 2,
    spacingM,
    stamp: new Int32Array(count).fill(-1),
    top: new Float32Array(count),
    bot: new Float32Array(count),
    touched: [],
    objectId: 0,
  };
  const thinTop = new Float32Array(count).fill(-Infinity);
  const lowest = new Float32Array(count).fill(Infinity);
  const site = new Uint8Array(count);
  for (const { massing, building } of visibleMassingBuildings(imported)) {
    const local = placedLocal(massing, massing.placement, origin, zone);
    const idx = massing.indices;
    const starts = massing.partTriangleStarts.filter((s) => s > building.triStart && s < building.triEnd);
    const bounds = [building.triStart, ...starts, building.triEnd];
    for (let b = 0; b < bounds.length - 1; b++) {
      raster.objectId += 1;
      raster.touched = [];
      for (let tri = bounds[b]!; tri < bounds[b + 1]!; tri++) {
        const a = idx[tri * 3]! * 3;
        const bb = idx[tri * 3 + 1]! * 3;
        const c = idx[tri * 3 + 2]! * 3;
        rasterTriangle(
          raster,
          local[a]!, local[a + 1]!, local[a + 2]!,
          local[bb]!, local[bb + 1]!, local[bb + 2]!,
          local[c]!, local[c + 1]!, local[c + 2]!,
        );
      }
      for (const node of raster.touched) {
        site[node] = 1;
        const top = raster.top[node]!;
        const bot = raster.bot[node]!;
        if (top - bot <= MASSING_GROUND_OBSTACLE_M && top > thinTop[node]!) thinTop[node] = top;
        if (bot < lowest[node]!) lowest[node] = bot;
      }
    }
  }
  const heights = new Float32Array(count);
  const known = new Uint8Array(count);
  let anyThin = false;
  for (let i = 0; i < count; i++) if (Number.isFinite(thinTop[i]!)) anyThin = true;
  const source = anyThin ? thinTop : lowest;
  let anyKnown = false;
  for (let i = 0; i < count; i++) {
    if (Number.isFinite(source[i]!)) {
      heights[i] = source[i]!;
      known[i] = 1;
      anyKnown = true;
    }
  }
  if (!anyKnown) return null;
  fillFromNearest(heights, known, cols);
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < count; i++) {
    if (heights[i]! < min) min = heights[i]!;
    if (heights[i]! > max) max = heights[i]!;
  }
  return {
    cols,
    rows: cols,
    heights,
    min,
    max,
    spacingM,
    zoom: 0,
    metresPerPixel: spacingM,
    source: MASSING_GROUND_SOURCE,
    siteMask: site,
    extentM,
  };
}
