import { offsetMultiPolygon } from "./polygonOffset";
import { clipDifference, clipIntersection, type MultiPolygon, type Polygon } from "./safePolygonClip";
import { openRing, signedArea } from "./geo";
import type { Pt, Ring } from "../types";

export type BlockType = "townhouses" | "perimeter" | "slabs" | "podiumTower";

export const BLOCK_TYPES: BlockType[] = ["townhouses", "perimeter", "slabs", "podiumTower"];

export const BLOCK_TYPE_LABEL: Record<BlockType, string> = {
  townhouses: "Townhouses",
  perimeter: "Perimeter block",
  slabs: "Slab rows",
  podiumTower: "Podium and tower",
};

export type BlockSettings = {
  type: BlockType;
  storeys: number;
  storeyHeightM: number;
  setbackM: number;
  depthM: number;
  gapM: number;
  lotWidthM: number;
  podiumStoreys: number;
};

export type MasterPlanParcel = {
  id: string;
  ring: Ring;
  source: "drawn" | "site";
  settings: BlockSettings;
};

export type ProposedBuilding = {
  ring: Ring;
  holes: Ring[];
  storeys: number;
  heightM: number;
  role: "building" | "podium" | "tower";
};

export type ProposedGreen = { ring: Ring; holes: Ring[] };

export type ParcelStats = {
  parcelAreaM2: number;
  footprintM2: number;
  gfaM2: number;
  coverage: number;
  fsr: number;
};

export type ParcelPlan = {
  parcelId: string;
  buildings: ProposedBuilding[];
  green: ProposedGreen[];
  stats: ParcelStats;
  warning: string | null;
};

export const DEFAULT_BLOCK_SETTINGS: Record<BlockType, BlockSettings> = {
  townhouses: {
    type: "townhouses",
    storeys: 3,
    storeyHeightM: 3,
    setbackM: 3,
    depthM: 10,
    gapM: 14,
    lotWidthM: 6,
    podiumStoreys: 3,
  },
  perimeter: {
    type: "perimeter",
    storeys: 6,
    storeyHeightM: 3,
    setbackM: 3,
    depthM: 14,
    gapM: 8,
    lotWidthM: 6,
    podiumStoreys: 3,
  },
  slabs: {
    type: "slabs",
    storeys: 8,
    storeyHeightM: 3,
    setbackM: 3,
    depthM: 14,
    gapM: 22,
    lotWidthM: 6,
    podiumStoreys: 3,
  },
  podiumTower: {
    type: "podiumTower",
    storeys: 20,
    storeyHeightM: 3,
    setbackM: 3,
    depthM: 25,
    gapM: 25,
    lotWidthM: 6,
    podiumStoreys: 3,
  },
};

export const MAX_PERIMETER_RUN_M = 60;
const MIN_PIECE_FRACTION = 0.6;
const MIN_PIECE_AREA_M2 = 20;
const TOWER_PODIUM_INSET_M = 3;

type Frame = { origin: Pt; ux: Pt; uy: Pt; minX: number; maxX: number; minY: number; maxY: number };

export function closeRing(ring: Pt[]): Ring {
  const open = openRing(ring);
  if (open.length === 0) return [];
  return [...open.map((p) => [p[0], p[1]] as Pt), [open[0]![0], open[0]![1]]];
}

export function ringAreaM2(ring: Pt[]): number {
  return Math.abs(signedArea(openRing(ring)));
}

function polygonAreaM2(polygon: Polygon): number {
  const [outer, ...holes] = polygon;
  if (!outer) return 0;
  let area = ringAreaM2(outer as Pt[]);
  for (const hole of holes) area -= ringAreaM2(hole as Pt[]);
  return Math.max(0, area);
}

function multiAreaM2(multi: MultiPolygon): number {
  return multi.reduce((sum, polygon) => sum + polygonAreaM2(polygon), 0);
}

function alignedFrame(polygon: MultiPolygon): Frame | null {
  const outer = polygon[0]?.[0];
  if (!outer) return null;
  const open = openRing(outer as Pt[]);
  let best = 0;
  let ux: Pt = [1, 0];
  for (let i = 0; i < open.length; i++) {
    const a = open[i]!;
    const b = open[(i + 1) % open.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len > best) {
      best = len;
      ux = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    }
  }
  if (!(best > 0)) return null;
  const uy: Pt = [-ux[1], ux[0]];
  const origin = open[0]!;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const poly of polygon) {
    for (const p of openRing(poly[0] as Pt[])) {
      const dx = p[0] - origin[0];
      const dy = p[1] - origin[1];
      const x = dx * ux[0] + dy * ux[1];
      const y = dx * uy[0] + dy * uy[1];
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX - minX < maxY - minY) {
    const flipped: Frame = {
      origin,
      ux: uy,
      uy: [-ux[0], -ux[1]],
      minX: minY,
      maxX: maxY,
      minY: -maxX,
      maxY: -minX,
    };
    return flipped;
  }
  return { origin, ux, uy, minX, maxX, minY, maxY };
}

function toWorld(frame: Frame, x: number, y: number): Pt {
  return [
    frame.origin[0] + frame.ux[0] * x + frame.uy[0] * y,
    frame.origin[1] + frame.ux[1] * x + frame.uy[1] * y,
  ];
}

function rectPolygon(frame: Frame, x0: number, y0: number, x1: number, y1: number): Polygon {
  return [
    [
      toWorld(frame, x0, y0),
      toWorld(frame, x1, y0),
      toWorld(frame, x1, y1),
      toWorld(frame, x0, y1),
      toWorld(frame, x0, y0),
    ],
  ];
}

function polygonToParts(polygon: Polygon): { ring: Ring; holes: Ring[] } {
  const [outer, ...holes] = polygon;
  return {
    ring: closeRing(outer as Pt[]),
    holes: holes.map((hole) => closeRing(hole as Pt[])),
  };
}

function clipPieces(area: MultiPolygon, rect: Polygon, minArea: number): Polygon[] {
  const pieces = clipIntersection(area, rect);
  return pieces.filter((piece) => polygonAreaM2(piece) >= Math.max(minArea, MIN_PIECE_AREA_M2));
}

function sanitizeSettings(settings: BlockSettings): BlockSettings {
  const clamp = (value: number, lo: number, hi: number, fallback: number) =>
    Number.isFinite(value) ? Math.min(hi, Math.max(lo, value)) : fallback;
  return {
    type: settings.type,
    storeys: Math.round(clamp(settings.storeys, 1, 120, 3)),
    storeyHeightM: clamp(settings.storeyHeightM, 2.4, 6, 3),
    setbackM: clamp(settings.setbackM, 0, 50, 3),
    depthM: clamp(settings.depthM, 4, 60, 12),
    gapM: clamp(settings.gapM, 2, 120, 10),
    lotWidthM: clamp(settings.lotWidthM, 3, 20, 6),
    podiumStoreys: Math.round(clamp(settings.podiumStoreys, 1, 10, 3)),
  };
}

function rows(area: MultiPolygon, frame: Frame, s: BlockSettings, splitM: number | null, gapAlongM: number): Polygon[] {
  const out: Polygon[] = [];
  const width = frame.maxY - frame.minY;
  const count = Math.max(0, Math.floor((width + s.gapM) / (s.depthM + s.gapM)));
  if (count === 0) return out;
  const used = count * s.depthM + (count - 1) * s.gapM;
  const start = frame.minY + (width - used) / 2;
  for (let k = 0; k < count; k++) {
    const y0 = start + k * (s.depthM + s.gapM);
    const y1 = y0 + s.depthM;
    if (splitM == null) {
      out.push(...clipPieces(area, rectPolygon(frame, frame.minX, y0, frame.maxX, y1), s.depthM * s.depthM * MIN_PIECE_FRACTION));
      continue;
    }
    for (let x = frame.minX; x + splitM <= frame.maxX + 1e-6; x += splitM + gapAlongM) {
      out.push(...clipPieces(area, rectPolygon(frame, x, y0, x + splitM, y1), splitM * s.depthM * MIN_PIECE_FRACTION));
    }
  }
  return out;
}

function perimeter(area: MultiPolygon, frame: Frame, s: BlockSettings): { blocks: Polygon[]; court: MultiPolygon } {
  const court = offsetMultiPolygon(area, -s.depthM);
  const band = court.length > 0 ? clipDifference(area, court) : area;
  const cuts: Polygon[] = [];
  const spanX = frame.maxX - frame.minX;
  const spanY = frame.maxY - frame.minY;
  const runsX = Math.max(1, Math.ceil(spanX / MAX_PERIMETER_RUN_M));
  const runsY = Math.max(1, Math.ceil(spanY / MAX_PERIMETER_RUN_M));
  for (let i = 1; i < runsX; i++) {
    const x = frame.minX + (spanX * i) / runsX;
    cuts.push(rectPolygon(frame, x - s.gapM / 2, frame.minY - 1, x + s.gapM / 2, frame.maxY + 1));
  }
  for (let j = 1; j < runsY; j++) {
    const y = frame.minY + (spanY * j) / runsY;
    cuts.push(rectPolygon(frame, frame.minX - 1, y - s.gapM / 2, frame.maxX + 1, y + s.gapM / 2));
  }
  const pieces = cuts.length > 0 ? clipDifference(band, ...cuts) : band;
  const minArea = s.depthM * s.depthM * MIN_PIECE_FRACTION;
  return { blocks: pieces.filter((p) => polygonAreaM2(p) >= Math.max(minArea, MIN_PIECE_AREA_M2)), court };
}

function towers(area: MultiPolygon, frame: Frame, s: BlockSettings): Polygon[] {
  const zone = offsetMultiPolygon(area, -TOWER_PODIUM_INSET_M);
  if (zone.length === 0) return [];
  const zoneArea = multiAreaM2(zone);
  const side = s.depthM;
  const out: Polygon[] = [];
  const spanX = frame.maxX - frame.minX;
  const spanY = frame.maxY - frame.minY;
  const nx = Math.max(0, Math.floor((spanX - 2 * TOWER_PODIUM_INSET_M + s.gapM) / (side + s.gapM)));
  const ny = Math.max(0, Math.floor((spanY - 2 * TOWER_PODIUM_INSET_M + s.gapM) / (side + s.gapM)));
  const x0 = frame.minX + (spanX - (nx * side + (nx - 1) * s.gapM)) / 2;
  const y0 = frame.minY + (spanY - (ny * side + (ny - 1) * s.gapM)) / 2;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const rect = rectPolygon(frame, x0 + i * (side + s.gapM), y0 + j * (side + s.gapM), x0 + i * (side + s.gapM) + side, y0 + j * (side + s.gapM) + side);
      const inside = clipIntersection(zone, rect);
      if (Math.abs(multiAreaM2(inside) - side * side) < side * side * 0.02 && zoneArea > 0) out.push(rect);
    }
  }
  return out;
}

function building(polygon: Polygon, storeys: number, s: BlockSettings, role: ProposedBuilding["role"]): ProposedBuilding {
  return { ...polygonToParts(polygon), storeys, heightM: storeys * s.storeyHeightM, role };
}

function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const cross = (p: Pt, q: Pt, r: Pt) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

export function ringSelfIntersects(ring: Pt[]): boolean {
  const open = openRing(ring);
  const n = open.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsCross(open[i]!, open[(i + 1) % n]!, open[j]!, open[(j + 1) % n]!)) return true;
    }
  }
  return false;
}

function emptyPlan(parcelId: string, parcelAreaM2: number, warning: string): ParcelPlan {
  return {
    parcelId,
    buildings: [],
    green: [],
    stats: { parcelAreaM2, footprintM2: 0, gfaM2: 0, coverage: 0, fsr: 0 },
    warning,
  };
}

export function generateParcelPlan(parcel: MasterPlanParcel): ParcelPlan {
  const s = sanitizeSettings(parcel.settings);
  const outer = closeRing(parcel.ring);
  const parcelAreaM2 = outer.length >= 4 ? ringAreaM2(outer) : 0;
  if (ringSelfIntersects(outer)) {
    return emptyPlan(parcel.id, parcelAreaM2, "Parcel edges cross. Delete it and click the corners in order around the edge.");
  }
  if (parcelAreaM2 < MIN_PIECE_AREA_M2) return emptyPlan(parcel.id, parcelAreaM2, "Parcel is too small.");
  const area = s.setbackM > 0 ? offsetMultiPolygon([[outer]], -s.setbackM) : ([[outer]] as MultiPolygon);
  const frame = alignedFrame(area);
  if (area.length === 0 || !frame) return emptyPlan(parcel.id, parcelAreaM2, "Setback leaves no room to build.");

  const buildings: ProposedBuilding[] = [];
  const green: ProposedGreen[] = [];
  let warning: string | null = null;

  if (s.type === "townhouses") {
    for (const p of rows(area, frame, s, s.lotWidthM, 0)) buildings.push(building(p, s.storeys, s, "building"));
    if (buildings.length > 0) for (const p of clipDifference(area, ...buildings.map((b) => [b.ring, ...b.holes] as Polygon))) green.push(polygonToParts(p));
    if (buildings.length === 0) warning = "Too narrow for a row of townhouses.";
  } else if (s.type === "slabs") {
    for (const p of rows(area, frame, s, null, 0)) buildings.push(building(p, s.storeys, s, "building"));
    if (buildings.length > 0) for (const p of clipDifference(area, ...buildings.map((b) => [b.ring, ...b.holes] as Polygon))) green.push(polygonToParts(p));
    if (buildings.length === 0) warning = "Too narrow for a slab row.";
  } else if (s.type === "perimeter") {
    const { blocks, court } = perimeter(area, frame, s);
    if (court.length === 0 || multiAreaM2(court) < s.depthM * s.depthM) {
      warning = "Too narrow for a perimeter block.";
    } else {
      for (const p of blocks) buildings.push(building(p, s.storeys, s, "building"));
      for (const p of court) green.push(polygonToParts(p));
    }
  } else {
    const podiumStoreys = Math.min(s.podiumStoreys, s.storeys);
    for (const p of area) buildings.push(building(p, podiumStoreys, s, "podium"));
    const placed = towers(area, frame, s);
    for (const p of placed) buildings.push(building(p, s.storeys, s, "tower"));
    if (placed.length === 0) warning = "No room for a tower on this podium.";
  }

  let footprintM2 = 0;
  let gfaM2 = 0;
  for (const b of buildings) {
    const a = polygonAreaM2([b.ring, ...b.holes]);
    if (b.role === "tower") {
      gfaM2 += a * Math.max(0, b.storeys - Math.min(s.podiumStoreys, s.storeys));
    } else {
      footprintM2 += a;
      gfaM2 += a * b.storeys;
    }
  }
  return {
    parcelId: parcel.id,
    buildings,
    green,
    stats: {
      parcelAreaM2,
      footprintM2,
      gfaM2,
      coverage: footprintM2 / parcelAreaM2,
      fsr: gfaM2 / parcelAreaM2,
    },
    warning,
  };
}

export function totalStats(plans: ParcelPlan[]): ParcelStats {
  const parcelAreaM2 = plans.reduce((sum, p) => sum + p.stats.parcelAreaM2, 0);
  const footprintM2 = plans.reduce((sum, p) => sum + p.stats.footprintM2, 0);
  const gfaM2 = plans.reduce((sum, p) => sum + p.stats.gfaM2, 0);
  return {
    parcelAreaM2,
    footprintM2,
    gfaM2,
    coverage: parcelAreaM2 > 0 ? footprintM2 / parcelAreaM2 : 0,
    fsr: parcelAreaM2 > 0 ? gfaM2 / parcelAreaM2 : 0,
  };
}
