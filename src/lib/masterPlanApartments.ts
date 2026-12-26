import { clipIntersectionRaw } from "./safePolygonClip";
import { openRing } from "./geo";
import { offsetMultiPolygon } from "./polygonOffset";
import { pointInRing } from "./useCascade";
import { closeRing, polygonAreaM2, type BlockSettings, type HomeMix, type ProposedBuilding } from "./masterPlan";
import { blockFrame } from "./masterPlanEdit";
import type { Pt, Ring } from "../types";

export const HOME_TYPES = ["Studio", "1-bed", "2-bed", "3-bed"] as const;

export const APARTMENTS = {
  guesses: true,
  sizesM2: [37, 50, 70, 90],
  shares: [0.1, 0.4, 0.4, 0.1],
  rooms: [1, 2, 3, 4],
  roomFrontageM: 3,
  doubleLoadedFromM: 12.5,
  singleLoadedFromM: 7,
  corridorM: 1.5,
  maxHomeDepthM: 10,
  doorToStairM: 20,
  liftCore: { lengthM: 8, depthM: 6 },
  stairCore: { lengthM: 6, depthM: 3.5 },
  homesPerLift: 80,
  maxLiftsPerCore: 4,
  coreRiseM: 2.7,
  minStoreysForCore: 2,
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

function coreSpots(b: ProposedBuilding, frame: ReturnType<typeof blockFrame>, depthM: number, count: number): { at: Pt; u: Pt }[] {
  const boxArea = (frame.t1 - frame.t0) * (frame.w1 - frame.w0);
  const area = polygonAreaM2([b.ring, ...b.holes]);
  if (b.holes.length === 0 && area >= boxArea * 0.85) {
    const step = (frame.t1 - frame.t0) / count;
    const wm = (frame.w0 + frame.w1) / 2;
    return Array.from({ length: count }, (_, k) => {
      const t = frame.t0 + step * (k + 0.5);
      return { at: [frame.u[0] * t + frame.v[0] * wm, frame.u[1] * t + frame.v[1] * wm] as Pt, u: frame.u };
    });
  }
  const inset = offsetMultiPolygon([[closeRing(b.ring), ...b.holes]], -Math.max(0.5, depthM / 2 - 0.5));
  const line = inset.reduce<Pt[] | null>((acc, poly) => (poly[0] && (!acc || polygonAreaM2([poly[0]]) > polygonAreaM2([acc])) ? poly[0] : acc), null);
  if (!line) return [];
  const open = openRing(line);
  const edges = open.map((a, i) => {
    const c = open[(i + 1) % open.length]!;
    return { a, len: Math.hypot(c[0] - a[0], c[1] - a[1]), u: [c[0] - a[0], c[1] - a[1]] as Pt };
  });
  const total = edges.reduce((sum, e) => sum + e.len, 0);
  const out: { at: Pt; u: Pt }[] = [];
  for (let k = 0; k < count; k++) {
    let d = (total * (k + 0.5)) / count;
    for (const e of edges) {
      if (d > e.len) {
        d -= e.len;
        continue;
      }
      const f = e.len > 0 ? d / e.len : 0;
      out.push({ at: [e.a[0] + e.u[0] * f, e.a[1] + e.u[1] * f], u: e.len > 0 ? [e.u[0] / e.len, e.u[1] / e.len] : [1, 0] });
      break;
    }
  }
  return out;
}

function blockSize(b: ProposedBuilding): { areaM2: number; depthM: number; lengthM: number; frame: ReturnType<typeof blockFrame> } {
  const areaM2 = polygonAreaM2([b.ring, ...b.holes]);
  const frame = blockFrame(b.ring);
  const depthM = stripDepth(areaM2, perimeter(b.ring), frame.w1 - frame.w0);
  return { areaM2, depthM, lengthM: depthM > 0 ? areaM2 / depthM : 0, frame };
}

function coresFor(lengthM: number): number {
  return Math.max(1, Math.ceil((lengthM - APARTMENTS.liftCore.lengthM) / (2 * APARTMENTS.doorToStairM)));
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

function sharedCores(buildings: ProposedBuilding[]): number[] {
  const group = buildings.map((_, i) => i);
  const root = (i: number): number => (group[i] === i ? i : (group[i] = root(group[i]!)));
  for (let i = 0; i < buildings.length; i++) {
    for (let j = i + 1; j < buildings.length; j++) {
      if (buildings[i]!.role === buildings[j]!.role && touches(buildings[i]!.ring, buildings[j]!.ring)) group[root(i)] = root(j);
    }
  }
  const lengths = buildings.map((b) => blockSize(b).lengthM);
  const out = buildings.map(() => 0);
  const members = new Map<number, number[]>();
  buildings.forEach((_, i) => members.set(root(i), [...(members.get(root(i)) ?? []), i]));
  for (const list of members.values()) {
    const ordered = [...list].sort((x, y) => lengths[y]! - lengths[x]!);
    let left = coresFor(list.reduce((sum, i) => sum + lengths[i]!, 0));
    for (let k = 0; left > 0; k = (k + 1) % ordered.length, left--) out[ordered[k]!]! += 1;
  }
  return out;
}

export function homeModuleM(settings: BlockSettings, depthM: number): number | null {
  if (settings.type === "townhouses" || depthM < APARTMENTS.singleLoadedFromM) return null;
  const mix = homeMix(settings);
  const sides = depthM >= APARTMENTS.doubleLoadedFromM ? 2 : 1;
  const homeDepthM = Math.min(APARTMENTS.maxHomeDepthM, (depthM - APARTMENTS.corridorM) / sides);
  const sum = mix.shares.reduce((a, b) => a + b, 0);
  const meanBay = mix.sizesM2.reduce((acc, size, i) => acc + (mix.shares[i]! / sum) * Math.max(APARTMENTS.rooms[i]! * APARTMENTS.roomFrontageM, size / homeDepthM), 0);
  return meanBay / sides;
}

export function fitBlock(b: ProposedBuilding, floors: number, mix: HomeMix, withCores = true, coresHere?: number): BlockHomes {
  const A = APARTMENTS;
  const { areaM2, depthM, lengthM, frame } = blockSize(b);
  const gfaM2 = areaM2 * floors;
  const empty: BlockHomes = { counts: [0, 0, 0, 0], homes: 0, netM2: 0, gfaM2, loaded: null, cores: [], coreCount: 0, lifts: 0, stairs: 0, coreHeightM: b.heightM + A.coreRiseM };
  if (floors <= 0 || depthM < A.singleLoadedFromM - 1e-6) return empty;
  const loaded = depthM >= A.doubleLoadedFromM - 1e-6 ? "double" : "single";
  const sides = loaded === "double" ? 2 : 1;
  const homeDepthM = Math.min(A.maxHomeDepthM, (depthM - A.corridorM) / sides);
  const needsCore = b.storeys >= A.minStoreysForCore;
  const coreCount = needsCore ? (coresHere ?? coresFor(lengthM)) : 0;
  const coreLenM = coreCount > 0 ? A.liftCore.lengthM + (coreCount - 1) * A.stairCore.lengthM : 0;
  const frontageM = Math.max(0, lengthM * sides - (sides === 2 ? coreLenM : 0));
  const bays = mix.sizesM2.map((size, i) => Math.max(A.rooms[i]! * A.roomFrontageM, size / homeDepthM));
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
  const lifts = coreCount > 0 ? Math.min(A.maxLiftsPerCore, Math.max(1, Math.ceil(homes / A.homesPerLift))) : 0;
  const cores: Ring[] = [];
  if (withCores && coreCount > 0) {
    const liftAt = Math.floor(coreCount / 2);
    for (const [k, spot] of coreSpots(b, frame, depthM, coreCount).entries()) {
      const size = k === liftAt ? A.liftCore : A.stairCore;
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
  const shared = sharedCores(buildings);
  const blocks = buildings.map((b, i) => {
    const floors = b.role === "tower" ? Math.max(0, b.storeys - Math.min(settings.podiumStoreys, b.storeys)) : b.storeys;
    const fit = fitBlock(b, floors, mix, withCores, shared[i]);
    if (b.role !== "podium" || towers.length === 0) return fit;
    const cores = fit.cores.filter((core) => {
      const open = openRing(core);
      const c: Pt = [open.reduce((a, p) => a + p[0], 0) / open.length, open.reduce((a, p) => a + p[1], 0) / open.length];
      return !towers.some((t) => pointInRing(c, t.ring));
    });
    return { ...fit, cores };
  });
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
