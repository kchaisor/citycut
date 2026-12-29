import type { CityModel, Pt, Ring, RoadFeat, SiteFrameShape } from "../types";
import { frameHalfExtents, pointOnSegment, type FrameGroundSize } from "./siteFrame";
import { pointInRing } from "./useCascade";

export const WALK_RADIUS_M = 400;
export const WALK_RADIUS_MIN_M = 200;
export const WALK_RADIUS_MAX_M = 600;
export const WALK_RADIUS_STEP_M = 50;
export const WALK_DISTANCE_BANDS = 4;
export const WALK_SNAP_M = 50;
export const PEDSHED_BUFFER_M = 50;
export const JUNCTION_MERGE_M = 25;
export const PEDSHED_BENCHMARK = 0.6;
export const JUNCTION_BENCHMARK_PER_KM2 = 54;
export const PEDSHED_CELL_M = 2;

const NODE_EPS_M = 0.35;
const SEED_STEP_M = 5;
const PIECE_M = 10;
const FRAME_EDGE_M = 1;

export type WalkSite =
  | { kind: "centre"; at: Pt }
  | { kind: "building"; buildingId: number; at: Pt; ring: Ring };

export type WalkGraphEdge = { a: number; b: number; lengthM: number; service: boolean; name?: string };

export type WalkGraph = { nodes: Pt[]; edges: WalkGraphEdge[]; adjacency: number[][] };

export type WalkPiece = { a: Pt; b: Pt; distM: number };

export type WalkJunction = { at: Pt; ways: number };

export type WalkabilityResult =
  | { status: "too-small" }
  | { status: "no-streets" }
  | { status: "no-street-near-site" }
  | {
      status: "ready";
      centre: Pt;
      radiusM: number;
      reached: WalkPiece[];
      reachedAreaKm2: number;
      circleAreaKm2: number;
      pedshedRatio: number;
      junctions: WalkJunction[];
      junctionsPerKm2: number;
    };

export function isWalkableRoad(road: RoadFeat): boolean {
  return road.kind === "road" && !road.motorway;
}

export function buildWalkGraph(roads: readonly RoadFeat[]): WalkGraph {
  const nodes: Pt[] = [];
  const index = new Map<string, number>();
  const nodeAt = (p: Pt): number => {
    const key = `${Math.round(p[0] / NODE_EPS_M)},${Math.round(p[1] / NODE_EPS_M)}`;
    const found = index.get(key);
    if (found !== undefined) return found;
    nodes.push([p[0], p[1]]);
    index.set(key, nodes.length - 1);
    return nodes.length - 1;
  };
  const edges: WalkGraphEdge[] = [];
  const seen = new Set<string>();
  for (const road of roads) {
    if (!isWalkableRoad(road)) continue;
    for (let i = 0; i < road.line.length - 1; i++) {
      const a = nodeAt(road.line[i]!);
      const b = nodeAt(road.line[i + 1]!);
      if (a === b) continue;
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const lengthM = Math.hypot(nodes[b]![0] - nodes[a]![0], nodes[b]![1] - nodes[a]![1]);
      edges.push({ a, b, lengthM, service: Boolean(road.service), ...(road.name ? { name: road.name } : {}) });
    }
  }
  const adjacency: number[][] = nodes.map(() => []);
  edges.forEach((edge, i) => {
    adjacency[edge.a]!.push(i);
    adjacency[edge.b]!.push(i);
  });
  return { nodes, edges, adjacency };
}

export function frameClearanceM(at: Pt, sideM: number, shape: SiteFrameShape, size: FrameGroundSize): number {
  const { halfW, halfH } = frameHalfExtents(sideM, shape, size);
  if (shape === "circle") return halfW - Math.hypot(at[0], at[1]);
  return Math.min(halfW - Math.abs(at[0]), halfH - Math.abs(at[1]));
}

function closestOnSegment(p: Pt, a: Pt, b: Pt): { t: number; d: number } {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 < 1e-12 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return { t, d: Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy)) };
}

function ringDistance(p: Pt, ring: Ring): number {
  if (pointInRing(p, ring)) return 0;
  let best = Infinity;
  for (let i = 0; i < ring.length - 1; i++) best = Math.min(best, closestOnSegment(p, ring[i]!, ring[i + 1]!).d);
  return best;
}

function siteDistance(site: WalkSite, p: Pt): number {
  return site.kind === "centre" ? Math.hypot(p[0] - site.at[0], p[1] - site.at[1]) : ringDistance(p, site.ring);
}

class MinHeap {
  private items: { node: number; cost: number }[] = [];
  get size(): number {
    return this.items.length;
  }
  push(node: number, cost: number): void {
    const items = this.items;
    items.push({ node, cost });
    let i = items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (items[parent]!.cost <= items[i]!.cost) break;
      [items[parent], items[i]] = [items[i]!, items[parent]!];
      i = parent;
    }
  }
  pop(): { node: number; cost: number } {
    const items = this.items;
    const top = items[0]!;
    const last = items.pop()!;
    if (items.length > 0) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < items.length && items[l]!.cost < items[m]!.cost) m = l;
        if (r < items.length && items[r]!.cost < items[m]!.cost) m = r;
        if (m === i) break;
        [items[m], items[i]] = [items[i]!, items[m]!];
        i = m;
      }
    }
    return top;
  }
}

function mergeIntervals(intervals: [number, number][]): [number, number][] {
  const sorted = intervals.filter(([s, e]) => e > s).sort((x, y) => x[0] - y[0]);
  const out: [number, number][] = [];
  for (const [s, e] of sorted) {
    const last = out[out.length - 1];
    if (last && s <= last[1]) last[1] = Math.max(last[1], e);
    else out.push([s, e]);
  }
  return out;
}

export function reachedSegments(graph: WalkGraph, site: WalkSite, radiusM = WALK_RADIUS_M): WalkPiece[] | null {
  const { nodes, edges, adjacency } = graph;
  const cost = new Float64Array(nodes.length).fill(Infinity);
  const heap = new MinHeap();
  const seeds = new Map<number, number[]>();
  edges.forEach((edge, i) => {
    const a = nodes[edge.a]!;
    const b = nodes[edge.b]!;
    const steps = Math.max(1, Math.ceil(edge.lengthM / SEED_STEP_M));
    const along: number[] = [];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      if (siteDistance(site, pointOnSegment(a, b, t)) <= WALK_SNAP_M) along.push(t * edge.lengthM);
    }
    if (along.length === 0) return;
    seeds.set(i, along);
    const first = along[0]!;
    const back = edge.lengthM - along[along.length - 1]!;
    if (first < cost[edge.a]!) {
      cost[edge.a] = first;
      heap.push(edge.a, first);
    }
    if (back < cost[edge.b]!) {
      cost[edge.b] = back;
      heap.push(edge.b, back);
    }
  });
  if (seeds.size === 0) return null;
  while (heap.size > 0) {
    const { node, cost: c } = heap.pop();
    if (c > cost[node]! + 1e-9 || c >= radiusM) continue;
    for (const ei of adjacency[node]!) {
      const edge = edges[ei]!;
      const next = edge.a === node ? edge.b : edge.a;
      const nc = c + edge.lengthM;
      if (nc < cost[next]!) {
        cost[next] = nc;
        heap.push(next, nc);
      }
    }
  }
  const out: WalkPiece[] = [];
  edges.forEach((edge, i) => {
    const len = edge.lengthM;
    const intervals: [number, number][] = [];
    const ca = cost[edge.a]!;
    const cb = cost[edge.b]!;
    const seedAlong = seeds.get(i) ?? [];
    if (ca < radiusM) intervals.push([0, Math.min(len, radiusM - ca)]);
    if (cb < radiusM) intervals.push([Math.max(0, len - (radiusM - cb)), len]);
    for (const along of seedAlong) intervals.push([Math.max(0, along - radiusM), Math.min(len, along + radiusM)]);
    const distAt = (s: number): number => {
      let d = Math.min(ca + s, cb + (len - s));
      for (const along of seedAlong) d = Math.min(d, Math.abs(s - along));
      return d;
    };
    const a = nodes[edge.a]!;
    const b = nodes[edge.b]!;
    for (const [s0, s1] of mergeIntervals(intervals)) {
      const steps = Math.max(1, Math.ceil((s1 - s0) / PIECE_M));
      for (let k = 0; k < steps; k++) {
        const u0 = s0 + ((s1 - s0) * k) / steps;
        const u1 = s0 + ((s1 - s0) * (k + 1)) / steps;
        out.push({ a: pointOnSegment(a, b, u0 / len), b: pointOnSegment(a, b, u1 / len), distM: Math.min(radiusM, distAt((u0 + u1) / 2)) });
      }
    }
  });
  return out;
}

export function walkDistanceBand(distM: number, radiusM: number): number {
  return Math.min(WALK_DISTANCE_BANDS - 1, Math.floor((distM / radiusM) * WALK_DISTANCE_BANDS));
}

export function pedshedAreaM2(
  segments: readonly WalkPiece[],
  centre: Pt,
  radiusM = WALK_RADIUS_M,
  bufferM = PEDSHED_BUFFER_M,
  cellM = PEDSHED_CELL_M,
): number {
  const n = Math.ceil((radiusM * 2) / cellM);
  const x0 = centre[0] - radiusM;
  const y0 = centre[1] - radiusM;
  const mask = new Uint8Array(n * n);
  const b2 = bufferM * bufferM;
  const r2 = radiusM * radiusM;
  for (const { a, b } of segments) {
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - bufferM - x0) / cellM));
    const i1 = Math.min(n - 1, Math.floor((Math.max(a[0], b[0]) + bufferM - x0) / cellM));
    const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - bufferM - y0) / cellM));
    const j1 = Math.min(n - 1, Math.floor((Math.max(a[1], b[1]) + bufferM - y0) / cellM));
    for (let j = j0; j <= j1; j++) {
      const y = y0 + (j + 0.5) * cellM;
      for (let i = i0; i <= i1; i++) {
        const k = j * n + i;
        if (mask[k]) continue;
        const x = x0 + (i + 0.5) * cellM;
        const dx = x - centre[0];
        const dy = y - centre[1];
        if (dx * dx + dy * dy > r2) continue;
        const d = closestOnSegment([x, y], a, b).d;
        if (d * d <= b2) mask[k] = 1;
      }
    }
  }
  let count = 0;
  for (let k = 0; k < mask.length; k++) count += mask[k]!;
  return count * cellM * cellM;
}

export function walkJunctions(
  graph: WalkGraph,
  centre: Pt,
  onFrameEdge: (p: Pt) => boolean,
  radiusM = WALK_RADIUS_M,
): WalkJunction[] {
  const { nodes, edges } = graph;
  const neighbours: Set<number>[] = nodes.map(() => new Set());
  for (const edge of edges) {
    if (edge.service) continue;
    neighbours[edge.a]!.add(edge.b);
    neighbours[edge.b]!.add(edge.a);
  }
  const pinned = nodes.map((p) => onFrameEdge(p));
  const stack: number[] = [];
  neighbours.forEach((set, i) => {
    if (set.size === 1 && !pinned[i]) stack.push(i);
  });
  while (stack.length > 0) {
    const node = stack.pop()!;
    const set = neighbours[node]!;
    if (set.size !== 1 || pinned[node]) continue;
    const [other] = set;
    set.clear();
    const otherSet = neighbours[other!]!;
    otherSet.delete(node);
    if (otherSet.size === 1 && !pinned[other!]) stack.push(other!);
  }
  const raw: WalkJunction[] = [];
  neighbours.forEach((set, i) => {
    if (set.size < 3) return;
    const at = nodes[i]!;
    if (Math.hypot(at[0] - centre[0], at[1] - centre[1]) > radiusM) return;
    raw.push({ at, ways: set.size });
  });
  raw.sort((x, y) => y.ways - x.ways);
  const merged: { sum: Pt; count: number; ways: number; first: Pt }[] = [];
  for (const junction of raw) {
    const near = merged.find((m) => Math.hypot(m.first[0] - junction.at[0], m.first[1] - junction.at[1]) <= JUNCTION_MERGE_M);
    if (near) {
      near.sum = [near.sum[0] + junction.at[0], near.sum[1] + junction.at[1]];
      near.count += 1;
      near.ways = Math.max(near.ways, junction.ways);
    } else {
      merged.push({ sum: [junction.at[0], junction.at[1]], count: 1, ways: junction.ways, first: junction.at });
    }
  }
  return merged.map((m) => ({ at: [m.sum[0] / m.count, m.sum[1] / m.count], ways: m.ways }));
}

export function clampWalkRadius(radiusM: number): number {
  const stepped = Math.round(radiusM / WALK_RADIUS_STEP_M) * WALK_RADIUS_STEP_M;
  return Math.min(WALK_RADIUS_MAX_M, Math.max(WALK_RADIUS_MIN_M, stepped));
}

export function computeWalkability(
  model: Pick<CityModel, "roads" | "sideM" | "widthM" | "heightM" | "frameShape">,
  site: WalkSite,
  radiusM = WALK_RADIUS_M,
): WalkabilityResult {
  const shape = model.frameShape ?? "square";
  const size: FrameGroundSize = { widthM: model.widthM ?? model.sideM, heightM: model.heightM ?? model.sideM };
  const centre = site.at;
  if (frameClearanceM(centre, model.sideM, shape, size) < radiusM - 0.5) return { status: "too-small" };
  const graph = buildWalkGraph(model.roads);
  if (graph.edges.length === 0) return { status: "no-streets" };
  const reached = reachedSegments(graph, site, radiusM);
  if (!reached) return { status: "no-street-near-site" };
  const reachedAreaKm2 = pedshedAreaM2(reached, centre, radiusM) / 1e6;
  const circleAreaKm2 = (Math.PI * radiusM * radiusM) / 1e6;
  const junctions = walkJunctions(
    graph,
    centre,
    (p) => frameClearanceM(p, model.sideM, shape, size) <= FRAME_EDGE_M,
    radiusM,
  );
  return {
    status: "ready",
    centre,
    radiusM,
    reached,
    reachedAreaKm2,
    circleAreaKm2,
    pedshedRatio: reachedAreaKm2 / circleAreaKm2,
    junctions,
    junctionsPerKm2: junctions.length / circleAreaKm2,
  };
}

export function clampWalkSite(
  model: Pick<CityModel, "sideM" | "widthM" | "heightM" | "frameShape">,
  at: Pt,
  radiusM: number,
): Pt {
  const shape = model.frameShape ?? "square";
  const size: FrameGroundSize = { widthM: model.widthM ?? model.sideM, heightM: model.heightM ?? model.sideM };
  const { halfW, halfH } = frameHalfExtents(model.sideM, shape, size);
  if (shape === "circle") {
    const room = Math.max(0, halfW - radiusM);
    const len = Math.hypot(at[0], at[1]);
    return len <= room ? at : [(at[0] / len) * room, (at[1] / len) * room];
  }
  const roomX = Math.max(0, halfW - radiusM);
  const roomY = Math.max(0, halfH - radiusM);
  return [Math.max(-roomX, Math.min(roomX, at[0])), Math.max(-roomY, Math.min(roomY, at[1]))];
}

export function maxWalkRadiusAt(
  model: Pick<CityModel, "sideM" | "widthM" | "heightM" | "frameShape">,
  at: Pt,
): number {
  const size: FrameGroundSize = { widthM: model.widthM ?? model.sideM, heightM: model.heightM ?? model.sideM };
  return frameClearanceM(at, model.sideM, model.frameShape ?? "square", size);
}

export function ringCentroid(ring: Ring): Pt {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x0, y0] = ring[i]!;
    const [x1, y1] = ring[i + 1]!;
    const cross = x0 * y1 - x1 * y0;
    a += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  if (Math.abs(a) < 1e-9) return ring[0] ?? [0, 0];
  return [cx / (3 * a), cy / (3 * a)];
}
