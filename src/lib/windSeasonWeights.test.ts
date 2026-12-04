import { describe, expect, it } from "vitest";
import { sectorReferenceSpeedMs, windSeasonWeights } from "./windSeasonWeights";
import { WIND_SPEED_BIN_EDGES_MS } from "./windBins";
import type { WindRoseSeasonRecord } from "./windRoseData";

function record(sectors: number[][], calmPct: number): WindRoseSeasonRecord {
  return { calmPct, prevailingDirDeg: 0, meanSpeedMs: 3, sectors };
}

function emptySectors(): number[][] {
  return Array.from({ length: 16 }, () => [0, 0, 0, 0, 0]);
}

describe("windSeasonWeights", () => {
  it("sums to 1 with calm included", () => {
    const sectors = emptySectors();
    sectors[0] = [0.1, 0.2, 0.05, 0.01, 0.001];
    sectors[4] = [0.12, 0.08, 0.02, 0, 0];
    sectors[9] = [0.05, 0.1, 0.03, 0.002, 0];
    const weights = windSeasonWeights(record(sectors, 21.7), WIND_SPEED_BIN_EDGES_MS);
    const total = weights.calm + weights.bins.reduce((sum, bin) => sum + bin.weight, 0);
    expect(Math.abs(total - 1)).toBeLessThan(1e-9);
    expect(weights.calm).toBeGreaterThan(0);
  });

  it("uses the real Viewbank-style bin edges and an open top bin", () => {
    const sectors = emptySectors();
    sectors[2] = [0, 0, 0, 0, 1];
    const weights = windSeasonWeights(record(sectors, 0), WIND_SPEED_BIN_EDGES_MS);
    expect(weights.bins).toHaveLength(1);
    expect(weights.bins[0]!.openTop).toBe(true);
    expect(weights.bins[0]!.loMs).toBeCloseTo(40 / 3.6, 9);
  });
});

describe("sectorReferenceSpeedMs", () => {
  it("gives a direction's reference speed from its bins", () => {
    const sectors = emptySectors();
    sectors[3] = [0, 1, 0, 0, 0];
    const weights = windSeasonWeights(record(sectors, 50), WIND_SPEED_BIN_EDGES_MS);
    expect(sectorReferenceSpeedMs(weights, 3)).toBeCloseTo((10 / 3.6 + 20 / 3.6) / 2, 9);
    expect(sectorReferenceSpeedMs(weights, 4)).toBeNull();
  });
});
