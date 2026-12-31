import { solar_gain } from "jsthermalcomfort/lib/esm/models/solar_gain.js";
import { utci } from "jsthermalcomfort/lib/esm/models/utci.js";
import type { CityModel, Pt, Ring, TreeFeat } from "../types";
import { planShadowOffset, planShadowRings } from "./buildingShadows";
import type { HeatDay, HeatWeather } from "./heatDays";
import { heatDayYear } from "./heatDays";
import { OPEN_CELL_M, insideBuilding, openCellWalls, openSpaceScene, type OpenSpaceScene } from "./openSpace";
import { frameHalfExtents, pointInSiteFrame, type FrameGroundSize } from "./siteFrame";
import { sunAtMelbourneLocal, type SolarSample } from "./solar";
import { pointInRing } from "./useCascade";
import { WIND_PLAN_DISPLAY_SIGMA_M, gaussianBlur, type WindPlanGeometry } from "./windPlanField";

export const HEAT_GRID_M = 2;
export const HEAT_MAX_POINTS = 70000;
export const HEAT_FIRST_HOUR = 9;
export const HEAT_LAST_HOUR = 19;
export const HEAT_DEFAULT_HOUR = 15;
export const HEAT_BAND_EDGES_C = [26, 32, 38, 46] as const;
export const HEAT_HEADLINE_C = 32;
export const HEAT_RAMP_ANCHORS_C = [20, 29, 35, 42, 49] as const;
export const HEAT_BAND_NAMES = ["No heat stress", "Moderate", "Strong", "Very strong", "Extreme"] as const;
export const TREE_SUN_TRANSMITTANCE = 0.15;
export const TREE_SKY_FACTOR = 0.3;
export const SKY_RAYS = 16;
export const SKY_REACH_M = 60;
export const GROUND_ALBEDO = 0.2;
export const BODY_SUN_ABSORPTANCE = 0.7;
export const BODY_FACING_DEG = 90;
export const UTCI_WIND_MIN_MS = 0.5;
export const UTCI_WIND_MAX_MS = 17;

const SIGMA = 5.670374419e-8;
const KELVIN = 273.15;
const BODY_LONGWAVE_ABSORPTANCE = 0.95;
const RADIATIVE_COEFF = 6;

export type HeatShade = 0 | 1 | 2;

export type HeatGround = {
  stepM: number;
  points: Pt[];
  sky: Float32Array;
  canopy: Uint8Array;
};

export type HeatBand = { fromC: number | null; toC: number | null; cells: number; share: number };

export type HeatResult = {
  hour: number;
  weather: HeatWeather;
  sunAltDeg: number;
  stepM: number;
  points: Pt[];
  utciC: Float32Array;
  mrtC: Float32Array;
  windMs: Float32Array;
  shade: Uint8Array;
  sky: Float32Array;
  bandOf: Uint8Array;
  bands: HeatBand[];
  headlineShare: number;
  shadedShare: number;
  canopyShare: number;
  meanSunC: number | null;
  meanShadeC: number | null;
};

export type HeatSpot = {
  at: Pt;
  utciC: number;
  band: number;
  mrtC: number;
  windMs: number;
  shade: HeatShade;
  sky: number;
};

export function heatBandIndex(utciC: number): number {
  const i = HEAT_BAND_EDGES_C.findIndex((edge) => utciC < edge);
  return i === -1 ? HEAT_BAND_EDGES_C.length : i;
}

export function heatRampPosition(utciC: number): { band: number; t: number } {
  const a = HEAT_RAMP_ANCHORS_C;
  if (utciC <= a[0]) return { band: 0, t: 0 };
  for (let i = 0; i < a.length - 1; i++) {
    if (utciC < a[i + 1]!) return { band: i, t: (utciC - a[i]!) / (a[i + 1]! - a[i]!) };
  }
  return { band: a.length - 1, t: 0 };
}

export function heatGridStep(model: Pick<CityModel, "sideM" | "widthM" | "heightM">): number {
  const w = model.widthM ?? model.sideM;
  const h = model.heightM ?? model.sideM;
  const cells = (w * h) / (HEAT_GRID_M * HEAT_GRID_M);
  return cells <= HEAT_MAX_POINTS ? HEAT_GRID_M : Math.ceil(Math.sqrt((w * h) / HEAT_MAX_POINTS));
}

function crownRadius(tree: TreeFeat): number {
  return Math.max(0.5, tree.crown_diameter_m / 2);
}

export function maxElevationTan(scene: OpenSpaceScene, o: Pt, dx: number, dy: number, reachM: number): number {
  let cx = Math.floor(o[0] / OPEN_CELL_M);
  let cy = Math.floor(o[1] / OPEN_CELL_M);
  const stepX = dx > 0 ? 1 : -1;
  const stepY = dy > 0 ? 1 : -1;
  const tDeltaX = dx !== 0 ? Math.abs(OPEN_CELL_M / dx) : Infinity;
  const tDeltaY = dy !== 0 ? Math.abs(OPEN_CELL_M / dy) : Infinity;
  let tMaxX = dx !== 0 ? ((dx > 0 ? (cx + 1) * OPEN_CELL_M : cx * OPEN_CELL_M) - o[0]) / dx : Infinity;
  let tMaxY = dy !== 0 ? ((dy > 0 ? (cy + 1) * OPEN_CELL_M : cy * OPEN_CELL_M) - o[1]) / dy : Infinity;
  let best = 0;
  let tCell = 0;
  while (tCell < reachM) {
    for (const w of openCellWalls(scene, cx, cy) ?? []) {
      const wall = scene.walls[w]!;
      const ex = wall.b[0] - wall.a[0];
      const ey = wall.b[1] - wall.a[1];
      const denom = dx * ey - dy * ex;
      if (Math.abs(denom) < 1e-12) continue;
      const ox = wall.a[0] - o[0];
      const oy = wall.a[1] - o[1];
      const t = (ox * ey - oy * ex) / denom;
      if (t <= 0.05 || t > reachM) continue;
      const u = (ox * dy - oy * dx) / denom;
      if (u < 0 || u > 1) continue;
      best = Math.max(best, wall.heightM / t);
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

const SKY_DIRS: readonly Pt[] = Array.from({ length: SKY_RAYS }, (_, i) => {
  const a = (i / SKY_RAYS) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a)] as Pt;
});

export function skyViewFactor(scene: OpenSpaceScene, p: Pt, reachM = SKY_REACH_M): number {
  let sum = 0;
  for (const [dx, dy] of SKY_DIRS) {
    const tan = maxElevationTan(scene, p, dx, dy, reachM);
    sum += 1 / (1 + tan * tan);
  }
  return sum / SKY_RAYS;
}

function underCrown(trees: readonly TreeFeat[], p: Pt): boolean {
  return trees.some((tree) => {
    const r = crownRadius(tree);
    return (p[0] - tree.at[0]) ** 2 + (p[1] - tree.at[1]) ** 2 <= r * r;
  });
}

export type HeatJob<T> = { step: (budgetMs: number) => boolean; result: () => T | null };

export function createHeatGroundJob(
  model: Pick<CityModel, "buildings" | "trees" | "sideM" | "widthM" | "heightM" | "frameShape">,
): HeatJob<HeatGround> {
  const shape = model.frameShape ?? "square";
  const size: FrameGroundSize = { widthM: model.widthM ?? model.sideM, heightM: model.heightM ?? model.sideM };
  const { halfW, halfH } = frameHalfExtents(model.sideM, shape, size);
  const stepM = heatGridStep(model);
  const scene = openSpaceScene(model.buildings);
  const trees = model.trees ?? [];
  const treeCells = new Map<string, TreeFeat[]>();
  for (const tree of trees) {
    const r = crownRadius(tree);
    for (let cx = Math.floor((tree.at[0] - r) / OPEN_CELL_M); cx <= Math.floor((tree.at[0] + r) / OPEN_CELL_M); cx++) {
      for (let cy = Math.floor((tree.at[1] - r) / OPEN_CELL_M); cy <= Math.floor((tree.at[1] + r) / OPEN_CELL_M); cy++) {
        const k = `${cx},${cy}`;
        const list = treeCells.get(k);
        if (list) list.push(tree);
        else treeCells.set(k, [tree]);
      }
    }
  }
  const points: Pt[] = [];
  const sky: number[] = [];
  const canopy: number[] = [];
  let x = -halfW + stepM / 2;
  let result: HeatGround | null = null;
  return {
    step(budgetMs) {
      if (result) return true;
      const start = performance.now();
      while (x < halfW) {
        for (let y = -halfH + stepM / 2; y < halfH; y += stepM) {
          const p: Pt = [x, y];
          if (!pointInSiteFrame(p, model.sideM, shape, size) || insideBuilding(scene, p)) continue;
          const near = treeCells.get(`${Math.floor(x / OPEN_CELL_M)},${Math.floor(y / OPEN_CELL_M)}`) ?? [];
          const covered = near.length > 0 && underCrown(near, p);
          points.push(p);
          sky.push(skyViewFactor(scene, p) * (covered ? TREE_SKY_FACTOR : 1));
          canopy.push(covered ? 1 : 0);
        }
        x += stepM;
        if (performance.now() - start >= budgetMs) return false;
      }
      result = { stepM, points, sky: Float32Array.from(sky), canopy: Uint8Array.from(canopy) };
      return true;
    },
    result: () => result,
  };
}

function markRings(ground: HeatGround, rings: Ring[][], shade: Uint8Array) {
  for (const polygon of rings) {
    const outer = polygon[0];
    if (!outer || outer.length < 3) continue;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [px, py] of outer) {
      minX = Math.min(minX, px);
      maxX = Math.max(maxX, px);
      minY = Math.min(minY, py);
      maxY = Math.max(maxY, py);
    }
    for (let i = 0; i < ground.points.length; i++) {
      const p = ground.points[i]!;
      if (shade[i] === 1 || p[0] < minX || p[0] > maxX || p[1] < minY || p[1] > maxY) continue;
      if (pointInRing(p, outer) && !polygon.slice(1).some((hole) => pointInRing(p, hole))) shade[i] = 1;
    }
  }
}

function markTreeShadows(ground: HeatGround, trees: readonly TreeFeat[], sample: SolarSample, shade: Uint8Array) {
  const alt = (sample.altitudeDeg * Math.PI) / 180;
  const sinAlt = Math.max(0.05, Math.sin(alt));
  for (const tree of trees) {
    const r = crownRadius(tree);
    const centreZ = Math.max(r, tree.height_m - r);
    const offset = planShadowOffset(sample, centreZ);
    if (!offset) continue;
    const cx = tree.at[0] + offset[0];
    const cy = tree.at[1] + offset[1];
    const len = Math.hypot(offset[0], offset[1]) || 1;
    const ux = offset[0] / len;
    const uy = offset[1] / len;
    const major = r / sinAlt;
    for (let i = 0; i < ground.points.length; i++) {
      if (shade[i] !== 0) continue;
      const p = ground.points[i]!;
      const dx = p[0] - cx;
      const dy = p[1] - cy;
      if (Math.abs(dx) > major || Math.abs(dy) > major) continue;
      const along = dx * ux + dy * uy;
      const across = -dx * uy + dy * ux;
      if ((along / major) ** 2 + (across / r) ** 2 <= 1) shade[i] = 2;
    }
  }
}

export function skyTemperatureC(weather: HeatWeather): number {
  if (weather.skyIrWm2 == null || weather.skyIrWm2 <= 0) return weather.airC;
  return (weather.skyIrWm2 / SIGMA) ** 0.25 - KELVIN;
}

export function meanRadiantTemperatureC(
  weather: HeatWeather,
  sunAltDeg: number,
  sky: number,
  sunTransmittance: number,
): number {
  const ta = weather.airC + KELVIN;
  const ts = skyTemperatureC(weather) + KELVIN;
  const skyShare = 0.5 * sky;
  const longwave = (skyShare * ts ** 4 + (1 - skyShare) * ta ** 4) ** 0.25 - KELVIN;
  if (sunAltDeg <= 0) return longwave;
  const alt = Math.min(90, sunAltDeg);
  const direct =
    sunTransmittance > 0 && weather.dniWm2 > 0
      ? solar_gain(alt, BODY_FACING_DEG, weather.dniWm2 * sunTransmittance, 1, 0, 1, BODY_SUN_ABSORPTANCE, "standing", 0).delta_mrt
      : 0;
  const groundSun = weather.dhiWm2 * sky + weather.dniWm2 * Math.sin((alt * Math.PI) / 180) * sunTransmittance;
  const scatter = 0.5 * sky * weather.dhiWm2 + 0.5 * GROUND_ALBEDO * groundSun;
  const diffuse = (scatter * BODY_SUN_ABSORPTANCE) / (BODY_LONGWAVE_ABSORPTANCE * RADIATIVE_COEFF);
  return longwave + direct + diffuse;
}

export function utciC(airC: number, mrtC: number, windMs: number, rh: number): number {
  const v = Math.min(UTCI_WIND_MAX_MS, Math.max(UTCI_WIND_MIN_MS, windMs));
  const tr = airC + Math.min(70, Math.max(-30, mrtC - airC));
  return utci(airC, tr, v, rh, "SI", false, true).utci;
}

export type HeatWind = { geometry: WindPlanGeometry; ratio: Float32Array };

export function smoothedWind(wind: HeatWind): HeatWind {
  const { cols, rows, cellM } = wind.geometry;
  return { geometry: wind.geometry, ratio: gaussianBlur(wind.ratio, cols, rows, WIND_PLAN_DISPLAY_SIGMA_M / cellM) };
}

function windCell(wind: HeatWind | null, p: Pt): { ratio: number; water: boolean } {
  if (!wind) return { ratio: 1, water: false };
  const { cols, rows, cellM, originE, originN, water } = wind.geometry;
  const i = Math.floor((p[0] - originE) / cellM);
  const j = Math.floor((p[1] - originN) / cellM);
  if (i < 0 || j < 0 || i >= cols || j >= rows) return { ratio: 1, water: false };
  const idx = j * cols + i;
  return { ratio: wind.ratio[idx] ?? 1, water: water[idx] === 1 };
}

export function measureHeat(
  model: CityModel,
  ground: HeatGround,
  day: HeatDay,
  hour: number,
  weather: HeatWeather,
  wind: HeatWind | null,
): HeatResult {
  const { lon, lat } = model.center;
  const input = { lat, lon, year: heatDayYear(day.month), month: day.month, day: day.day, hour, minute: 0 };
  const sample = sunAtMelbourneLocal(lat, lon, input.year, input.month, input.day, hour, 0);
  const keep: number[] = [];
  ground.points.forEach((p, i) => {
    if (!windCell(wind, p).water) keep.push(i);
  });
  const land: HeatGround = {
    stepM: ground.stepM,
    points: keep.map((i) => ground.points[i]!),
    sky: Float32Array.from(keep.map((i) => ground.sky[i]!)),
    canopy: Uint8Array.from(keep.map((i) => ground.canopy[i]!)),
  };
  const n = land.points.length;
  const shade = new Uint8Array(n);
  if (sample.aboveHorizon) {
    markRings(land, planShadowRings(model, input, true), shade);
    markTreeShadows(land, model.trees ?? [], sample, shade);
  }
  const utciOut = new Float32Array(n);
  const mrtOut = new Float32Array(n);
  const windOut = new Float32Array(n);
  const bandOf = new Uint8Array(n);
  const counts = new Array<number>(HEAT_BAND_EDGES_C.length + 1).fill(0);
  let hot = 0;
  let shaded = 0;
  let covered = 0;
  let sunSum = 0;
  let shadeSum = 0;
  for (let i = 0; i < n; i++) {
    const p = land.points[i]!;
    const transmittance = !sample.aboveHorizon || shade[i] === 1 ? 0 : shade[i] === 2 ? TREE_SUN_TRANSMITTANCE : 1;
    const mrt = meanRadiantTemperatureC(weather, sample.altitudeDeg, land.sky[i]!, transmittance);
    const v = weather.windMs * windCell(wind, p).ratio;
    const u = utciC(weather.airC, mrt, v, weather.rh);
    utciOut[i] = u;
    mrtOut[i] = mrt;
    windOut[i] = Math.max(UTCI_WIND_MIN_MS, v);
    const band = heatBandIndex(u);
    bandOf[i] = band;
    counts[band]! += 1;
    if (u >= HEAT_HEADLINE_C) hot += 1;
    if (shade[i] !== 0) {
      shaded += 1;
      shadeSum += u;
    } else sunSum += u;
    if (land.canopy[i] === 1) covered += 1;
  }
  const bands: HeatBand[] = counts.map((cells, i) => ({
    fromC: i === 0 ? null : HEAT_BAND_EDGES_C[i - 1]!,
    toC: i < HEAT_BAND_EDGES_C.length ? HEAT_BAND_EDGES_C[i]! : null,
    cells,
    share: n > 0 ? cells / n : 0,
  }));
  return {
    hour,
    weather,
    sunAltDeg: sample.altitudeDeg,
    stepM: land.stepM,
    points: land.points,
    utciC: utciOut,
    mrtC: mrtOut,
    windMs: windOut,
    shade,
    sky: land.sky,
    bandOf,
    bands,
    headlineShare: n > 0 ? hot / n : 0,
    shadedShare: n > 0 ? shaded / n : 0,
    canopyShare: n > 0 ? covered / n : 0,
    meanSunC: n - shaded > 0 ? sunSum / (n - shaded) : null,
    meanShadeC: shaded > 0 ? shadeSum / shaded : null,
  };
}

export function heatSpotAt(result: HeatResult, at: Pt): HeatSpot | null {
  const half = result.stepM / 2;
  let best = -1;
  let bestD = Infinity;
  result.points.forEach((p, i) => {
    const d = Math.max(Math.abs(p[0] - at[0]), Math.abs(p[1] - at[1]));
    if (d <= half * 1.01 && d < bestD) {
      best = i;
      bestD = d;
    }
  });
  if (best < 0) return null;
  return {
    at: result.points[best]!,
    utciC: result.utciC[best]!,
    band: result.bandOf[best]!,
    mrtC: result.mrtC[best]!,
    windMs: result.windMs[best]!,
    shade: result.shade[best]! as HeatShade,
    sky: result.sky[best]!,
  };
}

export function compassLabel(deg: number | null): string {
  if (deg == null) return "calm";
  const names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return names[Math.round((((deg % 360) + 360) % 360) / 45) % 8]!;
}
