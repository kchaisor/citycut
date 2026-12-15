import { placedLocal, type ImportedMassing } from "./massingImport";
import { visibleMassingBuildings } from "./massingBuildings";
import { MASSING_GROUND_OBSTACLE_M, type MassingExtent } from "./massingContext";
import type { LonLat, TerrainField } from "../types";

export const MASSING_GROUND_SOURCE = "Your model";
export const MASSING_ANALYSIS_MAX_M = 3000;
const MAX_NODES_PER_SIDE = 401;
const MIN_SPACING_M = 1;
const STEEP_NZ = 0.2;
export const MASSING_GROUND_STOREY_M = 2.5;

export function massingGroundSpacing(sideM: number): { cols: number; spacingM: number } {
  const spacingM = Math.max(MIN_SPACING_M, sideM / (MAX_NODES_PER_SIDE - 1));
  const cols = Math.max(2, Math.round(sideM / spacingM) + 1);
  return { cols, spacingM: sideM / (cols - 1) };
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

function fillEnclosedGaps(site: Uint8Array, cols: number): void {
  const outside = new Uint8Array(site.length);
  const queue = new Int32Array(site.length);
  let tail = 0;
  const visit = (node: number) => {
    if (site[node] || outside[node]) return;
    outside[node] = 1;
    queue[tail++] = node;
  };
  for (let k = 0; k < cols; k++) {
    visit(k);
    visit((cols - 1) * cols + k);
    visit(k * cols);
    visit(k * cols + cols - 1);
  }
  for (let head = 0; head < tail; head++) {
    const node = queue[head]!;
    const col = node % cols;
    if (col > 0) visit(node - 1);
    if (col < cols - 1) visit(node + 1);
    if (node >= cols) visit(node - cols);
    if (node + cols < site.length) visit(node + cols);
  }
  for (let i = 0; i < site.length; i++) if (!outside[i]) site[i] = 1;
}

function median(values: number[]): number {
  values.sort((a, b) => a - b);
  return values[values.length >> 1]!;
}

function groundLikeSolidTops(
  solids: { nodes: number[]; tops: number[] }[],
  thinTop: Float32Array,
  solidTop: Float32Array,
  cols: number,
): Float32Array {
  const out = new Float32Array(thinTop.length).fill(-Infinity);
  const stamp = new Int32Array(thinTop.length).fill(-1);
  solids.forEach((solid, id) => {
    for (const node of solid.nodes) stamp[node] = id;
    const outside: number[] = [];
    for (const node of solid.nodes) {
      const col = node % cols;
      const row = (node - col) / cols;
      for (const next of [col > 0 ? node - 1 : -1, col < cols - 1 ? node + 1 : -1, row > 0 ? node - cols : -1, row < cols - 1 ? node + cols : -1]) {
        if (next < 0 || stamp[next] === id) continue;
        const z = Number.isFinite(thinTop[next]!) ? thinTop[next]! : solidTop[next]!;
        if (Number.isFinite(z)) outside.push(z);
      }
    }
    if (outside.length === 0 || median([...solid.tops]) - median(outside) > MASSING_GROUND_OBSTACLE_M) return;
    solid.nodes.forEach((node, k) => {
      if (solid.tops[k]! > out[node]!) out[node] = solid.tops[k]!;
    });
  });
  return out;
}

export function massingGroundField(
  imported: ImportedMassing[],
  origin: LonLat,
  zone: number,
  sideM: number,
): TerrainField | null {
  const { cols, spacingM } = massingGroundSpacing(sideM);
  const count = cols * cols;
  const raster: Raster = {
    cols,
    half: sideM / 2,
    spacingM,
    stamp: new Int32Array(count).fill(-1),
    top: new Float32Array(count),
    bot: new Float32Array(count),
    touched: [],
    objectId: 0,
  };
  const thinTop = new Float32Array(count).fill(-Infinity);
  const lowest = new Float32Array(count).fill(Infinity);
  const solidTop = new Float32Array(count).fill(-Infinity);
  const site = new Uint8Array(count);
  const groupLevels = new Map<number, number[]>();
  const solids: { nodes: number[]; tops: number[] }[] = [];
  for (const { massing, building } of visibleMassingBuildings(imported)) {
    groupLevels.clear();
    const local = placedLocal(massing, massing.placement, origin, zone);
    const idx = massing.indices;
    const starts = (massing.objectTriangleStarts ?? massing.partTriangleStarts).filter((s) => s > building.triStart && s < building.triEnd);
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
      const solid = { nodes: [] as number[], tops: [] as number[] };
      for (const node of raster.touched) {
        site[node] = 1;
        const top = raster.top[node]!;
        const bot = raster.bot[node]!;
        if (bot < lowest[node]!) lowest[node] = bot;
        if (top - bot > MASSING_GROUND_OBSTACLE_M) {
          if (top > solidTop[node]!) solidTop[node] = top;
          solid.nodes.push(node);
          solid.tops.push(top);
          continue;
        }
        const levels = groupLevels.get(node);
        if (levels) levels.push(top);
        else groupLevels.set(node, [top]);
      }
      if (solid.nodes.length > 0) solids.push(solid);
    }
    for (const [node, levels] of groupLevels) {
      levels.sort((a, b) => a - b);
      let storeys = 0;
      for (let k = 1; k < levels.length; k++) if (levels[k]! - levels[k - 1]! >= MASSING_GROUND_STOREY_M) storeys += 1;
      if (storeys < 2 && levels[levels.length - 1]! > thinTop[node]!) thinTop[node] = levels[levels.length - 1]!;
    }
  }
  const heights = new Float32Array(count);
  const known = new Uint8Array(count);
  let anyThin = false;
  const groundSolidTop = groundLikeSolidTops(solids, thinTop, solidTop, cols);
  for (let i = 0; i < count; i++) {
    if (!Number.isFinite(thinTop[i]!) && Number.isFinite(groundSolidTop[i]!)) thinTop[i] = groundSolidTop[i]!;
    if (Number.isFinite(thinTop[i]!)) anyThin = true;
  }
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
  fillEnclosedGaps(site, cols);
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
  };
}

export function massingAnalysisSide(imported: ImportedMassing[], origin: LonLat, zone: number, cutSideM: number): number {
  const limit = MASSING_ANALYSIS_MAX_M / 2;
  let reach = 0;
  for (const { massing, building } of visibleMassingBuildings(imported)) {
    const local = placedLocal(massing, massing.placement, origin, zone);
    for (let v = building.vertexStart; v < building.vertexEnd; v++) {
      const east = Math.abs(local[v * 3]!);
      const north = Math.abs(local[v * 3 + 1]!);
      if (east > limit || north > limit) continue;
      reach = Math.max(reach, east, north);
    }
  }
  return Math.max(cutSideM, Math.ceil(reach * 2));
}

export function massingExtent(imported: ImportedMassing[], origin: LonLat, zone: number): MassingExtent | null {
  const limit = MASSING_ANALYSIS_MAX_M / 2;
  let halfE = 0;
  let halfN = 0;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const { massing, building } of visibleMassingBuildings(imported)) {
    const local = placedLocal(massing, massing.placement, origin, zone);
    for (let v = building.vertexStart; v < building.vertexEnd; v++) {
      const east = Math.abs(local[v * 3]!);
      const north = Math.abs(local[v * 3 + 1]!);
      if (east > limit || north > limit) continue;
      const z = local[v * 3 + 2]!;
      halfE = Math.max(halfE, east);
      halfN = Math.max(halfN, north);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
  }
  return Number.isFinite(minZ) ? { halfE, halfN, minZ, maxZ } : null;
}
