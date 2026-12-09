import type { CityModel } from "../types";
import type { GroundWindRasterGrid } from "./groundWindField";
import { onModelSite } from "./massingContext";
import { sampleTerrain } from "./terrain";
import { downwindFromSector } from "./windRose";

export const LANDFORM_BASE_WINDOW_M = 200;
export const LANDFORM_MIN_RISE_M = 2;
export const LANDFORM_LEE_MAX = 0.3;
export const LANDFORM_LEE_FULL_RISE_M = 10;
export const LANDFORM_LEE_HEIGHTS = 10;
export const LANDFORM_LEE_MAX_M = 200;
export const LANDFORM_UPSLOPE_M = 50;
export const LANDFORM_SPEEDUP_MAX = 1.3;
const PEDESTRIAN_Z_M = 1.5;

export function landformGround(model: CityModel, grid: GroundWindRasterGrid): Float32Array | null {
  const terrain = model.terrain;
  if (!terrain) return null;
  const { cols, rows, cellM, originE, originN } = grid;
  const ground = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    const north = originN + (j + 0.5) * cellM;
    for (let i = 0; i < cols; i++) {
      const east = originE + (i + 0.5) * cellM;
      ground[j * cols + i] = onModelSite(terrain, east, north, model.sideM) ? sampleTerrain(terrain, east, north, model.sideM) : NaN;
    }
  }
  return ground;
}

export function landformRise(ground: Float32Array, cols: number, rows: number, cellM: number): Float32Array {
  const w = cols + 1;
  const sum = new Float64Array(w * (rows + 1));
  const count = new Float64Array(w * (rows + 1));
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const z = ground[j * cols + i]!;
      const known = Number.isFinite(z) ? 1 : 0;
      const at = (j + 1) * w + i + 1;
      sum[at] = (known ? z : 0) + sum[at - 1]! + sum[at - w]! - sum[at - w - 1]!;
      count[at] = known + count[at - 1]! + count[at - w]! - count[at - w - 1]!;
    }
  }
  const r = Math.max(1, Math.round(LANDFORM_BASE_WINDOW_M / 2 / cellM));
  const rise = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    const j0 = Math.max(0, j - r);
    const j1 = Math.min(rows, j + r + 1);
    for (let i = 0; i < cols; i++) {
      const z = ground[j * cols + i]!;
      if (!Number.isFinite(z)) continue;
      const i0 = Math.max(0, i - r);
      const i1 = Math.min(cols, i + r + 1);
      const box = (t: Float64Array) => t[j1 * w + i1]! - t[j0 * w + i1]! - t[j1 * w + i0]! + t[j0 * w + i0]!;
      rise[j * cols + i] = z - box(sum) / box(count);
    }
  }
  return rise;
}

export function landformIsFlat(rise: Float32Array): boolean {
  for (let idx = 0; idx < rise.length; idx++) if (Math.abs(rise[idx]!) >= LANDFORM_MIN_RISE_M) return false;
  return true;
}

export function crestSpeedUp(riseM: number, upwindSlope: number): number {
  if (riseM < LANDFORM_MIN_RISE_M || upwindSlope <= 0) return 1;
  const lu = riseM / (2 * upwindSlope);
  const l1 = Math.max(0.36 * lu, 0.4 * riseM);
  return Math.min(LANDFORM_SPEEDUP_MAX, 1 + riseM / (3.5 * (PEDESTRIAN_Z_M + l1)));
}

export function leeShelter(dropM: number, distanceM: number): number {
  if (dropM < LANDFORM_MIN_RISE_M) return 0;
  const reach = LANDFORM_LEE_HEIGHTS * dropM;
  if (distanceM >= reach) return 0;
  return LANDFORM_LEE_MAX * Math.min(1, dropM / LANDFORM_LEE_FULL_RISE_M) * (1 - distanceM / reach);
}

export function landformFactors(rise: Float32Array, grid: GroundWindRasterGrid, sector: number): Float32Array {
  const { cols, rows, cellM } = grid;
  const down = downwindFromSector(sector);
  let tallest = 0;
  for (let idx = 0; idx < rise.length; idx++) if (rise[idx]! > tallest) tallest = rise[idx]!;
  const steps = Math.ceil(Math.min(LANDFORM_LEE_MAX_M, LANDFORM_LEE_HEIGHTS * tallest) / cellM);
  const riseAt = (i: number, j: number) => {
    const ci = Math.min(cols - 1, Math.max(0, Math.round(i)));
    const cj = Math.min(rows - 1, Math.max(0, Math.round(j)));
    return rise[cj * cols + ci]!;
  };
  const upCells = LANDFORM_UPSLOPE_M / cellM;
  const factors = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const here = rise[j * cols + i]!;
      const slope = (here - riseAt(i - down.east * upCells, j - down.north * upCells)) / LANDFORM_UPSLOPE_M;
      let shelter = 0;
      for (let k = 1; k <= steps; k++) {
        const s = leeShelter(riseAt(i - down.east * k, j - down.north * k) - here, k * cellM);
        if (s > shelter) shelter = s;
      }
      factors[j * cols + i] = crestSpeedUp(here, slope) * (1 - shelter);
    }
  }
  return factors;
}
