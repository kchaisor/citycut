import type { BuildingFeat, CityModel, Pt } from "../types";
import { frameHalfExtents, pointInSiteFrame, type FrameGroundSize } from "./siteFrame";
import { pointInRing } from "./useCascade";
import { buildingWalls, type Wall } from "./windowGaps";

export const OPEN_REACH_OPTIONS_M = [50, 100, 200] as const;
export const OPEN_REACH_M = 100;
export const OPEN_GRID_M = 5;
export const OPEN_RAYS = 72;
export const OPEN_MAX_POINTS = 24000;
export const OPEN_BAND_EDGES_100_M2 = [500, 2000, 5000, 12000] as const;
export const OPEN_HEADLINE_BAND = 2;

export const OPEN_CELL_M = 10;
const CELL_M = OPEN_CELL_M;

export type OpenSpaceBand = { fromM2: number; toM2: number | null; cells: number; share: number };

export type OpenSpaceResult = {
  reachM: number;
  stepM: number;
  points: Pt[];
  areas: Float32Array;
  bandOf: Uint8Array;
  bands: OpenSpaceBand[];
  edges: number[];
  headlineM2: number;
  headlineShare: number;
  best: { at: Pt; areaM2: number } | null;
};

export type Isovist = { at: Pt; areaM2: number; farthestM: number; ends: Pt[] };

export type OpenSpaceScene = {
  walls: Wall[];
  cells: Map<number, number[]>;
  buildings: readonly BuildingFeat[];
  buildingCells: Map<number, number[]>;
};

function key(cx: number, cy: number): number {
  return (cx + 32768) * 65536 + (cy + 32768);
}

function niceArea(m2: number): number {
  if (m2 < 100) return Math.round(m2 / 5) * 5;
  if (m2 < 1000) return Math.round(m2 / 25) * 25;
  return Math.round(m2 / 250) * 250;
}

export function openBandEdges(reachM: number): number[] {
  const scale = (reachM / OPEN_REACH_M) ** 2;
  return OPEN_BAND_EDGES_100_M2.map((m2) => niceArea(m2 * scale));
}

export function openBandIndex(areaM2: number, edges: readonly number[]): number {
  const i = edges.findIndex((edge) => areaM2 < edge);
  return i === -1 ? edges.length : i;
}

export function openSpaceScene(buildings: readonly BuildingFeat[]): OpenSpaceScene {
  const solid = buildings.filter((b) => !b.importedMassingShadowCaster);
  const walls = buildingWalls(solid);
  const cells = new Map<number, number[]>();
  walls.forEach((wall, index) => {
    const x0 = Math.floor(Math.min(wall.a[0], wall.b[0]) / CELL_M);
    const x1 = Math.floor(Math.max(wall.a[0], wall.b[0]) / CELL_M);
    const y0 = Math.floor(Math.min(wall.a[1], wall.b[1]) / CELL_M);
    const y1 = Math.floor(Math.max(wall.a[1], wall.b[1]) / CELL_M);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const k = key(cx, cy);
        const list = cells.get(k);
        if (list) list.push(index);
        else cells.set(k, [index]);
      }
    }
  });
  const buildingCells = new Map<number, number[]>();
  solid.forEach((building, index) => {
    const xs = building.ring.map((p) => p[0]);
    const ys = building.ring.map((p) => p[1]);
    for (let cx = Math.floor(Math.min(...xs) / CELL_M); cx <= Math.floor(Math.max(...xs) / CELL_M); cx++) {
      for (let cy = Math.floor(Math.min(...ys) / CELL_M); cy <= Math.floor(Math.max(...ys) / CELL_M); cy++) {
        const k = key(cx, cy);
        const list = buildingCells.get(k);
        if (list) list.push(index);
        else buildingCells.set(k, [index]);
      }
    }
  });
  return { walls, cells, buildings: solid, buildingCells };
}

export function openCellWalls(scene: OpenSpaceScene, cx: number, cy: number): readonly number[] | undefined {
  return scene.cells.get(key(cx, cy));
}

export function insideBuilding(scene: OpenSpaceScene, p: Pt): boolean {
  const list = scene.buildingCells.get(key(Math.floor(p[0] / CELL_M), Math.floor(p[1] / CELL_M)));
  if (!list) return false;
  return list.some((i) => {
    const b = scene.buildings[i]!;
    return pointInRing(p, b.ring) && !b.holes.some((hole) => pointInRing(p, hole));
  });
}

export function rayReach(scene: OpenSpaceScene, o: Pt, dx: number, dy: number, reachM: number): number {
  let cx = Math.floor(o[0] / CELL_M);
  let cy = Math.floor(o[1] / CELL_M);
  const stepX = dx > 0 ? 1 : -1;
  const stepY = dy > 0 ? 1 : -1;
  const tDeltaX = dx !== 0 ? Math.abs(CELL_M / dx) : Infinity;
  const tDeltaY = dy !== 0 ? Math.abs(CELL_M / dy) : Infinity;
  let tMaxX = dx !== 0 ? ((dx > 0 ? (cx + 1) * CELL_M : cx * CELL_M) - o[0]) / dx : Infinity;
  let tMaxY = dy !== 0 ? ((dy > 0 ? (cy + 1) * CELL_M : cy * CELL_M) - o[1]) / dy : Infinity;
  let best = reachM;
  let tCell = 0;
  while (tCell < best) {
    const list = scene.cells.get(key(cx, cy));
    if (list) {
      for (const w of list) {
        const wall = scene.walls[w]!;
        const ex = wall.b[0] - wall.a[0];
        const ey = wall.b[1] - wall.a[1];
        const denom = dx * ey - dy * ex;
        if (Math.abs(denom) < 1e-12) continue;
        const ox = wall.a[0] - o[0];
        const oy = wall.a[1] - o[1];
        const t = (ox * ey - oy * ex) / denom;
        if (t <= 0 || t >= best) continue;
        const u = (ox * dy - oy * dx) / denom;
        if (u < 0 || u > 1) continue;
        best = t;
      }
    }
    if (tMaxX < tMaxY) {
      tCell = tMaxX;
      tMaxX += tDeltaX;
      cx += stepX;
    } else {
      tCell = tMaxY;
      tMaxY += tDeltaY;
      cy += stepY;
    }
  }
  return best;
}

const DIRS: readonly Pt[] = Array.from({ length: OPEN_RAYS }, (_, i) => {
  const a = (i / OPEN_RAYS) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a)] as Pt;
});
const WEDGE = 0.5 * Math.sin((Math.PI * 2) / OPEN_RAYS);

function isovistArea(reach: Float64Array): number {
  let sum = 0;
  for (let i = 0; i < OPEN_RAYS; i++) sum += reach[i]! * reach[(i + 1) % OPEN_RAYS]!;
  return sum * WEDGE;
}

export function isovist(scene: OpenSpaceScene, at: Pt, reachM: number): Isovist | null {
  if (insideBuilding(scene, at)) return null;
  const reach = new Float64Array(OPEN_RAYS);
  const ends: Pt[] = [];
  let farthestM = 0;
  DIRS.forEach(([dx, dy], i) => {
    const r = rayReach(scene, at, dx, dy, reachM);
    reach[i] = r;
    farthestM = Math.max(farthestM, r);
    ends.push([at[0] + dx * r, at[1] + dy * r]);
  });
  return { at, areaM2: isovistArea(reach), farthestM, ends };
}

export function openGridStep(model: Pick<CityModel, "sideM" | "widthM" | "heightM">): number {
  const w = model.widthM ?? model.sideM;
  const h = model.heightM ?? model.sideM;
  const cells = (w * h) / (OPEN_GRID_M * OPEN_GRID_M);
  return cells <= OPEN_MAX_POINTS ? OPEN_GRID_M : Math.ceil(Math.sqrt((w * h) / OPEN_MAX_POINTS));
}

export function measureOpenSpace(
  model: Pick<CityModel, "buildings" | "sideM" | "widthM" | "heightM" | "frameShape">,
  reachM: number,
  scene: OpenSpaceScene = openSpaceScene(model.buildings),
): OpenSpaceResult {
  const shape = model.frameShape ?? "square";
  const size: FrameGroundSize = { widthM: model.widthM ?? model.sideM, heightM: model.heightM ?? model.sideM };
  const { halfW, halfH } = frameHalfExtents(model.sideM, shape, size);
  const stepM = openGridStep(model);
  const points: Pt[] = [];
  const values: number[] = [];
  const reach = new Float64Array(OPEN_RAYS);
  for (let x = -halfW + stepM / 2; x < halfW; x += stepM) {
    for (let y = -halfH + stepM / 2; y < halfH; y += stepM) {
      const p: Pt = [x, y];
      if (!pointInSiteFrame(p, model.sideM, shape, size) || insideBuilding(scene, p)) continue;
      for (let i = 0; i < OPEN_RAYS; i++) reach[i] = rayReach(scene, p, DIRS[i]![0], DIRS[i]![1], reachM);
      points.push(p);
      values.push(isovistArea(reach));
    }
  }
  const edges = openBandEdges(reachM);
  const areas = Float32Array.from(values);
  const bandOf = new Uint8Array(values.length);
  const counts = new Array<number>(edges.length + 1).fill(0);
  let best: { at: Pt; areaM2: number } | null = null;
  values.forEach((area, i) => {
    const band = openBandIndex(area, edges);
    bandOf[i] = band;
    counts[band]! += 1;
    if (!best || area > best.areaM2) best = { at: points[i]!, areaM2: area };
  });
  const total = values.length;
  const bands: OpenSpaceBand[] = counts.map((cells, i) => ({
    fromM2: i === 0 ? 0 : edges[i - 1]!,
    toM2: i < edges.length ? edges[i]! : null,
    cells,
    share: total > 0 ? cells / total : 0,
  }));
  const headlineM2 = edges[OPEN_HEADLINE_BAND - 1]!;
  const headlineShare = total > 0 ? values.filter((a) => a >= headlineM2).length / total : 0;
  return { reachM, stepM, points, areas, bandOf, bands, edges, headlineM2, headlineShare, best };
}

export function formatArea(m2: number): string {
  return `${Math.round(m2).toLocaleString("en-AU")} m²`;
}
