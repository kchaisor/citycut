import type { AreaFeat, BuildingFeat, CityModel, Pt, RoadFeat } from "../types";
import { frameHalfExtents, type FrameGroundSize } from "./siteFrame";
import { indexWalls, wallsAlongRay, type Wall } from "./windowGaps";

export const VISTA_BEND_DEG = 10;
export const VISTA_MIN_RUN_OPTIONS_M = [60, 100, 200] as const;
export const VISTA_MIN_RUN_M = VISTA_MIN_RUN_OPTIONS_M[0];
export const VISTA_STREET_SHARE = 0.8;
export const VISTA_TOP = 5;

const NODE_EPS_M = 0.5;

export type VistaKind = "landmark" | "building" | "park" | "leaves";

export type StreetRun = { points: Pt[]; lengthM: number };

export type Vista = {
  run: number;
  from: Pt;
  to: Pt;
  kind: VistaKind;
  buildingId: number | null;
  areaId: number | null;
};

export type VistaTerminator = { kind: Exclude<VistaKind, "leaves">; buildingId: number | null; areaId: number | null; name: string | null; count: number };

export type VistasResult = {
  runs: StreetRun[];
  vistas: Vista[];
  counts: Record<VistaKind, number>;
  top: VistaTerminator[];
};

export function isVistaStreet(road: RoadFeat): boolean {
  return road.kind === "road" && !road.motorway && !road.service && road.grade !== "path";
}

function bearing(a: Pt, b: Pt): number {
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

function turnDeg(a: number, b: number): number {
  let d = Math.abs(a - b) % (Math.PI * 2);
  if (d > Math.PI) d = Math.PI * 2 - d;
  return (d * 180) / Math.PI;
}

export function straightRuns(roads: readonly RoadFeat[], bendDeg = VISTA_BEND_DEG): StreetRun[] {
  const nodes: Pt[] = [];
  const nodeIndex = new Map<string, number>();
  const nodeAt = (p: Pt): number => {
    const key = `${Math.round(p[0] / NODE_EPS_M)},${Math.round(p[1] / NODE_EPS_M)}`;
    const found = nodeIndex.get(key);
    if (found !== undefined) return found;
    nodes.push([p[0], p[1]]);
    nodeIndex.set(key, nodes.length - 1);
    return nodes.length - 1;
  };
  const edges: [number, number][] = [];
  const seen = new Set<string>();
  for (const road of roads) {
    if (!isVistaStreet(road)) continue;
    for (let i = 0; i < road.line.length - 1; i++) {
      const a = nodeAt(road.line[i]!);
      const b = nodeAt(road.line[i + 1]!);
      if (a === b) continue;
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push([a, b]);
    }
  }
  const byNode = new Map<number, number[]>();
  edges.forEach(([a, b], e) => {
    byNode.set(a, [...(byNode.get(a) ?? []), e]);
    byNode.set(b, [...(byNode.get(b) ?? []), e]);
  });
  const used = new Set<number>();
  const extend = (chain: number[], heading: number) => {
    for (;;) {
      const tip = chain[chain.length - 1]!;
      const prev = chain[chain.length - 2]!;
      const lastBearing = bearing(nodes[prev]!, nodes[tip]!);
      let best: { e: number; next: number; turn: number } | null = null;
      for (const e of byNode.get(tip) ?? []) {
        if (used.has(e)) continue;
        const [a, b] = edges[e]!;
        const next = a === tip ? b : a;
        const turn = turnDeg(lastBearing, bearing(nodes[tip]!, nodes[next]!));
        const drift = turnDeg(heading, bearing(nodes[chain[0]!]!, nodes[next]!));
        if (turn > bendDeg || drift > bendDeg / 2) continue;
        if (!best || turn < best.turn) best = { e, next, turn };
      }
      if (!best) return;
      used.add(best.e);
      chain.push(best.next);
    }
  };
  const runs: StreetRun[] = [];
  edges.forEach(([a, b], e) => {
    if (used.has(e)) return;
    used.add(e);
    const forward = [a, b];
    extend(forward, bearing(nodes[a]!, nodes[b]!));
    const backward = [b, a];
    extend(backward, bearing(nodes[b]!, nodes[a]!));
    const chain = [...backward.slice(2).reverse(), ...forward];
    const points = chain.map((n) => nodes[n]!);
    let lengthM = 0;
    for (let i = 1; i < points.length; i++) lengthM += Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]);
    runs.push({ points, lengthM });
  });
  return runs;
}

export type VistaFrame = { shape: "square" | "circle"; halfW: number; halfH: number };

export function vistaFrame(model: Pick<CityModel, "sideM" | "widthM" | "heightM" | "frameShape">): VistaFrame {
  const shape = model.frameShape === "circle" ? "circle" : "square";
  const size: FrameGroundSize = { widthM: model.widthM ?? model.sideM, heightM: model.heightM ?? model.sideM };
  const { halfW, halfH } = frameHalfExtents(model.sideM, model.frameShape ?? "square", size);
  return { shape, halfW, halfH };
}

export function distanceToFrame(frame: VistaFrame, o: Pt, d: Pt): number {
  if (frame.shape === "circle") {
    const b = o[0] * d[0] + o[1] * d[1];
    const c = o[0] * o[0] + o[1] * o[1] - frame.halfW * frame.halfW;
    return Math.max(0, -b + Math.sqrt(Math.max(0, b * b - c)));
  }
  const tx = d[0] > 0 ? (frame.halfW - o[0]) / d[0] : d[0] < 0 ? (-frame.halfW - o[0]) / d[0] : Infinity;
  const ty = d[1] > 0 ? (frame.halfH - o[1]) / d[1] : d[1] < 0 ? (-frame.halfH - o[1]) / d[1] : Infinity;
  return Math.max(0, Math.min(tx, ty));
}

function edgesOf(id: number, rings: readonly Pt[][], height: number): Wall[] {
  const walls: Wall[] = [];
  for (const ring of rings) {
    for (let i = 0; i < ring.length - 1; i++) walls.push({ buildingId: id, heightM: height, a: ring[i]!, b: ring[i + 1]!, normal: [0, 0] });
  }
  return walls;
}

export function measureVistas(
  model: Pick<CityModel, "roads" | "buildings" | "areas" | "sideM" | "widthM" | "heightM" | "frameShape">,
  landmarkNames: ReadonlyMap<number, string>,
  minRunM: number = VISTA_MIN_RUN_M,
): VistasResult {
  const runs = straightRuns(model.roads).filter((run) => run.lengthM >= minRunM);
  const buildings: BuildingFeat[] = model.buildings.filter((b) => !b.importedMassingShadowCaster);
  const greens: AreaFeat[] = model.areas.filter((a) => a.kind === "green");
  const walls: Wall[] = [];
  const isPark: boolean[] = [];
  const add = (list: Wall[], park: boolean) => {
    for (const w of list) {
      walls.push(w);
      isPark.push(park);
    }
  };
  for (const b of buildings) add(edgesOf(b.id, [b.ring, ...b.holes], b.height), false);
  for (const a of greens) add(edgesOf(a.id, [a.ring], 0), true);
  const index = indexWalls(walls);
  const frame = vistaFrame(model);
  const vistas: Vista[] = [];
  runs.forEach((run, r) => {
    const ends: [Pt, Pt][] = [
      [run.points[0]!, run.points[run.points.length - 1]!],
      [run.points[run.points.length - 1]!, run.points[0]!],
    ];
    for (const [from, toward] of ends) {
      const len = Math.hypot(toward[0] - from[0], toward[1] - from[1]);
      if (len < 1e-6) continue;
      const dir: Pt = [(toward[0] - from[0]) / len, (toward[1] - from[1]) / len];
      const reach = distanceToFrame(frame, from, dir);
      const hit = wallsAlongRay(index, from, dir, reach, -1).find((h) => h.distM >= len * VISTA_STREET_SHARE);
      if (!hit) {
        vistas.push({ run: r, from, to: [from[0] + dir[0] * reach, from[1] + dir[1] * reach], kind: "leaves", buildingId: null, areaId: null });
        continue;
      }
      const id = walls[hit.wall]!.buildingId;
      if (isPark[hit.wall]) vistas.push({ run: r, from, to: hit.at, kind: "park", buildingId: null, areaId: id });
      else vistas.push({ run: r, from, to: hit.at, kind: landmarkNames.has(id) ? "landmark" : "building", buildingId: id, areaId: null });
    }
  });
  const counts: Record<VistaKind, number> = { landmark: 0, building: 0, park: 0, leaves: 0 };
  const grouped = new Map<string, VistaTerminator>();
  const nameOf = new Map(buildings.map((b) => [b.id, b.overtureName ?? null]));
  for (const v of vistas) {
    counts[v.kind] += 1;
    if (v.kind === "leaves") continue;
    const key = v.kind === "park" ? `a${v.areaId}` : `b${v.buildingId}`;
    const found = grouped.get(key);
    if (found) found.count += 1;
    else {
      const name = v.buildingId !== null ? (landmarkNames.get(v.buildingId) ?? nameOf.get(v.buildingId) ?? null) : null;
      grouped.set(key, { kind: v.kind, buildingId: v.buildingId, areaId: v.areaId, name, count: 1 });
    }
  }
  const top = [...grouped.values()].sort((a, b) => b.count - a.count).slice(0, VISTA_TOP);
  return { runs, vistas, counts, top };
}
