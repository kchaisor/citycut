import type { BuildingFeat, ModelRegion, Pt, Ring } from "../types";
import { buildingExtrusionParts } from "./buildingParts";
import { pointInRing } from "./useCascade";

export const WALL_MIN_M = 2;
export const WALL_SAMPLE_M = 3;
export const GAP_REACH_M = 40;
export const FACING_MAX_DEG = 30;
export const STOREY_M = 3;
export const VIC_OVERLOOK_M = 9;
export const GAP_BAND_EDGES_M = [9, 12, 18, 24] as const;
export const GAP_LABELLED = 10;
export const PARTY_WALL_M = 2;

const NUDGE_M = 0.05;
const CELL_M = 20;

export type GapStandard = "vic" | "adg";

export type Wall = {
  buildingId: number;
  heightM: number;
  part?: number;
  baseM?: number;
  a: Pt;
  b: Pt;
  normal: Pt;
};

export type WallPiece = {
  wall: number;
  a: Pt;
  b: Pt;
  mid: Pt;
  lengthM: number;
};

export type GapPiece = WallPiece & {
  gapM: number | null;
  hit: Pt | null;
  oppositeBuildingId: number | null;
  oppositeWall: number | null;
  requiredM: number | null;
  below: boolean;
  party: boolean;
};

export type GapBand = { label: string; fromM: number; toM: number; lengthM: number };

export type WindowGapsResult = {
  standard: GapStandard;
  walls: Wall[];
  pieces: GapPiece[];
  bands: GapBand[];
  openLengthM: number;
  partyLengthM: number;
  facingLengthM: number;
  belowLengthM: number;
  belowShare: number;
  shortest: GapPiece | null;
  labelled: GapPiece[];
};

function openRing(ring: Ring): Ring {
  if (ring.length < 2) return ring;
  const first = ring[0]!;
  const last = ring[ring.length - 1]!;
  return first[0] === last[0] && first[1] === last[1] ? ring.slice(0, -1) : ring;
}

function insideSolid(p: Pt, ring: Ring, holes: Ring[]): boolean {
  if (!pointInRing(p, ring)) return false;
  return !holes.some((hole) => pointInRing(p, hole));
}

export function buildingWalls(buildings: readonly BuildingFeat[], byPart = false): Wall[] {
  const walls: Wall[] = [];
  for (const building of buildings) {
    const parts = byPart
      ? buildingExtrusionParts(building)
      : [{ ring: building.ring, holes: building.holes, height: building.height, base: 0 }];
    parts.forEach((part, partIndex) => {
      for (const ring of [part.ring, ...part.holes]) {
        const pts = openRing(ring);
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i]!;
          const b = pts[(i + 1) % pts.length]!;
          const dx = b[0] - a[0];
          const dy = b[1] - a[1];
          const len = Math.hypot(dx, dy);
          if (len < WALL_MIN_M) continue;
          let normal: Pt = [dy / len, -dx / len];
          const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          if (insideSolid([mid[0] + normal[0] * NUDGE_M, mid[1] + normal[1] * NUDGE_M], part.ring, part.holes)) {
            normal = [-normal[0], -normal[1]];
          }
          walls.push({ buildingId: building.id, heightM: part.height, part: partIndex, baseM: part.base, a, b, normal });
        }
      }
    });
  }
  return walls;
}

export function wallPieces(walls: readonly Wall[], stepM = WALL_SAMPLE_M): WallPiece[] {
  const pieces: WallPiece[] = [];
  walls.forEach((wall, index) => {
    const len = Math.hypot(wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]);
    const count = Math.max(1, Math.round(len / stepM));
    for (let k = 0; k < count; k++) {
      const t0 = k / count;
      const t1 = (k + 1) / count;
      const at = (t: number): Pt => [wall.a[0] + (wall.b[0] - wall.a[0]) * t, wall.a[1] + (wall.b[1] - wall.a[1]) * t];
      pieces.push({ wall: index, a: at(t0), b: at(t1), mid: at((t0 + t1) / 2), lengthM: len / count });
    }
  });
  return pieces;
}

export type WallIndex = { walls: readonly Wall[]; cells: Map<string, number[]> };

function cellKey(cx: number, cy: number): string {
  return `${cx},${cy}`;
}

export function indexWalls(walls: readonly Wall[]): WallIndex {
  const cells = new Map<string, number[]>();
  walls.forEach((wall, index) => {
    const x0 = Math.floor(Math.min(wall.a[0], wall.b[0]) / CELL_M);
    const x1 = Math.floor(Math.max(wall.a[0], wall.b[0]) / CELL_M);
    const y0 = Math.floor(Math.min(wall.a[1], wall.b[1]) / CELL_M);
    const y1 = Math.floor(Math.max(wall.a[1], wall.b[1]) / CELL_M);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const key = cellKey(cx, cy);
        const list = cells.get(key);
        if (list) list.push(index);
        else cells.set(key, [index]);
      }
    }
  });
  return { walls, cells };
}

export type RayHit = { wall: number; distM: number; at: Pt };

export function wallsAlongRay(index: WallIndex, origin: Pt, dir: Pt, reachM: number, skipWall: number): RayHit[] {
  const end: Pt = [origin[0] + dir[0] * reachM, origin[1] + dir[1] * reachM];
  const x0 = Math.floor(Math.min(origin[0], end[0]) / CELL_M);
  const x1 = Math.floor(Math.max(origin[0], end[0]) / CELL_M);
  const y0 = Math.floor(Math.min(origin[1], end[1]) / CELL_M);
  const y1 = Math.floor(Math.max(origin[1], end[1]) / CELL_M);
  const seen = new Set<number>();
  const hits: RayHit[] = [];
  for (let cx = x0; cx <= x1; cx++) {
    for (let cy = y0; cy <= y1; cy++) {
      for (const w of index.cells.get(cellKey(cx, cy)) ?? []) {
        if (w === skipWall || seen.has(w)) continue;
        seen.add(w);
        const wall = index.walls[w]!;
        const ex = wall.b[0] - wall.a[0];
        const ey = wall.b[1] - wall.a[1];
        const denom = dir[0] * ey - dir[1] * ex;
        if (Math.abs(denom) < 1e-9) continue;
        const ox = wall.a[0] - origin[0];
        const oy = wall.a[1] - origin[1];
        const t = (ox * ey - oy * ex) / denom;
        const u = (ox * dir[1] - oy * dir[0]) / denom;
        if (t <= 0 || t > reachM || u < 0 || u > 1) continue;
        hits.push({ wall: w, distM: t, at: [origin[0] + dir[0] * t, origin[1] + dir[1] * t] });
      }
    }
  }
  return hits.sort((p, q) => p.distM - q.distM);
}

export function storeys(heightM: number): number {
  return Math.max(1, Math.round(heightM / STOREY_M));
}

export function adgRequiredM(tallerHeightM: number): number {
  const n = storeys(tallerHeightM);
  if (n <= 4) return 12;
  if (n <= 8) return 18;
  return 24;
}

export function defaultGapStandard(region: ModelRegion | null | undefined): GapStandard {
  return region === "nsw" ? "adg" : "vic";
}

function bandsFor(standard: GapStandard): GapBand[] {
  if (standard === "adg") {
    return [
      { label: "Below guide", fromM: 0, toM: 0, lengthM: 0 },
      { label: "Meets guide", fromM: 0, toM: GAP_REACH_M, lengthM: 0 },
    ];
  }
  const edges = [0, ...GAP_BAND_EDGES_M, GAP_REACH_M];
  return edges.slice(0, -1).map((fromM, i) => {
    const toM = edges[i + 1]!;
    const label = i === 0 ? `Under ${toM} m` : i === edges.length - 2 ? `Over ${fromM} m` : `${fromM}–${toM} m`;
    return { label, fromM, toM, lengthM: 0 };
  });
}

export function gapBandIndex(piece: Pick<GapPiece, "gapM" | "below">, standard: GapStandard): number | null {
  if (piece.gapM === null) return null;
  if (standard === "adg") return piece.below ? 0 : 1;
  const edge = GAP_BAND_EDGES_M.findIndex((m) => piece.gapM! < m);
  return edge === -1 ? GAP_BAND_EDGES_M.length : edge;
}

export function measureWindowGaps(buildings: readonly BuildingFeat[], standard: GapStandard): WindowGapsResult {
  const walls = buildingWalls(buildings);
  const index = indexWalls(walls);
  const minDot = Math.cos((FACING_MAX_DEG * Math.PI) / 180);
  const pieces: GapPiece[] = wallPieces(walls).map((piece) => {
    const wall = walls[piece.wall]!;
    const origin: Pt = [piece.mid[0] + wall.normal[0] * NUDGE_M, piece.mid[1] + wall.normal[1] * NUDGE_M];
    const first = wallsAlongRay(index, origin, wall.normal, GAP_REACH_M, piece.wall)[0];
    const facing = first && -(walls[first.wall]!.normal[0] * wall.normal[0] + walls[first.wall]!.normal[1] * wall.normal[1]) >= minDot;
    const party = Boolean(first && first.distM + NUDGE_M < PARTY_WALL_M);
    if (!first || !facing || party) {
      return { ...piece, gapM: null, hit: null, oppositeBuildingId: null, oppositeWall: null, requiredM: null, below: false, party };
    }
    const opposite = walls[first.wall]!;
    const gapM = first.distM + NUDGE_M;
    const requiredM = standard === "adg" ? adgRequiredM(Math.max(wall.heightM, opposite.heightM)) : VIC_OVERLOOK_M;
    return { ...piece, gapM, hit: first.at, oppositeBuildingId: opposite.buildingId, oppositeWall: first.wall, requiredM, below: gapM < requiredM, party: false };
  });
  const bands = bandsFor(standard);
  let openLengthM = 0;
  let partyLengthM = 0;
  let facingLengthM = 0;
  let belowLengthM = 0;
  let shortest: GapPiece | null = null;
  for (const piece of pieces) {
    const band = gapBandIndex(piece, standard);
    if (band === null) {
      if (piece.party) partyLengthM += piece.lengthM;
      else openLengthM += piece.lengthM;
      continue;
    }
    bands[band]!.lengthM += piece.lengthM;
    facingLengthM += piece.lengthM;
    if (piece.below) belowLengthM += piece.lengthM;
    if (!shortest || piece.gapM! < shortest.gapM!) shortest = piece;
  }
  const labelled = pickLabelled(pieces);
  return {
    standard,
    walls,
    pieces,
    bands,
    openLengthM,
    partyLengthM,
    facingLengthM,
    belowLengthM,
    belowShare: facingLengthM > 0 ? belowLengthM / facingLengthM : 0,
    shortest,
    labelled,
  };
}

function pickLabelled(pieces: readonly GapPiece[]): GapPiece[] {
  const facing = pieces.filter((p) => p.gapM !== null).sort((p, q) => p.gapM! - q.gapM!);
  const picked: GapPiece[] = [];
  const pairs = new Set<string>();
  for (const piece of facing) {
    const a = Math.min(piece.wall, piece.oppositeWall!);
    const b = Math.max(piece.wall, piece.oppositeWall!);
    const key = `${a}:${b}`;
    if (pairs.has(key)) continue;
    pairs.add(key);
    picked.push(piece);
    if (picked.length >= GAP_LABELLED) break;
  }
  return picked;
}

function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t));
}

export function nearestPiece(pieces: readonly WallPiece[], at: Pt, reachM: number): number | null {
  let best: number | null = null;
  let bestD = reachM;
  pieces.forEach((piece, index) => {
    const d = distToSegment(at, piece.a, piece.b);
    if (d <= bestD) {
      bestD = d;
      best = index;
    }
  });
  return best;
}

export function formatWallLength(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;
}
