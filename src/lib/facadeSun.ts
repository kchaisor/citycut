import { openRing } from "./geo";
import { extrudedFootprintsForBuilding } from "./extrudedBuildingFootprint";
import { planToWorld } from "./sunHoursWorld";
import { colourRgb, type ColourKey } from "./colours";
import type { DirectSunHoursSample } from "./sunHoursDirectSample";
import type { SunHoursFaceRange } from "./sunHoursPicked";
import type { SunHoursQualityParams } from "./sunHoursQuality";
import type { BuildingFeat, Pt, Ring } from "../types";

export const FACADE_SUN_FLOOR_M = 3.1;
export const FACADE_SUN_BAY_M = 3;
export const FACADE_SUN_MAX_BAY_M = 12;
export const FACADE_SUN_SILL_M = 1;
export const FACADE_SUN_MARKS_H = [2, 3] as const;
export const FACADE_SUN_NONE_H = 0.25;
export const FACADE_SUN_STEP_MINUTES = 15;
export const FACADE_SUN_WALL_CAP_SCALE = 3;
export const FACADE_SUN_DATE = { month: 6, day: 21 } as const;
const FACADE_WALL_OFFSET_M = 0.08;
const FACADE_LINE_OFFSET_M = 0.03;
const MIN_EDGE_M = 0.35;

export const FACADE_SUN_TONES: readonly { key: ColourKey; label: string; minHours: number }[] = [
  { key: "--facade-sun-3h", label: "3 h or more", minHours: 3 },
  { key: "--facade-sun-2h", label: "2 to 3 h", minHours: 2 },
  { key: "--facade-sun-under", label: "Under 2 h", minHours: -Infinity },
];
export const FACADE_SUN_ROOF_KEY: ColourKey = "--facade-sun-roof";

function rgb01(key: ColourKey): [number, number, number] {
  const { r, g, b } = colourRgb(key);
  return [r / 255, g / 255, b / 255];
}

export function facadeSunToneKey(hours: number): ColourKey {
  return FACADE_SUN_TONES.find((tone) => hours >= tone.minHours - 1e-6)!.key;
}

export function facadeSunRoofColours(vertexCount: number): Float32Array {
  const rgb = rgb01(FACADE_SUN_ROOF_KEY);
  const colours = new Float32Array(vertexCount * 3);
  for (let index = 0; index < vertexCount; index++) colours.set(rgb, index * 3);
  return colours;
}

export const FACADE_FACINGS = ["N", "E", "S", "W"] as const;
export type FacadeFacing = (typeof FACADE_FACINGS)[number];

export type FacadeSunCell = {
  buildingId: number;
  a: Pt;
  b: Pt;
  y0: number;
  y1: number;
  outward: Pt;
  facing: FacadeFacing;
  areaM2: number;
};

export type FacadeSunRecords = {
  buildingIds: Int32Array;
  hours: Float32Array;
  areas: Float32Array;
  facing: Uint8Array;
  bayM: number;
  floorM: number;
};

export type FacadeSunStats = {
  areaM2: number;
  at2: number;
  at3: number;
  none: number;
  byFacing: Record<FacadeFacing, number | null>;
};

export function ringSignedArea(ring: Ring): number {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x0, y0] = ring[i]!;
    const [x1, y1] = ring[i + 1]!;
    area += x0 * y1 - x1 * y0;
  }
  return area / 2;
}

export function facadeFacing(outwardEast: number, outwardNorth: number): FacadeFacing {
  const bearing = ((Math.atan2(outwardEast, outwardNorth) * 180) / Math.PI + 360) % 360;
  if (bearing < 45 || bearing >= 315) return "N";
  if (bearing < 135) return "E";
  if (bearing < 225) return "S";
  return "W";
}

export function buildingFloorM(building: Pick<BuildingFeat, "height" | "numFloors" | "developmentFloors">): number {
  for (const floors of [building.numFloors, building.developmentFloors]) {
    if (floors && floors > 0) {
      const floorM = building.height / floors;
      if (floorM >= 2.4 && floorM <= 6) return floorM;
    }
  }
  return FACADE_SUN_FLOOR_M;
}

export function facadeSunReceiver(building: BuildingFeat): boolean {
  return building.proposed?.role !== "core";
}

export function facadeSunCellsForBuilding(building: BuildingFeat, baseYM: number, bayM: number): FacadeSunCell[] {
  if (!facadeSunReceiver(building)) return [];
  const floorM = buildingFloorM(building);
  const cells: FacadeSunCell[] = [];
  for (const part of extrudedFootprintsForBuilding(building)) {
    const open = openRing(part.ring);
    if (open.length < 3) continue;
    const closed = [...open, open[0]!];
    const outwardSign = ringSignedArea(part.ring) >= 0 ? 1 : -1;
    const partBase = baseYM + (part.base ?? 0);
    const heightM = Math.max(0.5, part.height);
    const floors = Math.max(1, Math.round(heightM / floorM));
    const bandM = heightM / floors;
    for (let edge = 0; edge < closed.length - 1; edge++) {
      const a = closed[edge]!;
      const b = closed[edge + 1]!;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const length = Math.hypot(dx, dy);
      if (length < MIN_EDGE_M) continue;
      const outward: Pt = [(outwardSign * dy) / length, (outwardSign * -dx) / length];
      const facing = facadeFacing(outward[0], outward[1]);
      const bays = Math.max(1, Math.round(length / bayM));
      for (let bay = 0; bay < bays; bay++) {
        const t0 = bay / bays;
        const t1 = (bay + 1) / bays;
        const pa: Pt = [a[0] + dx * t0, a[1] + dy * t0];
        const pb: Pt = [a[0] + dx * t1, a[1] + dy * t1];
        for (let floor = 0; floor < floors; floor++) {
          cells.push({
            buildingId: building.id,
            a: pa,
            b: pb,
            y0: partBase + floor * bandM,
            y1: partBase + (floor + 1) * bandM,
            outward,
            facing,
            areaM2: (length / bays) * bandM,
          });
        }
      }
    }
  }
  return cells;
}

export function facadeSunSampleForCell(cell: FacadeSunCell, index: number): DirectSunHoursSample {
  const [outE, outN] = cell.outward;
  return {
    id: `facade-${cell.buildingId}-${index}`,
    kind: "facade-bay",
    buildingId: cell.buildingId,
    east: (cell.a[0] + cell.b[0]) / 2 + outE * FACADE_WALL_OFFSET_M,
    north: (cell.a[1] + cell.b[1]) / 2 + outN * FACADE_WALL_OFFSET_M,
    yM: Math.min(cell.y0 + FACADE_SUN_SILL_M, cell.y1 - 0.02),
    outwardEast: outE,
    outwardNorth: outN,
    spanM: Math.hypot(cell.b[0] - cell.a[0], cell.b[1] - cell.a[1]),
  };
}

export function facadeSunMesh(
  cells: readonly FacadeSunCell[],
  hours: ArrayLike<number>,
): {
  wallPositions: Float32Array;
  wallColors: Float32Array;
  wallRanges: SunHoursFaceRange[];
  linePositions: Float32Array;
  lineRanges: SunHoursFaceRange[];
} {
  const positions: number[] = [];
  const colors: number[] = [];
  const lines: number[] = [];
  const wallRanges: SunHoursFaceRange[] = [];
  const lineRanges: SunHoursFaceRange[] = [];
  let index = 0;
  while (index < cells.length) {
    const buildingId = cells[index]!.buildingId;
    const start = positions.length / 3;
    const lineStart = lines.length / 3;
    while (index < cells.length && cells[index]!.buildingId === buildingId) {
      const cell = cells[index]!;
      const rgb = rgb01(facadeSunToneKey(hours[index] ?? 0));
      const corners = [
        planToWorld(cell.a[0], cell.a[1], cell.y0),
        planToWorld(cell.b[0], cell.b[1], cell.y0),
        planToWorld(cell.b[0], cell.b[1], cell.y1),
        planToWorld(cell.a[0], cell.a[1], cell.y1),
      ];
      for (const corner of [0, 1, 2, 0, 2, 3]) {
        positions.push(...corners[corner]!);
        colors.push(...rgb);
      }
      const outward = cell.outward;
      const lift = (p: Pt, y: number) =>
        planToWorld(p[0] + outward[0] * FACADE_LINE_OFFSET_M, p[1] + outward[1] * FACADE_LINE_OFFSET_M, y);
      lines.push(...lift(cell.a, cell.y1), ...lift(cell.b, cell.y1));
      index++;
    }
    wallRanges.push({ buildingId, start, count: positions.length / 3 - start });
    lineRanges.push({ buildingId, start: lineStart, count: lines.length / 3 - lineStart });
  }
  return {
    wallPositions: new Float32Array(positions),
    wallColors: new Float32Array(colors),
    wallRanges,
    linePositions: new Float32Array(lines),
    lineRanges,
  };
}

export function facadeSunRecords(
  cells: readonly FacadeSunCell[],
  hours: ArrayLike<number>,
  bayM: number,
  floorM: number,
): FacadeSunRecords {
  return {
    buildingIds: Int32Array.from(cells, (cell) => cell.buildingId),
    hours: Float32Array.from(cells, (_, index) => hours[index] ?? 0),
    areas: Float32Array.from(cells, (cell) => cell.areaM2),
    facing: Uint8Array.from(cells, (cell) => FACADE_FACINGS.indexOf(cell.facing)),
    bayM,
    floorM,
  };
}

export function facadeSunStats(records: FacadeSunRecords, buildingIds?: ReadonlySet<number>): FacadeSunStats | null {
  let areaM2 = 0;
  let at2 = 0;
  let at3 = 0;
  let none = 0;
  const facingArea = [0, 0, 0, 0];
  const facingAt2 = [0, 0, 0, 0];
  for (let index = 0; index < records.buildingIds.length; index++) {
    if (buildingIds && !buildingIds.has(records.buildingIds[index]!)) continue;
    const area = records.areas[index]!;
    const hours = records.hours[index]!;
    const facing = records.facing[index]!;
    areaM2 += area;
    facingArea[facing]! += area;
    if (hours >= FACADE_SUN_MARKS_H[0] - 1e-6) {
      at2 += area;
      facingAt2[facing]! += area;
    }
    if (hours >= FACADE_SUN_MARKS_H[1] - 1e-6) at3 += area;
    if (hours < FACADE_SUN_NONE_H) none += area;
  }
  if (!(areaM2 > 0)) return null;
  const byFacing = Object.fromEntries(
    FACADE_FACINGS.map((facing, index) => [facing, facingArea[index]! > 0 ? facingAt2[index]! / facingArea[index]! : null]),
  ) as Record<FacadeFacing, number | null>;
  return { areaM2, at2: at2 / areaM2, at3: at3 / areaM2, none: none / areaM2, byFacing };
}

export function facadeSunPercent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

export function facadeSunBenchmarkNote(region: string | null | undefined): string {
  return region === "nsw"
    ? "NSW ADG 4A: 70% of homes 2 h (Sydney, Newcastle, Wollongong) or 3 h elsewhere; at most 15% with none."
    : "Marks from the NSW ADG, for reference. Victoria has no sun-hours rule for living rooms.";
}

export function facadeSunFootnote(records: Pick<FacadeSunRecords, "bayM" | "floorM">): string {
  const metres = (value: number) => String(Math.round(value * 10) / 10);
  return `floors ~${metres(records.floorM)} m · bays ${metres(records.bayM)} m · 1 m above floor`;
}

export function facadeSunBlocksLine(stats: FacadeSunStats | null): string | null {
  return stats ? `Facade sun, 21 Jun: ${facadeSunPercent(stats.at2)} at 2 h+` : null;
}

export type FacadeSunScope = { label: string; ids: ReadonlySet<number> | undefined };

export function facadeSunScope(pickedIds: readonly number[], proposedIds: readonly number[]): FacadeSunScope {
  if (pickedIds.length > 0) {
    return {
      label: pickedIds.length === 1 ? "Picked building" : `${pickedIds.length} picked buildings`,
      ids: new Set(pickedIds),
    };
  }
  if (proposedIds.length > 0) return { label: "Proposed blocks", ids: new Set(proposedIds) };
  return { label: "All buildings in the cut", ids: undefined };
}

export function proposedBuildingIds(buildings: readonly BuildingFeat[]): number[] {
  return buildings.filter((building) => building.proposed && facadeSunReceiver(building)).map((building) => building.id);
}

export function facadeSunParams(params: SunHoursQualityParams, facadeFloors: boolean): SunHoursQualityParams {
  if (!facadeFloors || params.stepMinutes >= FACADE_SUN_STEP_MINUTES) return params;
  const scale = Math.min(FACADE_SUN_WALL_CAP_SCALE, FACADE_SUN_STEP_MINUTES / params.stepMinutes);
  return { ...params, stepMinutes: FACADE_SUN_STEP_MINUTES, wallSampleCap: Math.round(params.wallSampleCap * scale) };
}

export function facadeSunToneShares(stats: Pick<FacadeSunStats, "at2" | "at3">): number[] {
  return [stats.at3, Math.max(0, stats.at2 - stats.at3), Math.max(0, 1 - stats.at2)];
}
