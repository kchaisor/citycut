import { clipDifference, type MultiPolygon, type Polygon } from "./safePolygonClip";
import { openRing } from "./geo";
import {
  buildingOnParcel,
  centroidOf,
  layoutParcel,
  planStats,
  polygonAreaM2,
  sanitizeSettings,
  type AutoLayout,
  type BlockSettings,
  type BlockType,
  COURTS,
  type MasterPlanParcel,
  type ParcelPlan,
  type ProposedBuilding,
  type StandardRules,
  type SunCell,
  type SunPathStep,
} from "./masterPlan";
import { sunAtMelbourneLocal, SOLAR_WINTER } from "./solar";
import { pointInRing } from "./useCascade";
import { homeModuleM } from "./masterPlanApartments";
import { nearbyZone, parcelZone, standardRules } from "./masterPlanStandards";
import { segmentDistance } from "./windObstacleModel";
import { courtHeights, isCornerPiece, MASSING, mixRange, mixStoreys, splitBuildings, withStoreyMix } from "./masterPlanMassing";
import type { Pt } from "../types";

export const AUTO_DEFAULTS = {
  slabDepthsM: [12, 15, 18],
  townhouseDepthM: 10,
  perimeterDepthM: 14,
  towerFloorplateM: [35, 25] as [number, number],
  sideGapM: { min: 3, max: 9 },
  streetReachM: 20,
  lowNeighbourM: 12,
  nearNeighbourM: 10,
  nearNeighbourStoreys: 4,
  northStepShare: 0.6,
  sunHoursTarget: 2,
  sunStartHour: 9,
  sunEndHour: 15,
  sunStepMinutes: 30,
  maxSunSamples: 240,
  facadeSpacingM: 6,
  facadeSampleHeightM: 4.5,
  weights: { fit: 0.27, sun: 0.15, facade: 0.23, neighbours: 0.12, apartments: 0.23 },
  playbackTries: 11,
  lowRiseCoverage: 0.5,
};

export type SiteObstacle = { ring: Pt[]; heightM: number };

export type SiteContext = {
  lat: number;
  lon: number;
  roads: Pt[][];
  neighbours: SiteObstacle[];
  zoned?: { ring: Pt[]; zoneCode: string }[];
};

type SunStep = SunPathStep;

const sunCache = new Map<string, SunStep[]>();

export function winterSun(lat: number, lon: number): SunStep[] {
  const key = `${lat.toFixed(3)},${lon.toFixed(3)}`;
  const hit = sunCache.get(key);
  if (hit) return hit;
  const steps: SunStep[] = [];
  const year = new Date().getFullYear();
  for (let m = AUTO_DEFAULTS.sunStartHour * 60; m <= AUTO_DEFAULTS.sunEndHour * 60; m += AUTO_DEFAULTS.sunStepMinutes) {
    const sample = sunAtMelbourneLocal(lat, lon, year, SOLAR_WINTER.month, SOLAR_WINTER.day, Math.floor(m / 60), m % 60);
    if (!sample.aboveHorizon) continue;
    const [x, , z] = sample.direction;
    const h = Math.hypot(x, z) || 1;
    steps.push({ dir: [x / h, -z / h], tanAlt: Math.tan((sample.altitudeDeg * Math.PI) / 180) });
  }
  sunCache.set(key, steps);
  return steps;
}

type Box = { minX: number; minY: number; maxX: number; maxY: number };

export type Obstacle = { ring: Pt[]; heightM: number; box: Box };

export function toObstacle(ring: Pt[], heightM: number): Obstacle {
  const open = openRing(ring);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of open) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { ring: open, heightM, box: { minX, minY, maxX, maxY } };
}

function rayEntry(p: Pt, d: Pt, ring: Pt[]): number | null {
  let best: number | null = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const den = d[0] * ey - d[1] * ex;
    if (Math.abs(den) < 1e-12) continue;
    const ax = a[0] - p[0];
    const ay = a[1] - p[1];
    const t = (ax * ey - ay * ex) / den;
    const u = (ax * d[1] - ay * d[0]) / den;
    if (t > 1e-6 && u >= 0 && u <= 1 && (best === null || t < best)) best = t;
  }
  return best;
}

export function shaded(p: Pt, z: number, step: SunStep, obstacles: Obstacle[], reachM: number): boolean {
  const end: Pt = [p[0] + step.dir[0] * reachM, p[1] + step.dir[1] * reachM];
  const lo = [Math.min(p[0], end[0]), Math.min(p[1], end[1])];
  const hi = [Math.max(p[0], end[0]), Math.max(p[1], end[1])];
  for (const o of obstacles) {
    if (o.heightM <= z) continue;
    if (o.box.maxX < lo[0]! || o.box.minX > hi[0]! || o.box.maxY < lo[1]! || o.box.minY > hi[1]!) continue;
    const t = rayEntry(p, step.dir, o.ring);
    if (t !== null && o.heightM - z > t * step.tanAlt) return true;
  }
  return false;
}


type OpenPatch = { ring: Pt[]; holes: Pt[][]; z: number };

function openPatches(plan: ParcelPlan): OpenPatch[] {
  const patches: OpenPatch[] = plan.green.map((g) => ({ ring: g.ring, holes: g.holes, z: 0 }));
  const towers = plan.buildings.filter((b) => b.role === "tower");
  for (const podium of plan.buildings.filter((b) => b.role === "podium")) {
    const roof = clipDifference([podium.ring, ...podium.holes] as Polygon, ...towers.map((t) => [t.ring, ...t.holes] as Polygon));
    for (const [outer, ...holes] of roof) patches.push({ ring: outer as Pt[], holes: holes as Pt[][], z: podium.heightM + 0.1 });
  }
  return patches;
}

function sampleSpacing(patches: OpenPatch[]): number {
  const area = patches.reduce((sum, g) => sum + polygonAreaM2([g.ring, ...g.holes]), 0);
  return area > 0 ? Math.max(3, Math.sqrt(area / AUTO_DEFAULTS.maxSunSamples)) : 0;
}

export function openSpaceSamples(plan: ParcelPlan, spacingM?: number): { p: Pt; z: number }[] {
  const patches = openPatches(plan);
  const spacing = spacingM ?? sampleSpacing(patches);
  if (spacing <= 0) return [];
  const out: { p: Pt; z: number }[] = [];
  for (const g of patches) {
    const ring = openRing(g.ring);
    const holes = g.holes.map((h) => openRing(h));
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [x, y] of ring) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
    for (let x = minX + spacing / 2; x < maxX; x += spacing) {
      for (let y = minY + spacing / 2; y < maxY; y += spacing) {
        const p: Pt = [x, y];
        if (pointInRing(p, ring) && !holes.some((h) => pointInRing(p, h))) out.push({ p, z: g.z });
      }
    }
  }
  return out;
}


function nearRoad(p: Pt, roads: Pt[][], reach: number): boolean {
  for (const line of roads) {
    for (let i = 0; i + 1 < line.length; i++) if (segmentDistance(p, line[i]!, line[i + 1]!) <= reach) return true;
  }
  return false;
}

export function streetEdges(parcel: MasterPlanParcel, roads: Pt[][]): boolean[] {
  const ring = openRing(parcel.ring);
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return nearRoad(mid, roads, AUTO_DEFAULTS.streetReachM);
  });
}

function edgeStrip(a: Pt, b: Pt, width: number): Polygon {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = (-(b[1] - a[1]) / len) * width;
  const ny = ((b[0] - a[0]) / len) * width;
  return [
    [
      [a[0] + nx, a[1] + ny],
      [b[0] + nx, b[1] + ny],
      [b[0] - nx, b[1] - ny],
      [a[0] - nx, a[1] - ny],
      [a[0] + nx, a[1] + ny],
    ],
  ];
}

function sideGap(gapM: number): number {
  return Math.min(AUTO_DEFAULTS.sideGapM.max, Math.max(AUTO_DEFAULTS.sideGapM.min, gapM / 2));
}

export function streetAxisDeg(parcel: MasterPlanParcel, roads: Pt[][]): number | null {
  const c = centroidOf(parcel.ring);
  let best = Infinity;
  let deg: number | null = null;
  for (const line of roads) {
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i]!;
      const b = line[i + 1]!;
      const d = segmentDistance(c, a, b);
      if (d < best && Math.hypot(b[0] - a[0], b[1] - a[1]) > 5) {
        best = d;
        deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      }
    }
  }
  return best < 200 ? deg : null;
}

function axisVector(deg: number | null): Pt | undefined {
  if (deg === null) return undefined;
  const r = (deg * Math.PI) / 180;
  return [Math.cos(r), Math.sin(r)];
}

export function candidateLayouts(parcel: MasterPlanParcel, ctx: SiteContext): AutoLayout[] {
  const s = sanitizeSettings(parcel.settings);
  const street = streetAxisDeg(parcel, ctx.roads);
  const axes: (number | null)[] = [0, null];
  if (street !== null && Math.abs(((street % 180) + 180) % 180) > 10 && Math.abs((((street % 180) + 180) % 180) - 180) > 10) axes.push(street);
  const base = { towerWidthM: null, towersSouth: false, northStep: false, streetFront: false, neighbourCap: false };
  const out: AutoLayout[] = [];
  const type: BlockType = s.type;
  if (type === "slabs") {
    for (const axisDeg of axes)
      for (const depthM of AUTO_DEFAULTS.slabDepthsM)
        for (const gapM of [s.gapM, s.gapM * 1.4, solarGap(s.storeys * s.storeyHeightM, ctx)])
          for (const neighbourCap of [false, true]) out.push({ ...base, axisDeg, depthM, gapM, neighbourCap });
  } else if (type === "townhouses") {
    for (const axisDeg of axes)
      for (const gapM of [s.gapM, s.gapM * 1.3]) out.push({ ...base, axisDeg, depthM: AUTO_DEFAULTS.townhouseDepthM, gapM });
  } else if (type === "perimeter") {
    for (const axisDeg of axes)
      for (const northStep of [false, true])
        for (const streetFront of [false, true])
          for (const neighbourCap of [false, true])
            out.push({ ...base, axisDeg, depthM: AUTO_DEFAULTS.perimeterDepthM, gapM: s.gapM, northStep, streetFront, neighbourCap });
    for (const axisDeg of axes)
      for (const courts of ["lane", "open", "both"] as const)
        for (const neighbourCap of [false, true])
          out.push({ ...base, axisDeg, depthM: AUTO_DEFAULTS.perimeterDepthM, gapM: s.gapM, courts, neighbourCap });
  } else {
    const [long, short] = AUTO_DEFAULTS.towerFloorplateM;
    for (const axisDeg of axes)
      for (const towersSouth of [false, true]) {
        out.push({ ...base, axisDeg, depthM: long, gapM: s.gapM, towerWidthM: short, towersSouth });
        out.push({ ...base, axisDeg, depthM: s.depthM, gapM: s.gapM, towerWidthM: null, towersSouth });
      }
  }
  return out;
}

export function steppedStoreys(storeys: number): { north: number; south: number } {
  const north = Math.max(2, Math.round(storeys * AUTO_DEFAULTS.northStepShare));
  return { north, south: storeys + (storeys - north) };
}

function solarGap(heightM: number, ctx: SiteContext): number {
  const steps = winterSun(ctx.lat, ctx.lon);
  const noon = steps.reduce((best, step) => Math.max(best, step.tanAlt), 0);
  const rise = Math.max(0, heightM - AUTO_DEFAULTS.facadeSampleHeightM);
  return noon > 0 ? Math.round(rise / noon) + 2 : heightM;
}

export function ruledSettings(s: BlockSettings, rules: StandardRules | null | undefined): Partial<BlockSettings> {
  if (!rules) return {};
  return {
    storeys: rules.maxStoreys !== null ? Math.min(s.storeys, rules.maxStoreys) : s.storeys,
    setbackM: Math.max(s.setbackM, rules.sideM),
    gapM: rules.separationM !== null ? Math.max(s.gapM, rules.separationM) : s.gapM,
  };
}

function southFacingEdges(ring: Pt[]): boolean[] {
  const ccw = ring.reduce((sum, p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    return sum + (p[0] * q[1] - q[0] * p[1]);
  }, 0) > 0;
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const ny = (ccw ? -(b[0] - a[0]) : b[0] - a[0]) / len;
    return ny < -0.7;
  });
}

function streetFrontageM(parcel: MasterPlanParcel, roads: Pt[][]): number {
  const ring = openRing(parcel.ring);
  return streetEdges(parcel, roads).reduce((sum, street, i) => {
    if (!street) return sum;
    const b = ring[(i + 1) % ring.length]!;
    return sum + Math.hypot(b[0] - ring[i]![0], b[1] - ring[i]![1]);
  }, 0);
}

function withStoreys(b: ProposedBuilding, storeys: number, storeyHeightM: number): ProposedBuilding {
  return { ...b, storeys, heightM: storeys * storeyHeightM };
}

const lowCache = new WeakMap<SiteContext, WeakMap<Pt[], Pt[][]>>();

function lowNeighbours(parcel: MasterPlanParcel, ctx: SiteContext): Pt[][] {
  const byLot = lowCache.get(ctx) ?? new WeakMap<Pt[], Pt[][]>();
  lowCache.set(ctx, byLot);
  const hit = byLot.get(parcel.ring);
  if (hit) return hit;
  const lot = toObstacle(parcel.ring, 0).box;
  const reach = AUTO_DEFAULTS.nearNeighbourM;
  const out = ctx.neighbours
    .filter((n) => n.heightM < AUTO_DEFAULTS.lowNeighbourM)
    .filter((n) => {
      const b = toObstacle(n.ring, 0).box;
      return b.minX <= lot.maxX + reach && b.maxX >= lot.minX - reach && b.minY <= lot.maxY + reach && b.maxY >= lot.minY - reach;
    })
    .filter((n) => !buildingOnParcel(n.ring, parcel.ring))
    .map((n) => openRing(n.ring));
  byLot.set(parcel.ring, out);
  return out;
}

export function applyLayout(parcel: MasterPlanParcel, layout: AutoLayout, ctx: SiteContext | null): ParcelPlan {
  const rules = layout.rules ?? null;
  const s = { ...sanitizeSettings(parcel.settings), ...ruledSettings(sanitizeSettings(parcel.settings), rules) };
  const gapM = rules?.separationM != null ? Math.max(layout.gapM, rules.separationM) : layout.gapM;
  const settings = { ...s, depthM: layout.depthM, gapM };
  const p: MasterPlanParcel = { ...parcel, settings };
  const allStreets = ctx ? streetEdges(parcel, ctx.roads) : null;
  const streets = layout.streetFront ? allStreets : null;
  const ring = openRing(parcel.ring);
  const south = southFacingEdges(ring);
  const strips: Polygon[] = [];
  if (streets && streets.some(Boolean) && streets.some((x) => !x))
    ring.forEach((a, i) => {
      if (!streets[i]) strips.push(edgeStrip(a, ring[(i + 1) % ring.length]!, s.setbackM + sideGap(gapM)));
    });
  if (rules)
    ring.forEach((a, i) => {
      const need = allStreets?.[i] ? rules.frontM : south[i] ? rules.southM : rules.sideM;
      if (need > s.setbackM) strips.push(edgeStrip(a, ring[(i + 1) % ring.length]!, need));
    });
  const shapeArea = strips.length > 0 ? (area: MultiPolygon) => clipDifference(area, ...strips) : undefined;
  const plan = layoutParcel(p, {
    axis: axisVector(layout.axisDeg),
    shapeArea,
    towerWidthM: layout.towerWidthM ?? undefined,
    towersSouth: layout.towersSouth,
    courts: s.type === "perimeter" ? layout.courts ?? null : null,
  });
  if (plan.buildings.length === 0) return { ...plan, layout };
  const courts = s.type === "perimeter" && layout.courts ? layout.courts : null;
  const plainFootprint = courts
    ? layoutParcel(p, { axis: axisVector(layout.axisDeg), shapeArea }).stats.footprintM2
    : 0;
  let buildings = plan.buildings;
  let green = plan.green;
  let storeys = s.storeys;
  if (layout.breakM && (s.type === "slabs" || s.type === "perimeter")) {
    const before = plan.stats.footprintM2;
    const split = splitBuildings(buildings, layout.breakM, homeModuleM(s, layout.depthM));
    buildings = split.buildings;
    green = [...green, ...split.gaps];
    const after = planStats(buildings, plan.stats.parcelAreaM2, s.podiumStoreys).footprintM2;
    const lift = after > 0 && !layout.northStep ? Math.ceil(storeys * (before / after) - storeys - 1e-6) : 0;
    storeys = rules?.maxStoreys != null ? Math.min(rules.maxStoreys, storeys + lift) : storeys + lift;
    if (storeys !== s.storeys) buildings = buildings.map((b) => withStoreys(b, storeys, s.storeyHeightM));
  }
  if (layout.northStep && s.type === "perimeter") {
    const c = centroidOf(parcel.ring);
    const ys = buildings.map((b) => centroidOf(b.ring)[1]);
    const maxY = Math.max(...ys);
    const minY = Math.min(...ys);
    const { north, south } = steppedStoreys(s.storeys);
    buildings = buildings.map((b, i) => {
      if (ys[i]! > c[1] + (maxY - c[1]) * 0.5) return withStoreys(b, north, s.storeyHeightM);
      if (ys[i]! < c[1] - (c[1] - minY) * 0.5) return withStoreys(b, south, s.storeyHeightM);
      return b;
    });
  }
  if (courts) {
    const lift = plan.stats.footprintM2 > 0 ? Math.max(0, Math.ceil(storeys * (plainFootprint / plan.stats.footprintM2) - storeys - 1e-6)) : 0;
    storeys = rules?.maxStoreys != null ? Math.min(rules.maxStoreys, storeys + lift) : storeys + lift;
    buildings = courtHeights(buildings, storeys, rules?.maxStoreys ?? null, s.storeyHeightM);
  }
  if (layout.storeyMix) buildings = withStoreyMix(buildings, layout.storeyMix, s.storeyHeightM);
  else if (layout.heights && layout.heights !== "even" && s.type !== "townhouses" && !layout.northStep && !courts)
    buildings = withStoreyMix(buildings, mixStoreys(buildings, storeys, layout.heights, rules?.maxStoreys ?? null), s.storeyHeightM);
  if (layout.neighbourCap && ctx && s.type !== "townhouses") {
    const low = lowNeighbours(parcel, ctx);
    buildings = buildings.map((b) => {
      if (b.role === "podium") return b;
      const near = low.some((n) =>
        openRing(b.ring).some((p) => n.some((q, i) => segmentDistance(p, q, n[(i + 1) % n.length]!) <= AUTO_DEFAULTS.nearNeighbourM)),
      );
      return near && b.storeys > AUTO_DEFAULTS.nearNeighbourStoreys ? withStoreys(b, AUTO_DEFAULTS.nearNeighbourStoreys, s.storeyHeightM) : b;
    });
  }
  const cap = rules?.maxStoreys ?? null;
  if (cap !== null) buildings = buildings.map((b) => (b.role !== "podium" && b.storeys > cap ? withStoreys(b, cap, s.storeyHeightM) : b));
  return { ...plan, buildings, green, stats: planStats(buildings, plan.stats.parcelAreaM2, s.podiumStoreys), layout };
}


function facadeSamples(plan: ParcelPlan): { p: Pt; n: Pt; z: number }[] {
  const out: { p: Pt; n: Pt; z: number }[] = [];
  for (const b of plan.buildings) {
    if (b.role === "podium") continue;
    const ring = openRing(b.ring);
    const ccw = ring.reduce((sum, p, i) => {
      const q = ring[(i + 1) % ring.length]!;
      return sum + (p[0] * q[1] - q[0] * p[1]);
    }, 0) > 0;
    const z = Math.min(b.heightM - 0.5, AUTO_DEFAULTS.facadeSampleHeightM);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!;
      const c = ring[(i + 1) % ring.length]!;
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < 2) continue;
      const n: Pt = ccw ? [(c[1] - a[1]) / len, -(c[0] - a[0]) / len] : [-(c[1] - a[1]) / len, (c[0] - a[0]) / len];
      const count = Math.max(1, Math.round(len / AUTO_DEFAULTS.facadeSpacingM));
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count;
        out.push({ p: [a[0] + (c[0] - a[0]) * t + n[0] * 0.3, a[1] + (c[1] - a[1]) * t + n[1] * 0.3], n, z });
      }
    }
  }
  return out;
}

export function localObstacles(parcel: MasterPlanParcel, ctx: SiteContext): Obstacle[] {
  const c = centroidOf(parcel.ring);
  const out: Obstacle[] = [];
  for (const n of ctx.neighbours) {
    const nc = centroidOf(n.ring);
    if (Math.hypot(nc[0] - c[0], nc[1] - c[1]) >= 250 || buildingOnParcel(n.ring, parcel.ring)) continue;
    out.push(toObstacle(n.ring, n.heightM));
  }
  return out;
}

const blockerCache = new WeakMap<Obstacle[], Map<string, Obstacle[]>>();

export function blockersFor(plan: ParcelPlan, ctx: SiteContext, local: Obstacle[], lot: Pt[]): Obstacle[] {
  const steps = winterSun(ctx.lat, ctx.lon);
  const lowest = steps.reduce((least, step) => Math.min(least, step.tanAlt), Infinity);
  const key = plan.parcelId;
  const byLot = blockerCache.get(local) ?? new Map<string, Obstacle[]>();
  blockerCache.set(local, byLot);
  const hit = byLot.get(key);
  if (hit) return hit;
  const box = toObstacle(lot, 0).box;
  const out = local.filter((o) => {
    const dx = Math.max(0, box.minX - o.box.maxX, o.box.minX - box.maxX);
    const dy = Math.max(0, box.minY - o.box.maxY, o.box.minY - box.maxY);
    return Math.hypot(dx, dy) * lowest <= o.heightM;
  });
  byLot.set(key, out);
  return out;
}

export function sunScores(plan: ParcelPlan, ctx: SiteContext, local: Obstacle[], blockers: Obstacle[] = local): { sun: number; facade: number; neighbours: number } {
  const steps = winterSun(ctx.lat, ctx.lon);
  if (steps.length === 0) return { sun: 0, facade: 0, neighbours: 1 };
  const stepHours = AUTO_DEFAULTS.sunStepMinutes / 60;
  const proposed = plan.buildings.map((b) => toObstacle(b.ring, b.heightM));
  const c = centroidOf(plan.buildings[0]!.ring);
  const all = [...proposed, ...blockers];
  const samples = openSpaceSamples(plan);
  let sunny = 0;
  for (const { p, z } of samples) {
    let hours = 0;
    for (const step of steps) if (!shaded(p, z, step, all, 300)) hours += stepHours;
    if (hours >= AUTO_DEFAULTS.sunHoursTarget) sunny++;
  }
  const sun = samples.length > 0 ? sunny / samples.length : 0;
  const faces = facadeSamples(plan);
  let litFaces = 0;
  for (const f of faces) {
    let hours = 0;
    for (const step of steps) {
      if (step.dir[0] * f.n[0] + step.dir[1] * f.n[1] <= 0.05) continue;
      if (!shaded(f.p, f.z, step, all, 300)) hours += stepHours;
    }
    if (hours >= AUTO_DEFAULTS.sunHoursTarget) litFaces++;
  }
  const facade = faces.length > 0 ? litFaces / faces.length : 0;
  const nearby = local.filter((o) => Math.hypot(o.box.minX - c[0], o.box.minY - c[1]) < 120).slice(0, 80);
  let lost = 0;
  let total = 0;
  for (const o of nearby) {
    const p = centroidOf(o.ring);
    for (const step of steps) {
      total++;
      if (shaded(p, o.heightM, step, proposed, 300)) lost++;
    }
  }
  return { sun, facade, neighbours: total > 0 ? 1 - lost / total : 1 };
}

export const SUN_GLOW_CELL_M = 3;

export function sunCells(plan: ParcelPlan, ctx: SiteContext, local: Obstacle[]): SunCell[] {
  const steps = winterSun(ctx.lat, ctx.lon);
  const all = [...plan.buildings.map((b) => toObstacle(b.ring, b.heightM)), ...local];
  const stepHours = AUTO_DEFAULTS.sunStepMinutes / 60;
  return openSpaceSamples(plan, SUN_GLOW_CELL_M).map(({ p, z }) => {
    let hours = 0;
    for (const step of steps) if (!shaded(p, z, step, all, 300)) hours += stepHours;
    return [p[0], p[1], z, hours];
  });
}

function shadeByBuilding(plan: ParcelPlan, ctx: SiteContext): number[] {
  const steps = winterSun(ctx.lat, ctx.lon);
  const samples = openSpaceSamples(plan);
  return plan.buildings.map((b) => {
    if (b.role === "podium") return 0;
    const one = [toObstacle(b.ring, b.heightM)];
    let n = 0;
    for (const { p, z } of samples) for (const step of steps) if (shaded(p, z, step, one, 300)) n++;
    return n;
  });
}

export function tunedMix(plan: ParcelPlan, ctx: SiteContext, storeys: number, cap: number | null): number[] | null {
  const shade = shadeByBuilding(plan, ctx);
  const idx = plan.buildings.map((b, i) => (b.role === "podium" ? -1 : i)).filter((i) => i >= 0);
  if (idx.length < 2) return null;
  const d = Math.max(1, Math.round(storeys * MASSING.varyShare));
  const top = cap ?? mixRange(storeys, "stepped").high;
  const floor = Math.max(1, ...plan.buildings.filter((b) => b.role === "podium").map((b) => b.storeys + 1));
  const worst = idx.reduce((a, b) => (shade[b]! > shade[a]! ? b : a));
  const least = idx.filter((i) => i !== worst).reduce((a, b) => (shade[b]! < shade[a]! ? b : a));
  const mix = plan.buildings.map((b) => b.storeys);
  const down = Math.min(d, mix[worst]! - floor);
  const up = Math.min(down, top - mix[least]!);
  if (down <= 0 || up <= 0 || shade[worst] === shade[least]) return null;
  mix[worst] = mix[worst]! - down;
  mix[least] = mix[least]! + up;
  return mix;
}

function heightWords(plan: ParcelPlan, layout: AutoLayout): string | null {
  const towers = plan.buildings.filter((b) => b.role !== "podium");
  const parts: string[] = [];
  const levels = towers.map((b) => b.storeys);
  const [lo, hi] = [Math.min(...levels), Math.max(...levels)];
  if (layout.courts) {
    const shape =
      layout.courts === "lane"
        ? `two U-shaped courtyards with a ${COURTS.laneM} m lane`
        : layout.courts === "both"
          ? `two U-shaped courtyards open to the north, with a ${COURTS.laneM} m lane between`
          : "a U-shaped courtyard open to the north";
    const corner = Math.max(...towers.filter(isCornerPiece).map((b) => b.storeys), 0);
    const plain = towers.filter((b) => !isCornerPiece(b)).map((b) => b.storeys);
    const [pl, ph] = plain.length > 0 ? [Math.min(...plain), Math.max(...plain)] : [lo, hi];
    return `${shape}; ${towers.length} joined segments step from ${pl} storeys on the north to ${ph} on the south${corner > ph ? `, corners ${corner}` : ""}`;
  }
  if (layout.breakM) parts.push(`split into ${towers.length} buildings`);
  if (layout.heights && layout.heights !== "even" && !layout.northStep && hi > lo) {
    if (layout.heights === "stepped") parts.push(`stepped from ${lo} storeys in the north to ${hi} in the south`);
    else if (layout.heights === "varied") parts.push(`heights alternate between ${lo} and ${hi} storeys`);
    else parts.push(`heights tuned for sun, ${lo} to ${hi} storeys`);
  }
  return parts.length > 0 ? parts.join(", ") : null;
}

function axisWords(layout: AutoLayout, type: BlockType, street: boolean): string {
  const [things, run, follow] =
    type === "townhouses"
      ? ["Rows", "run", "follow"]
      : type === "podiumTower"
        ? ["Towers", "run", "follow"]
        : type === "perimeter"
          ? ["The block", "runs", "follows"]
          : ["Bars", "run", "follow"];
  if (layout.axisDeg === 0) return `${things} ${run} ${type === "podiumTower" ? "long side " : ""}east–west for north light`;
  if (street) return `${things} ${follow} the street grid`;
  return `${things} ${follow} the parcel's long edge`;
}

export function autoNote(scored: { layout: AutoLayout; sunShare: number; plan: ParcelPlan }, type: BlockType, storeys: number, streetAxis: boolean): string {
  const { layout } = scored;
  const parts = [axisWords(layout, type, streetAxis && layout.axisDeg !== 0 && layout.axisDeg !== null)];
  const massing = heightWords(scored.plan, layout);
  if (massing) parts.push(massing);
  if (layout.northStep) {
    const { north, south } = steppedStoreys(storeys);
    parts.push(`north wing steps down to ${north} storeys and the south wing rises to ${south}`);
  }
  if (layout.streetFront) parts.push("built to the street edges");
  if (layout.towersSouth) parts.push("towers sit to the south");
  if (layout.neighbourCap) parts.push("steps down beside low neighbours");
  const pct = Math.round(scored.sunShare * 100);
  return `${parts.join("; ")}. ${pct}% of the open space gets ${AUTO_DEFAULTS.sunHoursTarget} h+ of sun on 21 June.`;
}

export function tryLabel(layout: AutoLayout, type: BlockType): string {
  const axis =
    layout.axisDeg === 0 ? "east–west" : layout.axisDeg === null ? "along the long edge" : `turned ${Math.round(((layout.axisDeg % 180) + 180) % 180)}°`;
  const parts = [axis];
  if (type === "slabs" || type === "townhouses") parts.push(`${Math.round(layout.depthM)} m deep`, `${Math.round(layout.gapM)} m gap`);
  if (layout.northStep) parts.push("stepped");
  if (layout.breakM) parts.push("split");
  if (layout.courts) parts.push(layout.courts === "lane" ? "two courtyards" : layout.courts === "both" ? "two courtyards open north" : "open to the north");
  if (layout.heights && layout.heights !== "even" && !layout.northStep)
    parts.push(layout.heights === "stepped" ? "rising to the south" : layout.heights === "varied" ? "mixed heights" : "sun-tuned heights");
  if (layout.streetFront) parts.push("street edges");
  if (layout.towersSouth) parts.push("towers south");
  if (layout.neighbourCap) parts.push("lower by neighbours");
  return parts.join(", ");
}

type LotFacts = { zone: string | null; nearby: boolean; site: { areaM2: number; frontageM: number } };

const lotFactsCache = new WeakMap<SiteContext, WeakMap<Pt[], LotFacts>>();

function lotFacts(parcel: MasterPlanParcel, ctx: SiteContext): LotFacts {
  const byLot = lotFactsCache.get(ctx) ?? new WeakMap<Pt[], LotFacts>();
  lotFactsCache.set(ctx, byLot);
  const hit = byLot.get(parcel.ring);
  if (hit) return hit;
  const own = parcelZone(parcel.ring, ctx.zoned ?? []);
  const zone = own ?? nearbyZone(parcel.ring, ctx.zoned ?? []);
  const facts = { zone, nearby: own === null && zone !== null, site: { areaM2: polygonAreaM2([parcel.ring]), frontageM: streetFrontageM(parcel, ctx.roads) } };
  byLot.set(parcel.ring, facts);
  return facts;
}

export function parcelRules(parcel: MasterPlanParcel, ctx: SiteContext): { zone: string | null; rules: StandardRules | null; nearby: boolean } {
  const s = sanitizeSettings(parcel.settings);
  const { zone, nearby, site } = lotFacts(parcel, ctx);
  return { zone, rules: standardRules(zone, s.storeys, s.storeyHeightM, site), nearby };
}

export function lowRise(plan: ParcelPlan): number {
  const tallest = Math.max(1, ...plan.buildings.map((b) => b.storeys));
  return Math.min(1, plan.stats.fsr / AUTO_DEFAULTS.lowRiseCoverage / tallest);
}
