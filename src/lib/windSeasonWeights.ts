import { WIND_SECTOR_COUNT } from "./windRose";
import type { WindRoseSeasonRecord } from "./windRoseData";

export type WindSpeedBin = {
  sector: number;
  loMs: number;
  hiMs: number;
  openTop: boolean;
  weight: number;
};

export type WindSeasonWeights = {
  calm: number;
  calmTopMs: number;
  bins: WindSpeedBin[];
};

export function windSeasonWeights(record: WindRoseSeasonRecord, edgesMs: readonly number[]): WindSeasonWeights {
  const bins: WindSpeedBin[] = [];
  let total = Math.max(0, record.calmPct / 100);
  for (let sector = 0; sector < WIND_SECTOR_COUNT; sector++) {
    const freqs = record.sectors[sector] ?? [];
    for (let band = 0; band < freqs.length; band++) {
      const weight = freqs[band] ?? 0;
      if (!(weight > 0)) continue;
      const loMs = edgesMs[band]!;
      const openTop = band + 2 >= edgesMs.length;
      const hiMs = openTop ? loMs + (loMs - (edgesMs[band - 1] ?? 0)) : edgesMs[band + 1]!;
      bins.push({ sector, loMs, hiMs, openTop, weight });
      total += weight;
    }
  }
  if (total <= 0) return { calm: 0, calmTopMs: edgesMs[0] ?? 0, bins: [] };
  for (const bin of bins) bin.weight /= total;
  return { calm: Math.max(0, record.calmPct / 100) / total, calmTopMs: edgesMs[0] ?? 0, bins };
}

export function binMeanMs(bin: Pick<WindSpeedBin, "loMs" | "hiMs" | "openTop">): number {
  return bin.openTop ? bin.hiMs : (bin.loMs + bin.hiMs) / 2;
}

export function sectorReferenceSpeedMs(weights: WindSeasonWeights, sector: number): number | null {
  let mass = 0;
  let sum = 0;
  for (const bin of weights.bins) {
    if (bin.sector !== sector) continue;
    mass += bin.weight;
    sum += bin.weight * binMeanMs(bin);
  }
  return mass > 0 ? sum / mass : null;
}
