import type { Pt, RoadFeat } from "../types";
import { polylineLength } from "./geo";

export const BIKE_TYPES = ["path", "protected", "painted", "shared"] as const;
export type BikeType = (typeof BIKE_TYPES)[number];

export const BIKE_TYPE_LABELS: Record<BikeType, string> = {
  path: "Off-road path",
  protected: "Protected lane",
  painted: "Painted lane",
  shared: "Shared or quiet street",
};

export const BIKE_BREAK_MAX_M = 150;
export const BIKE_BREAK_MIN_M = 8;
export const BIKE_JOIN_M = 3;
export const BIKE_LANE_NEAR_ROAD_M = 15;
export const BIKE_EDGE_M = 5;
const ROAD_STEP_M = 10;

export type BikeSeg = { type: BikeType; line: Pt[]; name: string };

export type BikeBreak = { a: Pt; b: Pt; lengthM: number };

export type BikeLinksResult = {
  kmByType: Record<BikeType, number>;
  totalKm: number;
  mainRoadKm: number;
  mainRoadWithLaneShare: number | null;
  missingRoads: Pt[][];
  breaks: BikeBreak[];
};

function key(p: Pt): string {
  return `${Math.round(p[0] / BIKE_JOIN_M)},${Math.round(p[1] / BIKE_JOIN_M)}`;
}

function neighbourKeys(p: Pt): string[] {
  const cx = Math.round(p[0] / BIKE_JOIN_M);
  const cy = Math.round(p[1] / BIKE_JOIN_M);
  const out: string[] = [];
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) out.push(`${cx + dx},${cy + dy}`);
  return out;
}

class UnionFind {
  private parent: number[];
  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
  }
  find(i: number): number {
    while (this.parent[i] !== i) {
      this.parent[i] = this.parent[this.parent[i]!]!;
      i = this.parent[i]!;
    }
    return i;
  }
  union(a: number, b: number): void {
    this.parent[this.find(a)] = this.find(b);
  }
}

function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

type SegIndex = Map<string, { seg: number; a: Pt; b: Pt }[]>;

function indexSegments(segs: readonly BikeSeg[], cellM: number): SegIndex {
  const index: SegIndex = new Map();
  segs.forEach((seg, i) => {
    for (let k = 0; k < seg.line.length - 1; k++) {
      const a = seg.line[k]!;
      const b = seg.line[k + 1]!;
      const x0 = Math.floor(Math.min(a[0], b[0]) / cellM);
      const x1 = Math.floor(Math.max(a[0], b[0]) / cellM);
      const y0 = Math.floor(Math.min(a[1], b[1]) / cellM);
      const y1 = Math.floor(Math.max(a[1], b[1]) / cellM);
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          const cell = `${x},${y}`;
          const list = index.get(cell) ?? [];
          list.push({ seg: i, a, b });
          index.set(cell, list);
        }
      }
    }
  });
  return index;
}

function nearSegment(index: SegIndex, cellM: number, p: Pt, maxM: number, accept: (seg: number) => boolean): boolean {
  const cx = Math.floor(p[0] / cellM);
  const cy = Math.floor(p[1] / cellM);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (const item of index.get(`${cx + dx},${cy + dy}`) ?? []) {
        if (accept(item.seg) && distToSegment(p, item.a, item.b) <= maxM) return true;
      }
    }
  }
  return false;
}

export function isMainRoad(road: RoadFeat): boolean {
  return road.kind === "road" && road.grade === "arterial" && !road.motorway && !road.service;
}

export function bikeComponents(segs: readonly BikeSeg[]): number[] {
  const uf = new UnionFind(segs.length);
  const owner = new Map<string, number>();
  segs.forEach((seg, i) => {
    for (const p of seg.line) {
      const k = key(p);
      const other = owner.get(k);
      if (other === undefined) owner.set(k, i);
      else uf.union(i, other);
    }
  });
  segs.forEach((seg, i) => {
    for (const end of [seg.line[0]!, seg.line[seg.line.length - 1]!]) {
      for (const k of neighbourKeys(end)) {
        const other = owner.get(k);
        if (other !== undefined && other !== i) uf.union(i, other);
      }
    }
  });
  return segs.map((_, i) => uf.find(i));
}

export function findBreaks(segs: readonly BikeSeg[], nearEdge: (p: Pt) => boolean): BikeBreak[] {
  const comp = bikeComponents(segs);
  const touches = new Map<string, number>();
  for (const seg of segs) for (const p of seg.line) touches.set(key(p), (touches.get(key(p)) ?? 0) + 1);
  const ends: { at: Pt; comp: number }[] = [];
  segs.forEach((seg, i) => {
    for (const end of [seg.line[0]!, seg.line[seg.line.length - 1]!]) {
      if (nearEdge(end)) continue;
      const shared = neighbourKeys(end).reduce((sum, k) => sum + (touches.get(k) ?? 0), 0);
      if (shared > 1) continue;
      ends.push({ at: end, comp: comp[i]! });
    }
  });
  const breaks: BikeBreak[] = [];
  const used = new Set<string>();
  for (const end of ends) {
    let best: { at: Pt; d: number; comp: number } | null = null;
    for (const other of ends) {
      if (other.comp === end.comp) continue;
      const d = Math.hypot(other.at[0] - end.at[0], other.at[1] - end.at[1]);
      if (d < BIKE_BREAK_MIN_M || d > BIKE_BREAK_MAX_M) continue;
      if (!best || d < best.d) best = { at: other.at, d, comp: other.comp };
    }
    if (!best) continue;
    const pair = [end.comp, best.comp].sort((x, y) => x - y).join(":");
    if (used.has(pair)) continue;
    used.add(pair);
    breaks.push({ a: end.at, b: best.at, lengthM: best.d });
  }
  return breaks.sort((x, y) => x.lengthM - y.lengthM);
}

function samplePoints(line: readonly Pt[]): { at: Pt; lengthM: number }[] {
  const out: { at: Pt; lengthM: number }[] = [];
  for (let k = 0; k < line.length - 1; k++) {
    const a = line[k]!;
    const b = line[k + 1]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(len / ROAD_STEP_M));
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      out.push({ at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], lengthM: len / steps });
    }
  }
  return out;
}

export function mainRoadCoverage(
  roads: readonly RoadFeat[],
  segs: readonly BikeSeg[],
): { mainRoadKm: number; withLaneKm: number; missing: Pt[][] } {
  const cellM = 30;
  const index = indexSegments(segs, cellM);
  const lane = (i: number) => segs[i]!.type !== "shared";
  let total = 0;
  let covered = 0;
  const missing: Pt[][] = [];
  for (const road of roads) {
    if (!isMainRoad(road)) continue;
    let run: Pt[] = [];
    for (const { at, lengthM } of samplePoints(road.line)) {
      total += lengthM;
      if (nearSegment(index, cellM, at, BIKE_LANE_NEAR_ROAD_M, lane)) {
        covered += lengthM;
        if (run.length > 1) missing.push(run);
        run = [];
      } else {
        run.push(at);
      }
    }
    if (run.length > 1) missing.push(run);
  }
  return { mainRoadKm: total / 1000, withLaneKm: covered / 1000, missing };
}

export function computeBikeLinks(
  roads: readonly RoadFeat[],
  segs: readonly BikeSeg[],
  options: { onRoadData: boolean; nearEdge: (p: Pt) => boolean },
): BikeLinksResult {
  const kmByType = Object.fromEntries(BIKE_TYPES.map((t) => [t, 0])) as Record<BikeType, number>;
  for (const seg of segs) kmByType[seg.type] += polylineLength(seg.line) / 1000;
  const totalKm = BIKE_TYPES.reduce((sum, t) => sum + kmByType[t], 0);
  const coverage = options.onRoadData ? mainRoadCoverage(roads, segs) : null;
  return {
    kmByType,
    totalKm,
    mainRoadKm: coverage?.mainRoadKm ?? 0,
    mainRoadWithLaneShare: coverage && coverage.mainRoadKm > 0 ? coverage.withLaneKm / coverage.mainRoadKm : null,
    missingRoads: coverage?.missing ?? [],
    breaks: findBreaks(segs, options.nearEdge),
  };
}
