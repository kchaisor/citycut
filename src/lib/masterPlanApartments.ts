import { clipIntersectionRaw } from "./safePolygonClip";
import { openRing } from "./geo";
import { offsetMultiPolygon } from "./polygonOffset";
import { pointInRing } from "./useCascade";
import { closeRing, polygonAreaM2, type BlockSettings, type HomeMix, type ProposedBuilding } from "./masterPlan";
import { CORE_RULES, homesPerLift, liftCoreLengthM, placeCores } from "./masterPlanCores";
import { blockFrame } from "./masterPlanEdit";
import type { Pt, Ring } from "../types";

export const HOME_TYPES = ["Studio", "1-bed", "2-bed", "3-bed"] as const;

export const APARTMENTS = {
  guesses: true,
  sizesM2: [37, 50, 70, 90],
  shares: [0.1, 0.4, 0.4, 0.1],
  bedrooms: [0, 1, 2, 3],
  livingWidthM: [3.3, 3.3, 3.6, 3.6],
  bedroomWidthM: 3,
  wallM: 0.2,
  doubleLoadedFromM: 12.5,
  singleLoadedFromM: 7,
  corridorM: 1.5,
  maxHomeDepthM: 10,
  doorZoneM: 1,
  maxLiftsPerCore: 4,
  coreRiseM: 2.7,
};

export type BlockHomes = {
  counts: number[];
  homes: number;
  netM2: number;
  gfaM2: number;
  loaded: "double" | "single" | null;
  cores: Ring[];
  coreCount: number;
  lifts: number;
  stairs: number;
  coreHeightM: number;
};

export type PlanHomes = {
  blocks: BlockHomes[];
  counts: number[];
  homes: number;
  netM2: number;
  gfaM2: number;
  efficiency: number;
  coreCount: number;
  lifts: number;
  stairs: number;
};

export function homeMix(settings: BlockSettings): HomeMix {
  const mix = settings.homes;
  const ok = (values: unknown, n: number) => Array.isArray(values) && values.length === n && values.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0);
  const sizesM2 = mix && ok(mix.sizesM2, 4) ? mix.sizesM2.map((v) => Math.max(20, v)) : APARTMENTS.sizesM2;
  const shares = mix && ok(mix.shares, 4) && mix.shares.some((v) => v > 0) ? mix.shares : APARTMENTS.shares;
  return { sizesM2, shares };
}

export function windowWallM(type: number): number {
  const A = APARTMENTS;
  return A.livingWidthM[type]! + A.bedrooms[type]! * A.bedroomWidthM + (A.bedrooms[type]! + 1) * A.wallM;
}

function homeBays(mix: HomeMix, homeDepthM: number): number[] {
  return mix.sizesM2.map((size, i) => Math.max(windowWallM(i), size / homeDepthM));
}

function homeDepth(depthM: number): { sides: number; homeDepthM: number } {
  const A = APARTMENTS;
  const sides = depthM >= A.doubleLoadedFromM - 1e-6 ? 2 : 1;
  return { sides, homeDepthM: Math.min(A.maxHomeDepthM, (depthM - A.corridorM) / sides) };
}

function endHomeM(depthM: number, mix: HomeMix): number {
  if (depthM < APARTMENTS.singleLoadedFromM - 1e-6) return 0;
  const bays = homeBays(mix, homeDepth(depthM).homeDepthM).filter((_, i) => mix.shares[i]! > 0);
  return Math.max(0, Math.min(...bays) - APARTMENTS.doorZoneM);
}

function stripDepth(areaM2: number, perimeterM: number, boxWidthM: number): number {
  const half = perimeterM / 2;
  const disc = half * half - 4 * areaM2;
  const d = disc >= 0 ? (half - Math.sqrt(disc)) / 2 : boxWidthM;
  return Math.min(boxWidthM, d > 0 ? d : boxWidthM);
}

function perimeter(ring: Pt[]): number {
  const open = openRing(ring);
  let sum = 0;
  for (let i = 0; i < open.length; i++) {
    const a = open[i]!;
    const b = open[(i + 1) % open.length]!;
    sum += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return sum;
}

function share(total: number, shares: number[]): number[] {
  const sum = shares.reduce((a, b) => a + b, 0);
  const raw = shares.map((s) => (total * s) / sum);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i]! += 1;
    left -= 1;
  }
  return out;
}

function coreRect(centre: Pt, u: Pt, v: Pt, lengthM: number, depthM: number): Ring {
  const hl = lengthM / 2;
  const hd = depthM / 2;
  const at = (a: number, b: number): Pt => [centre[0] + u[0] * a + v[0] * b, centre[1] + u[1] * a + v[1] * b];
  return closeRing([at(-hl, -hd), at(hl, -hd), at(hl, hd), at(-hl, hd)]);
}

type Spot = { at: Pt; u: Pt };

function walkRing(ring: Pt[]): { total: number; at: (d: number) => Spot } {
  const open = openRing(ring);
  const edges = open.map((a, i) => {
    const c = open[(i + 1) % open.length]!;
    return { a, len: Math.hypot(c[0] - a[0], c[1] - a[1]), u: [c[0] - a[0], c[1] - a[1]] as Pt };
  });
  const total = edges.reduce((sum, e) => sum + e.len, 0);
  const at = (distance: number): Spot => {
    let d = total > 0 ? ((distance % total) + total) % total : 0;
    for (const e of edges) {
      if (d <= e.len && e.len > 0) return { at: [e.a[0] + (e.u[0] * d) / e.len, e.a[1] + (e.u[1] * d) / e.len], u: [e.u[0] / e.len, e.u[1] / e.len] };
      d -= e.len;
    }
    return { at: open[0]!, u: [1, 0] };
  };
  return { total, at };
}

const apart = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function wingTip(walk: ReturnType<typeof walkRing>): number {
  const steps = 48;
  let best = 0;
  let bestSum = Infinity;
  for (let i = 0; i < steps; i++) {
    const from = (walk.total * i) / steps;
    let sum = 0;
    for (let k = 1; k < steps / 2; k += 3) sum += apart(walk.at(from + (walk.total * k) / steps).at, walk.at(from - (walk.total * k) / steps).at);
    if (sum < bestSum) {
      bestSum = sum;
      best = from;
    }
  }
  return best;
}

function coreSpots(b: ProposedBuilding, size: BlockSize, alongM: number[], startNear: Pt | null): Spot[] {
  const { frame, areaM2, depthM, lengthM } = size;
  const boxLengthM = frame.t1 - frame.t0;
  if (b.holes.length === 0 && areaM2 >= boxLengthM * (frame.w1 - frame.w0) * 0.85) {
    const wm = (frame.w0 + frame.w1) / 2;
    const spot = (t: number): Spot => ({ at: [frame.u[0] * t + frame.v[0] * wm, frame.u[1] * t + frame.v[1] * wm], u: frame.u });
    const flip = startNear !== null && apart(spot(frame.t1).at, startNear) < apart(spot(frame.t0).at, startNear);
    return alongM.map((m) => {
      const t = (boxLengthM * m) / lengthM;
      return spot(flip ? frame.t1 - t : frame.t0 + t);
    });
  }
  const inset = offsetMultiPolygon([[closeRing(b.ring), ...b.holes]], -Math.max(0.5, depthM / 2 - 0.5));
  const line = inset.reduce<Pt[] | null>((acc, poly) => (poly[0] && (!acc || polygonAreaM2([poly[0]]) > polygonAreaM2([acc])) ? poly[0] : acc), null);
  if (!line) return [];
  const walk = walkRing(line);
  if (b.holes.length > 0) return alongM.map((m) => walk.at((walk.total * m) / lengthM));
  const pathM = walk.total / 2;
  const tip = wingTip(walk);
  const flip = startNear !== null && apart(walk.at(tip + pathM).at, startNear) < apart(walk.at(tip).at, startNear);
  return alongM.map((m) => {
    const d = Math.max(0, Math.min(pathM, m - (lengthM - pathM) / 2));
    return walk.at(tip + (flip ? pathM - d : d));
  });
}

type BlockSize = { areaM2: number; depthM: number; lengthM: number; frame: ReturnType<typeof blockFrame> };

function blockSize(b: ProposedBuilding): BlockSize {
  const areaM2 = polygonAreaM2([b.ring, ...b.holes]);
  const frame = blockFrame(b.ring);
  const depthM = stripDepth(areaM2, perimeter(b.ring), frame.w1 - frame.w0);
  return { areaM2, depthM, lengthM: depthM > 0 ? areaM2 / depthM : 0, frame };
}

function topFloorM(b: ProposedBuilding): number {
  return b.storeys > 0 ? (b.heightM * (b.storeys - 1)) / b.storeys : 0;
}

function ringCentre(ring: Pt[]): Pt {
  const open = openRing(ring);
  return [open.reduce((a, p) => a + p[0], 0) / open.length, open.reduce((a, p) => a + p[1], 0) / open.length];
}

function touches(a: Pt[], b: Pt[], tolM = 0.1): boolean {
  const box = (r: Pt[]) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))];
  const [ax0, ay0, ax1, ay1] = box(a);
  const [bx0, by0, bx1, by1] = box(b);
  if (ax0! > bx1! + tolM || bx0! > ax1! + tolM || ay0! > by1! + tolM || by0! > ay1! + tolM) return false;
  const near = (p: Pt, ring: Pt[]) => {
    const open = openRing(ring);
    return open.some((q, i) => {
      const r = open[(i + 1) % open.length]!;
      const dx = r[0] - q[0];
      const dy = r[1] - q[1];
      const len2 = dx * dx + dy * dy;
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((p[0] - q[0]) * dx + (p[1] - q[1]) * dy) / len2)) : 0;
      return Math.hypot(p[0] - (q[0] + dx * t), p[1] - (q[1] + dy * t)) <= tolM;
    });
  };
  return openRing(a).some((p) => near(p, b)) || openRing(b).some((p) => near(p, a));
}

type SharedCores = { members: number[]; joined: number[][]; storeys: number; alongM: number[][]; startNear: (Pt | null)[] };

function sharedCores(buildings: ProposedBuilding[], mix: HomeMix): SharedCores[] {
  const joined = buildings.map((a, i) => buildings.flatMap((b, j) => (i !== j && a.role === b.role && touches(a.ring, b.ring) ? [j] : [])));
  const sizes = buildings.map(blockSize);
  const centres = buildings.map((b) => ringCentre(b.ring));
  const towers = buildings.filter((b) => b.role === "tower");
  const above = (i: number) => (buildings[i]!.role === "podium" ? towers.filter((t) => pointInRing(ringCentre(t.ring), buildings[i]!.ring)) : []);
  const seen = new Set<number>();
  const groups: SharedCores[] = [];
  const order = buildings.map((_, i) => i).sort((a, b) => joined[a]!.length - joined[b]!.length || a - b);
  for (const first of order) {
    if (seen.has(first)) continue;
    const members: number[] = [];
    const walk = (i: number) => {
      seen.add(i);
      members.push(i);
      for (const j of joined[i]!) if (!seen.has(j)) walk(j);
    };
    walk(first);
    const whole = members.flatMap((i) => [buildings[i]!, ...above(i)]);
    const parts = members.map((i) => ({ lengthM: sizes[i]!.lengthM, storeys: buildings[i]!.storeys }));
    const startNear = members.map((i, k): Pt | null => {
      if (k > 0) return centres[members[k - 1]!]!;
      const next = members[1];
      return next === undefined ? null : [2 * centres[i]![0] - centres[next]![0], 2 * centres[i]![1] - centres[next]![1]];
    });
    groups.push({
      members,
      joined: members.map((i) => joined[i]!.map((j) => members.indexOf(j))),
      storeys: Math.max(...whole.map((b) => b.storeys)),
      alongM: placeCores(parts, Math.max(...whole.map(topFloorM)), Math.min(...members.map((i) => endHomeM(sizes[i]!.depthM, mix)))),
      startNear,
    });
  }
  return groups;
}

export function liftPerHighPart(storeys: number[], stairs: number[], joined: number[][]): number[] {
  const lifts = storeys.map(() => 0);
  const levels = [...new Set(storeys)].filter((n) => n >= CORE_RULES.minStoreys).sort((a, b) => b - a);
  for (const level of levels) {
    const seen = new Set<number>();
    for (let first = 0; first < storeys.length; first++) {
      if (seen.has(first) || storeys[first]! < level) continue;
      const part = [first];
      seen.add(first);
      for (const i of part) {
        for (const j of joined[i]!) {
          if (seen.has(j) || storeys[j]! < level) continue;
          seen.add(j);
          part.push(j);
        }
      }
      if (part.some((i) => lifts[i]! > 0)) continue;
      const withStairs = part.filter((i) => stairs[i]! > 0).sort((a, b) => a - b);
      const middle = withStairs[Math.floor(withStairs.length / 2)];
      if (middle !== undefined) lifts[middle] = 1;
    }
  }
  return lifts;
}

export function homeModuleM(settings: BlockSettings, depthM: number): number | null {
  if (settings.type === "townhouses" || depthM < APARTMENTS.singleLoadedFromM) return null;
  const mix = homeMix(settings);
  const { sides, homeDepthM } = homeDepth(depthM);
  const sum = mix.shares.reduce((a, b) => a + b, 0);
  const meanBay = homeBays(mix, homeDepthM).reduce((acc, bay, i) => acc + (mix.shares[i]! / sum) * bay, 0);
  return meanBay / sides;
}

export function fitBlock(b: ProposedBuilding, floors: number, mix: HomeMix, withCores = true, coresAlongM?: number[], startNear: Pt | null = null, groupLifts?: number): BlockHomes {
  const A = APARTMENTS;
  const { liftCore, stairCore } = CORE_RULES;
  if (groupLifts === undefined) {
    for (let lifts = 1; ; lifts++) {
      const fit = fitBlock(b, floors, mix, false, coresAlongM, startNear, lifts);
      if (lifts < A.maxLiftsPerCore && fit.homes > lifts * homesPerLift(b.storeys)) continue;
      return withCores ? fitBlock(b, floors, mix, true, coresAlongM, startNear, lifts) : fit;
    }
  }
  const block = blockSize(b);
  const { areaM2, depthM, lengthM } = block;
  const gfaM2 = areaM2 * floors;
  const empty: BlockHomes = { counts: [0, 0, 0, 0], homes: 0, netM2: 0, gfaM2, loaded: null, cores: [], coreCount: 0, lifts: 0, stairs: 0, coreHeightM: b.heightM + A.coreRiseM };
  if (floors <= 0 || depthM < A.singleLoadedFromM - 1e-6) return empty;
  const { sides, homeDepthM } = homeDepth(depthM);
  const loaded = sides === 2 ? "double" : "single";
  const alongM = coresAlongM ?? placeCores([{ lengthM, storeys: b.storeys }], topFloorM(b), endHomeM(depthM, mix))[0]!;
  const coreCount = alongM.length;
  const lifts = coreCount > 0 ? Math.min(A.maxLiftsPerCore, groupLifts) : 0;
  const liftCoreM = liftCoreLengthM(lifts);
  const coreLenM = lifts > 0 ? liftCoreM + (coreCount - 1) * stairCore.lengthM : coreCount * stairCore.lengthM;
  const frontageM = Math.max(0, lengthM * sides - (sides === 2 ? coreLenM : 0));
  const bays = homeBays(mix, homeDepthM);
  const shareSum = mix.shares.reduce((a, s) => a + s, 0);
  const meanBay = mix.shares.reduce((sum, s, i) => sum + (s / shareSum) * bays[i]!, 0);
  let perFloor = share(Math.floor(frontageM / meanBay), mix.shares);
  while (perFloor.reduce((sum, n, i) => sum + n * bays[i]!, 0) > frontageM + 1e-6) {
    const total = perFloor.reduce((a, n) => a + n, 0) - 1;
    if (total <= 0) {
      perFloor = [0, 0, 0, 0];
      break;
    }
    perFloor = share(total, mix.shares);
  }
  const used = () => perFloor.reduce((sum, n, i) => sum + n * bays[i]!, 0);
  for (;;) {
    const left = frontageM - used();
    const placed = perFloor.reduce((a, n) => a + n, 0);
    const fits = mix.shares
      .map((share, i) => ({ i, deficit: (share / shareSum) * (placed + 1) - perFloor[i]! }))
      .filter(({ i }) => mix.shares[i]! > 0 && bays[i]! <= left + 1e-6)
      .sort((a, b) => b.deficit - a.deficit);
    if (fits.length === 0) break;
    perFloor[fits[0]!.i]! += 1;
  }
  const counts = perFloor.map((n) => n * floors);
  const homes = counts.reduce((a, n) => a + n, 0);
  const netM2 = homes > 0 ? Math.min(gfaM2, frontageM * homeDepthM * floors) : 0;
  const cores: Ring[] = [];
  if (withCores && coreCount > 0) {
    const liftAt = lifts > 0 ? Math.floor(coreCount / 2) : -1;
    const half = Math.min(liftCoreM, lengthM) / 2;
    const spotsM = alongM.map((m, k) => (k === liftAt ? Math.max(half, Math.min(lengthM - half, m)) : m));
    for (const [k, spot] of coreSpots(b, block, spotsM, startNear).entries()) {
      const size = k === liftAt ? { lengthM: liftCoreM, depthM: liftCore.depthM } : stairCore;
      const rect = coreRect(spot.at, spot.u, [-spot.u[1], spot.u[0]], size.lengthM, Math.min(size.depthM, depthM));
      const clipped = clipIntersectionRaw([[closeRing(b.ring), ...b.holes]], [[rect]]);
      const best = clipped.reduce<Ring | null>((acc, poly) => {
        const ring = poly[0] ? closeRing(poly[0]) : null;
        if (!ring) return acc;
        return !acc || polygonAreaM2([ring]) > polygonAreaM2([acc]) ? ring : acc;
      }, null);
      if (best && polygonAreaM2([best]) > 4) cores.push(best);
    }
  }
  return { counts, homes, netM2, gfaM2, loaded, cores, coreCount, lifts, stairs: coreCount, coreHeightM: b.heightM + A.coreRiseM };
}

export function fitHomes(buildings: ProposedBuilding[], settings: BlockSettings, withCores = true): PlanHomes | null {
  if (settings.type === "townhouses") return null;
  const mix = homeMix(settings);
  const towers = buildings.filter((b) => b.role === "tower");
  const groups = sharedCores(buildings, mix);
  const fitAt = (group: SharedCores, k: number, lifts: number, drawn: boolean) => {
    const b = buildings[group.members[k]!]!;
    const floors = b.role === "tower" ? Math.max(0, b.storeys - Math.min(settings.podiumStoreys, b.storeys)) : b.storeys;
    return fitBlock(b, floors, mix, drawn, group.alongM[k], group.startNear[k], lifts);
  };
  const blocks: BlockHomes[] = [];
  for (const group of groups) {
    const storeys = group.members.map((i) => buildings[i]!.storeys);
    let fits = group.members.map((_, k) => fitAt(group, k, 0, false));
    const lifts = liftPerHighPart(storeys, fits.map((f) => f.stairs), group.joined);
    fits = fits.map((f, k) => (lifts[k]! > 0 ? fitAt(group, k, lifts[k]!, false) : f));
    const perLift = homesPerLift(group.storeys);
    while (fits.reduce((sum, f) => sum + f.homes, 0) > lifts.reduce((a, n) => a + n, 0) * perLift) {
      const next = fits
        .map((_, k) => k)
        .filter((k) => fits[k]!.stairs > 0 && lifts[k]! < APARTMENTS.maxLiftsPerCore)
        .sort((a, c) => lifts[a]! - lifts[c]! || storeys[c]! - storeys[a]!)[0];
      if (next === undefined) break;
      lifts[next]! += 1;
      fits[next] = fitAt(group, next, lifts[next]!, false);
    }
    for (const [k, i] of group.members.entries()) blocks[i] = withCores ? fitAt(group, k, lifts[k]!, true) : fits[k]!;
  }
  for (const [i, b] of buildings.entries()) {
    if (b.role !== "podium" || towers.length === 0) continue;
    const cores = blocks[i]!.cores.filter((core) => {
      const c = ringCentre(core);
      return !towers.some((t) => pointInRing(c, t.ring));
    });
    blocks[i] = { ...blocks[i]!, cores };
  }
  const sum = (pick: (b: BlockHomes) => number) => blocks.reduce((a, b) => a + pick(b), 0);
  const gfaM2 = sum((b) => b.gfaM2);
  const netM2 = sum((b) => b.netM2);
  return {
    blocks,
    counts: [0, 1, 2, 3].map((i) => sum((b) => b.counts[i]!)),
    homes: sum((b) => b.homes),
    netM2,
    gfaM2,
    efficiency: gfaM2 > 0 ? netM2 / gfaM2 : 0,
    coreCount: sum((b) => b.coreCount),
    lifts: sum((b) => b.lifts),
    stairs: sum((b) => b.stairs),
  };
}

export function homesWords(counts: number[]): string {
  const names = [
    ["studio", "studios"],
    ["one-bed", "one-bed"],
    ["two-bed", "two-bed"],
    ["three-bed", "three-bed"],
  ];
  const parts = counts.flatMap((n, i) => (n > 0 ? [`${n.toLocaleString("en-AU")} ${n === 1 ? names[i]![0] : names[i]![1]}`] : []));
  return parts.length > 0 ? parts.join(", ") : "No homes";
}
