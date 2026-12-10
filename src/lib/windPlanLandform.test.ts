import { describe, expect, it } from "vitest";
import { sectorIndex } from "./windRose";
import {
  crestSpeedUp,
  landformFactors,
  landformIsFlat,
  landformRise,
  leeShelter,
  LANDFORM_LEE_MAX,
  LANDFORM_SPEEDUP_MAX,
} from "./windPlanLandform";

const cols = 120;
const rows = 120;
const cellM = 4;
const grid = { cols, rows, cellM, originE: -(cols * cellM) / 2, originN: -(rows * cellM) / 2 };

function ridgeGround(heightM: number): Float32Array {
  const ground = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    const d = Math.abs(j - 60) * cellM;
    for (let i = 0; i < cols; i++) ground[j * cols + i] = 2 + Math.max(0, heightM * (1 - d / 40));
  }
  return ground;
}

const at = (values: Float32Array, i: number, j: number) => values[j * cols + i]!;

describe("plan wind landform", () => {
  it("leaves flat ground alone", () => {
    const flat = new Float32Array(cols * rows).fill(3);
    expect(landformIsFlat(landformRise(flat, cols, rows, cellM))).toBe(true);
  });

  it("measures a ridge against its surroundings, not sea level", () => {
    const ground = ridgeGround(12).map((z) => z + 40);
    const rise = landformRise(ground, cols, rows, cellM);
    expect(landformIsFlat(rise)).toBe(false);
    expect(at(rise, 60, 60)).toBeGreaterThan(8);
    expect(Math.abs(at(rise, 60, 5))).toBeLessThan(2);
  });

  it("speeds up the crest and shelters the lee of a south wind", () => {
    const rise = landformRise(ridgeGround(12), cols, rows, cellM);
    const factors = landformFactors(rise, grid, sectorIndex(180));
    expect(at(factors, 60, 58)).toBeGreaterThan(1.05);
    expect(at(factors, 60, 75)).toBeLessThan(0.9);
    expect(at(factors, 60, 30)).toBeCloseTo(1, 2);
    expect(at(factors, 60, 115)).toBeGreaterThan(at(factors, 60, 75));
  });

  it("moves the shelter to the other side when the wind turns", () => {
    const rise = landformRise(ridgeGround(12), cols, rows, cellM);
    const factors = landformFactors(rise, grid, sectorIndex(0));
    expect(at(factors, 60, 45)).toBeLessThan(0.9);
    expect(at(factors, 60, 75)).toBeGreaterThan(0.95);
  });

  it("keeps the rules mild", () => {
    expect(crestSpeedUp(50, 1)).toBeLessThanOrEqual(LANDFORM_SPEEDUP_MAX);
    expect(crestSpeedUp(1, 0.5)).toBe(1);
    expect(crestSpeedUp(10, -0.2)).toBe(1);
    expect(leeShelter(30, 0)).toBeCloseTo(LANDFORM_LEE_MAX);
    expect(leeShelter(10, 100)).toBe(0);
    expect(leeShelter(1.5, 1)).toBe(0);
  });
});
