import type { BuildingFeat, CityModel, Pt } from "../types";
import { footprintBase, sampleTerrain } from "./terrain";
import { PARTY_WALL_M, buildingWalls, indexWalls, wallPieces, wallsAlongRay, type Wall, type WallIndex, type WallPiece } from "./windowGaps";

export const SKY_REACH_M = 100;
export const SKY_RULE_DEG = 25;
export const SKY_WINDOW_HEIGHTS_M = [2, 5, 8, 11] as const;
export const SKY_BAND_EDGES_DEG = [25, 35, 45] as const;
export const SKY_PICK_REACH_M = 4;

const NUDGE_M = 0.05;

export type SkyObstruction = {
  buildingId: number;
  nearM: number;
  farM: number;
  baseZ: number;
  topZ: number;
  angleDeg: number;
};

export type SkySection = {
  piece: number;
  origin: Pt;
  dir: Pt;
  windowZ: number;
  groundZ: number;
  ownTopZ: number;
  reachM: number;
  obstructions: SkyObstruction[];
  worst: SkyObstruction | null;
  angleDeg: number | null;
  over: boolean;
  party: boolean;
};

export type SkyScene = {
  buildings: readonly BuildingFeat[];
  walls: Wall[];
  pieces: WallPiece[];
  index: WallIndex;
  baseOf: (buildingId: number) => number;
  groundAt: (p: Pt) => number;
  heightOf: (buildingId: number) => number;
};

export function skyScene(model: Pick<CityModel, "buildings" | "terrain" | "sideM">): SkyScene {
  const buildings = model.buildings.filter((building) => !building.importedMassingShadowCaster);
  const walls = buildingWalls(buildings);
  const byId = new Map(buildings.map((building) => [building.id, building]));
  const bases = new Map<number, number>();
  const terrain = model.terrain ?? null;
  const baseOf = (id: number): number => {
    const cached = bases.get(id);
    if (cached !== undefined) return cached;
    const building = byId.get(id);
    const base = terrain && building ? footprintBase(terrain, building.ring, model.sideM) : 0;
    bases.set(id, base);
    return base;
  };
  return {
    buildings,
    walls,
    pieces: wallPieces(walls),
    index: indexWalls(walls),
    baseOf,
    groundAt: (p) => (terrain ? sampleTerrain(terrain, p[0], p[1], model.sideM) : 0),
    heightOf: (id) => byId.get(id)?.height ?? 0,
  };
}

function degrees(rise: number, run: number): number {
  return (Math.atan2(rise, Math.max(run, 1e-6)) * 180) / Math.PI;
}

export function skySection(scene: SkyScene, piece: number, windowHeightM: number, reachM = SKY_REACH_M): SkySection {
  const p = scene.pieces[piece]!;
  const wall = scene.walls[p.wall]!;
  const origin: Pt = [p.mid[0] + wall.normal[0] * NUDGE_M, p.mid[1] + wall.normal[1] * NUDGE_M];
  const groundZ = scene.groundAt(origin);
  const ownBase = scene.baseOf(wall.buildingId);
  const windowZ = ownBase + windowHeightM;
  const spans = new Map<number, { near: number; far: number }>();
  for (const hit of wallsAlongRay(scene.index, origin, wall.normal, reachM, p.wall)) {
    const id = scene.walls[hit.wall]!.buildingId;
    const span = spans.get(id);
    if (span) span.far = Math.max(span.far, hit.distM);
    else spans.set(id, { near: hit.distM, far: hit.distM });
  }
  const obstructions: SkyObstruction[] = [];
  for (const [buildingId, span] of spans) {
    if (buildingId === wall.buildingId && span.near < 0.5) continue;
    const baseZ = scene.baseOf(buildingId);
    const topZ = baseZ + scene.heightOf(buildingId);
    const nearM = span.near + NUDGE_M;
    obstructions.push({
      buildingId,
      nearM,
      farM: span.far > span.near ? span.far + NUDGE_M : Math.min(reachM, nearM + 1),
      baseZ,
      topZ,
      angleDeg: degrees(topZ - windowZ, nearM),
    });
  }
  obstructions.sort((a, b) => a.nearM - b.nearM);
  const party = Boolean(obstructions[0] && obstructions[0].nearM < PARTY_WALL_M);
  let worst: SkyObstruction | null = null;
  if (!party) for (const o of obstructions) if (!worst || o.angleDeg > worst.angleDeg) worst = o;
  const angleDeg = worst ? Math.max(0, worst.angleDeg) : null;
  return {
    piece,
    origin,
    dir: wall.normal,
    windowZ,
    groundZ,
    ownTopZ: ownBase + wall.heightM,
    reachM,
    obstructions,
    worst,
    angleDeg,
    over: angleDeg !== null && angleDeg > SKY_RULE_DEG,
    party,
  };
}

export function skyBandIndex(angleDeg: number | null): number | null {
  if (angleDeg === null) return null;
  const edge = SKY_BAND_EDGES_DEG.findIndex((deg) => angleDeg < deg);
  return edge === -1 ? SKY_BAND_EDGES_DEG.length : edge;
}

export type SkyAllWalls = { angles: (number | null | undefined)[]; bandLengthM: number[]; openLengthM: number };

export function skyAllWalls(scene: SkyScene, windowHeightM: number): SkyAllWalls {
  const bandLengthM = new Array<number>(SKY_BAND_EDGES_DEG.length + 1).fill(0);
  let openLengthM = 0;
  const angles = scene.pieces.map((piece, index): number | null | undefined => {
    if (scene.heightOf(scene.walls[piece.wall]!.buildingId) < windowHeightM) return undefined;
    const { angleDeg, party } = skySection(scene, index, windowHeightM);
    if (party) return undefined;
    const band = skyBandIndex(angleDeg);
    if (band === null) openLengthM += piece.lengthM;
    else bandLengthM[band]! += piece.lengthM;
    return angleDeg;
  });
  return { angles, bandLengthM, openLengthM };
}
