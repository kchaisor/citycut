import type { Pt } from "../types";
import { pointInRing } from "./useCascade";
import { segmentDistance } from "./windObstacleModel";

export const STORM_OPTIONS_MM = [25, 50, 100] as const;
export const STORM_DEFAULT_MM = 100;
export const FLOW_MIN_M2 = 2000;
export const FLOW_STEPS = 4;
export const POOL_MIN_DEPTH_M = 0.02;
export const POOL_MIN_AREA_M2 = 50;
export const POOL_TOP = 5;
export const DEPTH_STEPS_M = [0.1, 0.3, 0.5] as const;
export const STREET_MATCH_M = 12;
export const STREET_TOP = 5;
export const CATCHMENT_TINTS = 6;
export const SITE_STREAMS = 3;
export const SITE_STREAM_GAP = 3;
export const SITE_OUTFLOW_M = 250;
export const WET_EDGE_TOP = 2;
export const FALSE_POOL_WALL_SHARE = 0.75;
export const FALSE_POOL_DEPTH_M = 1.2;
export const FALSE_POOL_AREA_M2 = 200;

export type RainGrid = { cols: number; rows: number; heights: Float32Array | Float64Array; spacingM: number; originE: number; originN: number };

export type RainRoad = { line: Pt[]; name?: string };

export type RainInput = { grid: RainGrid; roofs: Pt[][]; roads: RainRoad[]; stormMm: number };

export type RainPool = { id: number; areaM2: number; maxDepthM: number; volumeM3: number; centre: Pt; likelyFalse: boolean };

export type RainStreetPiece = { a: Pt; b: Pt; areaM2: number; name: string; downhill: boolean };

export type RainStreet = { name: string; areaM2: number; volumeM3: number };

export type RainResult = {
  stormMm: number;
  pools: RainPool[];
  pieces: RainStreetPiece[];
  streets: RainStreet[];
  depth: Float32Array;
  poolOf: Int32Array;
  catchment: Int32Array;
  catchmentTint: Int32Array;
  receiver: Int32Array;
  flowArea: Float32Array;
  sequence: Int32Array;
  blocked: Uint8Array;
  cols: number;
  rows: number;
  spacingM: number;
  originE: number;
  originN: number;
  maxAreaM2: number;
};

const NEIGHBOURS: readonly [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

class MinHeap {
  private keys: number[] = [];
  private seqs: number[] = [];
  private items: number[] = [];
  private seq = 0;
  get size() {
    return this.items.length;
  }
  private less(i: number, j: number) {
    return this.keys[i]! < this.keys[j]! || (this.keys[i] === this.keys[j] && this.seqs[i]! < this.seqs[j]!);
  }
  private swap(i: number, j: number) {
    [this.keys[i], this.keys[j]] = [this.keys[j]!, this.keys[i]!];
    [this.seqs[i], this.seqs[j]] = [this.seqs[j]!, this.seqs[i]!];
    [this.items[i], this.items[j]] = [this.items[j]!, this.items[i]!];
  }
  push(item: number, key: number) {
    this.keys.push(key);
    this.seqs.push(this.seq++);
    this.items.push(item);
    let i = this.items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.less(i, parent)) break;
      this.swap(i, parent);
      i = parent;
    }
  }
  pop(): number {
    const top = this.items[0]!;
    const last = this.items.length - 1;
    this.swap(0, last);
    this.keys.pop();
    this.seqs.pop();
    this.items.pop();
    let i = 0;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let m = i;
      if (l < this.items.length && this.less(l, m)) m = l;
      if (r < this.items.length && this.less(r, m)) m = r;
      if (m === i) break;
      this.swap(i, m);
      i = m;
    }
    return top;
  }
}

export function roofMask(grid: RainGrid, roofs: readonly Pt[][]): { blocked: Uint8Array; roofCells: number[][] } {
  const { cols, rows, spacingM, originE, originN } = grid;
  const blocked = new Uint8Array(cols * rows);
  const roofCells: number[][] = [];
  for (const ring of roofs) {
    const cells: number[] = [];
    let minE = Infinity;
    let maxE = -Infinity;
    let minN = Infinity;
    let maxN = -Infinity;
    for (const [e, n] of ring) {
      minE = Math.min(minE, e);
      maxE = Math.max(maxE, e);
      minN = Math.min(minN, n);
      maxN = Math.max(maxN, n);
    }
    const c0 = Math.max(0, Math.ceil((minE - originE) / spacingM));
    const c1 = Math.min(cols - 1, Math.floor((maxE - originE) / spacingM));
    const r0 = Math.max(0, Math.ceil((minN - originN) / spacingM));
    const r1 = Math.min(rows - 1, Math.floor((maxN - originN) / spacingM));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (pointInRing([originE + c * spacingM, originN + r * spacingM], ring)) {
          blocked[r * cols + c] = 1;
          cells.push(r * cols + c);
        }
      }
    }
    roofCells.push(cells);
  }
  return { blocked, roofCells };
}

export function computeRain(input: RainInput): RainResult {
  const { grid, stormMm } = input;
  const { cols, rows, heights, spacingM, originE, originN } = grid;
  const n = cols * rows;
  const cellM2 = spacingM * spacingM;
  const { blocked, roofCells } = roofMask(grid, input.roofs);
  const filled = new Float64Array(n);
  const order = new Int32Array(n).fill(-1);
  const sequence: number[] = [];
  const heap = new MinHeap();
  const seen = new Uint8Array(n);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r !== 0 && c !== 0 && r !== rows - 1 && c !== cols - 1) continue;
      const i = r * cols + c;
      if (blocked[i]) continue;
      seen[i] = 1;
      filled[i] = heights[i]!;
      heap.push(i, filled[i]!);
    }
  }
  while (heap.size > 0) {
    const i = heap.pop();
    order[i] = sequence.length;
    sequence.push(i);
    const r = Math.floor(i / cols);
    const c = i - r * cols;
    for (const [dc, dr] of NEIGHBOURS) {
      const cc = c + dc;
      const rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
      const j = rr * cols + cc;
      if (seen[j] || blocked[j]) continue;
      seen[j] = 1;
      filled[j] = Math.max(heights[j]!, filled[i]!);
      heap.push(j, filled[j]!);
    }
  }
  const receiver = new Int32Array(n).fill(-1);
  for (const i of sequence) {
    const r = Math.floor(i / cols);
    const c = i - r * cols;
    if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) continue;
    let best = -1;
    let bestSlope = -Infinity;
    for (const [dc, dr, w] of NEIGHBOURS) {
      const j = (r + dr) * cols + (c + dc);
      if (blocked[j] || order[j]! < 0 || order[j]! >= order[i]!) continue;
      const slope = (filled[i]! - filled[j]!) / w;
      if (slope > bestSlope) {
        bestSlope = slope;
        best = j;
      }
    }
    receiver[i] = best;
  }
  const area = new Float64Array(n);
  const water = new Float64Array(n);
  const rainM = stormMm / 1000;
  for (const i of sequence) {
    area[i] = cellM2;
    water[i] = cellM2 * rainM;
  }
  for (const cells of roofCells) {
    if (cells.length === 0) continue;
    let outlet = -1;
    for (const i of cells) {
      const r = Math.floor(i / cols);
      const c = i - r * cols;
      for (const [dc, dr] of NEIGHBOURS) {
        const cc = c + dc;
        const rr = r + dr;
        if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
        const j = rr * cols + cc;
        if (blocked[j] || order[j]! < 0) continue;
        if (outlet < 0 || heights[j]! < heights[outlet]!) outlet = j;
      }
    }
    if (outlet < 0) continue;
    area[outlet]! += cells.length * cellM2;
    water[outlet]! += cells.length * cellM2 * rainM;
  }
  const isPool = (i: number) => filled[i]! - heights[i]! > 1e-6;
  const poolOf = new Int32Array(n).fill(-1);
  const poolCells: number[][] = [];
  const poolOutlet: number[] = [];
  for (const i of sequence) {
    if (!isPool(i) || poolOf[i]! >= 0) continue;
    const id = poolCells.length;
    const cells: number[] = [];
    const stack = [i];
    poolOf[i] = id;
    let outlet = -1;
    while (stack.length > 0) {
      const k = stack.pop()!;
      cells.push(k);
      const r = Math.floor(k / cols);
      const c = k - r * cols;
      for (const [dc, dr] of NEIGHBOURS) {
        const cc = c + dc;
        const rr = r + dr;
        if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
        const j = rr * cols + cc;
        if (blocked[j] || order[j]! < 0) continue;
        if (isPool(j) && filled[j] === filled[k] && poolOf[j]! < 0) {
          poolOf[j] = id;
          stack.push(j);
        } else if (
          (!isPool(j) || filled[j]! < filled[k]!) &&
          filled[j]! <= filled[k]! &&
          (outlet < 0 || order[j]! < order[outlet]!)
        ) {
          outlet = j;
        }
      }
    }
    poolCells.push(cells);
    poolOutlet.push(outlet);
  }
  const bucket = new Float64Array(poolCells.length);
  const capacity = poolCells.map((cells) => cells.reduce((sum, k) => sum + (filled[k]! - heights[k]!) * cellM2, 0));
  const releaseAt = new Map<number, number[]>();
  poolOutlet.forEach((outlet, id) => {
    if (outlet >= 0) releaseAt.set(outlet, [...(releaseAt.get(outlet) ?? []), id]);
  });
  const flowArea = new Float64Array(n);
  for (let s = sequence.length - 1; s >= 0; s--) {
    const i = sequence[s]!;
    for (const id of releaseAt.get(i) ?? []) water[i]! += Math.max(0, bucket[id]! - capacity[id]!);
    const pool = poolOf[i]!;
    if (pool >= 0) {
      bucket[pool]! += water[i]!;
      water[i] = 0;
    }
    flowArea[i] = area[i]!;
    const to = receiver[i]!;
    if (to >= 0) {
      area[to]! += area[i]!;
      if (pool < 0) water[to]! += water[i]!;
    }
  }
  const depth = new Float32Array(n);
  const pools: RainPool[] = [];
  poolCells.forEach((cells, id) => {
    const volume = Math.min(bucket[id]!, capacity[id]!);
    if (volume <= 0) return;
    let lo = Infinity;
    let hi = -Infinity;
    for (const k of cells) {
      lo = Math.min(lo, heights[k]!);
      hi = Math.max(hi, filled[k]!);
    }
    for (let step = 0; step < 40; step++) {
      const mid = (lo + hi) / 2;
      let v = 0;
      for (const k of cells) v += Math.max(0, mid - heights[k]!) * cellM2;
      if (v > volume) hi = mid;
      else lo = mid;
    }
    const level = (lo + hi) / 2;
    let wet = 0;
    let maxDepthM = 0;
    let se = 0;
    let sn = 0;
    for (const k of cells) {
      const d = level - heights[k]!;
      if (d < POOL_MIN_DEPTH_M) continue;
      depth[k] = d;
      wet += 1;
      maxDepthM = Math.max(maxDepthM, d);
      const r = Math.floor(k / cols);
      se += originE + (k - r * cols) * spacingM;
      sn += originN + r * spacingM;
    }
    const areaM2 = wet * cellM2;
    if (areaM2 < POOL_MIN_AREA_M2) {
      for (const k of cells) depth[k] = 0;
      return;
    }
    let edge = 0;
    let walled = 0;
    for (const k of cells) {
      if (depth[k]! <= 0) continue;
      const r = Math.floor(k / cols);
      const c = k - r * cols;
      let isEdge = false;
      let touchesWall = false;
      for (const [dc, dr] of NEIGHBOURS) {
        const cc = c + dc;
        const rr = r + dr;
        if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
        const j = rr * cols + cc;
        if (depth[j]! > 0) continue;
        isEdge = true;
        if (blocked[j]) touchesWall = true;
      }
      if (isEdge) edge += 1;
      if (touchesWall) walled += 1;
    }
    const likelyFalse =
      (edge > 0 && walled / edge > FALSE_POOL_WALL_SHARE) || (maxDepthM > FALSE_POOL_DEPTH_M && areaM2 < FALSE_POOL_AREA_M2);
    pools.push({ id, areaM2, maxDepthM, volumeM3: volume, centre: [se / wet, sn / wet], likelyFalse });
  });
  pools.sort((a, b) => b.areaM2 - a.areaM2);
  const catchment = new Int32Array(n).fill(-1);
  const sizes = new Map<number, number>();
  for (const i of sequence) {
    const pool = poolOf[i]!;
    const to = receiver[i]!;
    const label = pool >= 0 ? pool : to < 0 ? poolCells.length + i : catchment[to]!;
    catchment[i] = label;
    sizes.set(label, (sizes.get(label) ?? 0) + cellM2);
  }
  const ranked = [...sizes].sort((x, y) => y[1] - x[1]).slice(0, CATCHMENT_TINTS);
  const tintOf = new Map(ranked.map(([label], index) => [label, index]));
  const catchmentTint = new Int32Array(n).fill(-1);
  for (const i of sequence) catchmentTint[i] = tintOf.get(catchment[i]!) ?? -1;
  const at = (i: number): Pt => {
    const r = Math.floor(i / cols);
    return [originE + (i - r * cols) * spacingM, originN + r * spacingM];
  };
  const pieces = matchStreets(input.roads, sequence, receiver, flowArea, depth, at);
  const byName = new Map<string, number>();
  for (const piece of pieces) byName.set(piece.name, Math.max(byName.get(piece.name) ?? 0, piece.areaM2));
  const streets = [...byName]
    .map(([name, areaM2]) => ({ name, areaM2, volumeM3: areaM2 * rainM }))
    .sort((x, y) => y.areaM2 - x.areaM2);
  const maxAreaM2 = pieces.reduce((m, piece) => Math.max(m, piece.areaM2), 0);
  return {
    stormMm,
    pools,
    pieces,
    streets,
    depth,
    poolOf,
    catchment,
    catchmentTint,
    receiver,
    flowArea: Float32Array.from(flowArea),
    sequence: Int32Array.from(sequence),
    blocked,
    cols,
    rows,
    spacingM,
    originE,
    originN,
    maxAreaM2,
  };
}

function matchStreets(
  roads: readonly RainRoad[],
  sequence: readonly number[],
  receiver: Int32Array,
  flowArea: Float64Array,
  depth: Float32Array,
  at: (i: number) => Pt,
): RainStreetPiece[] {
  type Seg = { a: Pt; b: Pt; name: string; areaM2: number; dir: number };
  const segs: Seg[] = [];
  const bucket = new Map<string, number[]>();
  const cell = STREET_MATCH_M * 2;
  const keyOf = (x: number, y: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  for (const road of roads) {
    if (!road.name) continue;
    for (let i = 0; i < road.line.length - 1; i++) {
      const a = road.line[i]!;
      const b = road.line[i + 1]!;
      const index = segs.length;
      segs.push({ a, b, name: road.name, areaM2: 0, dir: 0 });
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / cell));
      const keys = new Set<string>();
      for (let s = 0; s <= steps; s++) {
        const x = a[0] + ((b[0] - a[0]) * s) / steps;
        const y = a[1] + ((b[1] - a[1]) * s) / steps;
        for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) keys.add(keyOf(x + dx * cell, y + dy * cell));
      }
      for (const key of keys) bucket.set(key, [...(bucket.get(key) ?? []), index]);
    }
  }
  for (const i of sequence) {
    const to = receiver[i]!;
    if (to < 0 || flowArea[i]! < FLOW_MIN_M2 || depth[i]! > 0) continue;
    const p = at(i);
    let best = -1;
    let bestD = STREET_MATCH_M;
    for (const index of bucket.get(keyOf(p[0], p[1])) ?? []) {
      const seg = segs[index]!;
      const d = segmentDistance(p, seg.a, seg.b);
      if (d <= bestD) {
        bestD = d;
        best = index;
      }
    }
    if (best < 0) continue;
    const seg = segs[best]!;
    if (flowArea[i]! > seg.areaM2) {
      const q = at(to);
      seg.areaM2 = flowArea[i]!;
      seg.dir = (q[0] - p[0]) * (seg.b[0] - seg.a[0]) + (q[1] - p[1]) * (seg.b[1] - seg.a[1]);
    }
  }
  return segs
    .filter((seg) => seg.areaM2 > 0)
    .map((seg) => ({ a: seg.a, b: seg.b, areaM2: seg.areaM2, name: seg.name, downhill: seg.dir >= 0 }));
}

export function flowStep(areaM2: number, maxAreaM2: number): number {
  if (maxAreaM2 <= FLOW_MIN_M2) return 0;
  const t = Math.log(areaM2 / FLOW_MIN_M2) / Math.log(maxAreaM2 / FLOW_MIN_M2);
  return Math.max(0, Math.min(FLOW_STEPS - 1, Math.floor(t * FLOW_STEPS)));
}

export function depthStep(depthM: number): number {
  const index = DEPTH_STEPS_M.findIndex((limit) => depthM < limit);
  return index < 0 ? DEPTH_STEPS_M.length : index;
}

export type RainWetEdge = { a: Pt; b: Pt; areaM2: number; facing: string };

export type RainSite = {
  catchmentM2: number;
  arrivesM3: number;
  depthM: number | null;
  onFlow: boolean;
  roofStoreM3: number;
  upstream: Uint8Array;
  streams: { points: Pt[]; areaM2: number }[];
  outflow: Pt[];
  wetEdges: RainWetEdge[];
  pools: number[];
};

function ringArea(ring: readonly Pt[]): number {
  let a = 0;
  for (let i = 0; i < ring.length - 1; i++) a += ring[i]![0] * ring[i + 1]![1] - ring[i + 1]![0] * ring[i]![1];
  return Math.abs(a) / 2;
}

export function rainAtSite(result: RainResult, ring: readonly Pt[]): RainSite {
  const { cols, rows, spacingM, originE, originN, blocked, receiver, flowArea, sequence, depth } = result;
  const n = cols * rows;
  const inside = new Uint8Array(n);
  let minE = Infinity;
  let maxE = -Infinity;
  let minN = Infinity;
  let maxN = -Infinity;
  for (const [e, nn] of ring) {
    minE = Math.min(minE, e);
    maxE = Math.max(maxE, e);
    minN = Math.min(minN, nn);
    maxN = Math.max(maxN, nn);
  }
  const c0 = Math.max(0, Math.floor((minE - originE) / spacingM) - 1);
  const c1 = Math.min(cols - 1, Math.ceil((maxE - originE) / spacingM) + 1);
  const r0 = Math.max(0, Math.floor((minN - originN) / spacingM) - 1);
  const r1 = Math.min(rows - 1, Math.ceil((maxN - originN) / spacingM) + 1);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (pointInRing([originE + c * spacingM, originN + r * spacingM], ring as Pt[])) inside[r * cols + c] = 1;
    }
  }
  const zone = new Uint8Array(n);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const i = r * cols + c;
      if (inside[i] || blocked[i]) continue;
      for (const [dc, dr] of NEIGHBOURS) {
        const cc = c + dc;
        const rr = r + dr;
        if (cc >= 0 && rr >= 0 && cc < cols && rr < rows && inside[rr * cols + cc]) {
          zone[i] = 1;
          break;
        }
      }
    }
  }
  const falsePool = new Set(result.pools.filter((p) => p.likelyFalse).map((p) => p.id));
  const upstream = new Uint8Array(n);
  let catchmentM2 = 0;
  let depthM: number | null = null;
  let onFlow = false;
  for (const i of sequence) {
    const to = receiver[i]!;
    upstream[i] = zone[i] || (to >= 0 && upstream[to]) ? 1 : 0;
    if (!zone[i]) continue;
    if (to < 0 || !zone[to]) catchmentM2 += flowArea[i]!;
    if (depth[i]! > 0 && !falsePool.has(result.poolOf[i]!)) depthM = Math.max(depthM ?? 0, depth[i]!);
    if (flowArea[i]! >= FLOW_MIN_M2) onFlow = true;
  }
  const pools = new Set<number>();
  for (let i = 0; i < n; i++) {
    const id = result.poolOf[i]!;
    if (upstream[i] && id >= 0 && depth[i]! > 0 && !falsePool.has(id)) pools.add(id);
  }
  const rainM = result.stormMm / 1000;
  return {
    streams: siteStreams(result, zone),
    outflow: siteOutflow(result, zone),
    wetEdges: wetEdges(result, zone, ring),
    pools: [...pools],
    catchmentM2,
    arrivesM3: catchmentM2 * rainM,
    depthM,
    onFlow,
    roofStoreM3: ringArea(ring) * rainM,
    upstream,
  };
}

function cellPt(result: RainResult, i: number): Pt {
  return [result.originE + (i % result.cols) * result.spacingM, result.originN + Math.floor(i / result.cols) * result.spacingM];
}

function smooth(points: Pt[]): Pt[] {
  let line = points.filter((_, k) => k % 2 === 0 || k === points.length - 1);
  for (let pass = 0; pass < 2 && line.length > 2; pass++) {
    const next: Pt[] = [line[0]!];
    for (let k = 0; k < line.length - 1; k++) {
      const [a, b] = [line[k]!, line[k + 1]!];
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    next.push(line[line.length - 1]!);
    line = next;
  }
  return line;
}

function siteStreams(result: RainResult, zone: Uint8Array): { points: Pt[]; areaM2: number }[] {
  const { cols, rows, receiver, flowArea } = result;
  const entries: number[] = [];
  for (let i = 0; i < cols * rows; i++) {
    const to = receiver[i]!;
    if (!zone[i] && to >= 0 && zone[to] && flowArea[i]! >= FLOW_MIN_M2) entries.push(i);
  }
  entries.sort((a, b) => flowArea[b]! - flowArea[a]!);
  const picked: number[] = [];
  for (const i of entries) {
    const far = picked.every(
      (j) => Math.max(Math.abs((i % cols) - (j % cols)), Math.abs(Math.floor(i / cols) - Math.floor(j / cols))) >= SITE_STREAM_GAP,
    );
    if (far) picked.push(i);
    if (picked.length === SITE_STREAMS) break;
  }
  return picked.map((entry) => {
    const chain = [receiver[entry]!, entry];
    let cur = entry;
    for (let guard = 0; guard < cols + rows; guard++) {
      const c = cur % cols;
      const r = Math.floor(cur / cols);
      let best = -1;
      for (const [dc, dr] of NEIGHBOURS) {
        const cc = c + dc;
        const rr = r + dr;
        if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
        const j = rr * cols + cc;
        if (receiver[j] === cur && flowArea[j]! >= FLOW_MIN_M2 && (best < 0 || flowArea[j]! > flowArea[best]!)) best = j;
      }
      if (best < 0) break;
      chain.push(best);
      cur = best;
    }
    return { points: smooth(chain.reverse().map((i) => cellPt(result, i))), areaM2: flowArea[entry]! };
  });
}

function siteOutflow(result: RainResult, zone: Uint8Array): Pt[] {
  const { receiver, flowArea, spacingM } = result;
  let start = -1;
  for (let i = 0; i < zone.length; i++) {
    const to = receiver[i]!;
    if (zone[i] && to >= 0 && !zone[to] && (start < 0 || flowArea[i]! > flowArea[start]!)) start = i;
  }
  if (start < 0) return [];
  const chain = [start];
  let length = 0;
  let cur = start;
  while (length < SITE_OUTFLOW_M && receiver[cur]! >= 0) {
    const next = receiver[cur]!;
    const [a, b] = [cellPt(result, cur), cellPt(result, next)];
    length += Math.hypot(b[0] - a[0], b[1] - a[1]) || spacingM;
    chain.push(next);
    cur = next;
  }
  return chain.length > 1 ? smooth(chain.map((i) => cellPt(result, i))) : [];
}

const COMPASS = ["east", "north-east", "north", "north-west", "west", "south-west", "south", "south-east"];

function wetEdges(result: RainResult, zone: Uint8Array, ring: readonly Pt[]): RainWetEdge[] {
  const { receiver, flowArea } = result;
  const totals = new Float64Array(Math.max(0, ring.length - 1));
  for (let j = 0; j < zone.length; j++) {
    const to = receiver[j]!;
    if (zone[j] || to < 0 || !zone[to]) continue;
    const p = cellPt(result, to);
    let best = 0;
    let bestD = Infinity;
    for (let k = 0; k < totals.length; k++) {
      const d = segmentDistance(p, ring[k]!, ring[k + 1]!);
      if (d < bestD) [best, bestD] = [k, d];
    }
    totals[best] += flowArea[j]!;
  }
  const edges: RainWetEdge[] = [];
  for (let k = 0; k < totals.length; k++) {
    if (totals[k]! < FLOW_MIN_M2) continue;
    const [a, b] = [ring[k]!, ring[k + 1]!];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let [nx, ny] = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
    if (pointInRing([(a[0] + b[0]) / 2 + nx * 0.5, (a[1] + b[1]) / 2 + ny * 0.5], ring as Pt[])) [nx, ny] = [-nx, -ny];
    const octant = Math.round(Math.atan2(ny, nx) / (Math.PI / 4));
    edges.push({ a, b, areaM2: totals[k]!, facing: COMPASS[(octant + 8) % 8]! });
  }
  return edges.sort((x, y) => y.areaM2 - x.areaM2).slice(0, WET_EDGE_TOP);
}
