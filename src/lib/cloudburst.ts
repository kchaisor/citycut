import type { Pt } from "../types";
import { pointInRing } from "./useCascade";

export const STORM_OPTIONS_MM = [25, 50, 100] as const;
export const STORM_DEFAULT_MM = 100;
export const FLOW_MIN_M2 = 2000;
export const FLOW_STEPS = 4;
export const POOL_MIN_DEPTH_M = 0.02;
export const POOL_MIN_AREA_M2 = 50;
export const POOL_TOP = 5;
export const DEPTH_STEPS_M = [0.1, 0.3] as const;

export type RainGrid = { cols: number; rows: number; heights: Float32Array | Float64Array; spacingM: number; originE: number; originN: number };

export type RainInput = { grid: RainGrid; roofs: Pt[][]; stormMm: number };

export type RainPool = { areaM2: number; maxDepthM: number; volumeM3: number; centre: Pt };

export type RainFlow = { from: Pt; to: Pt; areaM2: number };

export type RainResult = {
  flows: RainFlow[];
  pools: RainPool[];
  depth: Float32Array;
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
    pools.push({ areaM2, maxDepthM, volumeM3: volume, centre: [se / wet, sn / wet] });
  });
  pools.sort((a, b) => b.areaM2 - a.areaM2);
  const flows: RainFlow[] = [];
  let maxAreaM2 = 0;
  const at = (i: number): Pt => {
    const r = Math.floor(i / cols);
    return [originE + (i - r * cols) * spacingM, originN + r * spacingM];
  };
  for (const i of sequence) {
    const to = receiver[i]!;
    if (to < 0 || flowArea[i]! < FLOW_MIN_M2 || depth[i]! > 0) continue;
    flows.push({ from: at(i), to: at(to), areaM2: flowArea[i]! });
    maxAreaM2 = Math.max(maxAreaM2, flowArea[i]!);
  }
  return { flows, pools, depth, cols, rows, spacingM, originE, originN, maxAreaM2 };
}

export function flowStep(areaM2: number, maxAreaM2: number): number {
  if (maxAreaM2 <= FLOW_MIN_M2) return 0;
  const t = Math.log(areaM2 / FLOW_MIN_M2) / Math.log(maxAreaM2 / FLOW_MIN_M2);
  return Math.max(0, Math.min(FLOW_STEPS - 1, Math.floor(t * FLOW_STEPS)));
}

export function depthStep(depthM: number): number {
  return depthM < DEPTH_STEPS_M[0] ? 0 : depthM < DEPTH_STEPS_M[1] ? 1 : 2;
}

export type RainSite = { onFlow: boolean; pool: { distM: number; depthM: number } | null };

export const SITE_REACH_M = 10;

export function rainAtSite(result: RainResult, ring: readonly Pt[]): RainSite {
  const near = (p: Pt) => ring.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= SITE_REACH_M) || pointInRing(p, ring as Pt[]);
  const onFlow = result.flows.some((f) => f.areaM2 >= FLOW_MIN_M2 * 2 && near(f.from));
  let pool: RainSite["pool"] = null;
  const { cols, rows, spacingM, originE, originN, depth } = result;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const d = depth[r * cols + c]!;
      if (d <= 0) continue;
      const p: Pt = [originE + c * spacingM, originN + r * spacingM];
      let distM = Infinity;
      for (const q of ring) distM = Math.min(distM, Math.hypot(p[0] - q[0], p[1] - q[1]));
      if (distM > 50) continue;
      if (!pool || distM < pool.distM - 0.5 || (Math.abs(distM - pool.distM) <= 0.5 && d > pool.depthM)) pool = { distM, depthM: d };
    }
  }
  return { onFlow, pool };
}
