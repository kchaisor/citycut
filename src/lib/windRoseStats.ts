import {
  sectorIndex,
  sectorLabel,
  type WindPeriodId,
  type WindPeriodStats,
} from "./windRose";
import {
  type SiteWindSelection,
  type WindRoseDaypartRecord,
  type WindRoseSeasonId,
  type WindRoseSeasonRecord,
} from "./windRoseData";
import type { WindDaypartId } from "./windDayparts";
import { WIND_SPEED_BIN_EDGES_MS } from "./windBins";

export function seasonDaypart(record: WindRoseSeasonRecord, daypart: WindDaypartId = "all"): WindRoseDaypartRecord | null {
  if (daypart === "all") {
    const { morning: _morning, afternoon: _afternoon, ...allDay } = record;
    return allDay;
  }
  return record[daypart] ?? null;
}

export function seasonRecord(
  selection: SiteWindSelection,
  period: WindPeriodId,
  daypart: WindDaypartId = "all",
): WindRoseDaypartRecord | null {
  if (period.startsWith("month-")) return null;
  const rec = selection.asset.stations.find((s) => s.id === selection.station.id);
  if (!rec) return null;
  return seasonDaypart(rec.seasons[period as WindRoseSeasonId], daypart);
}

export function analyzeSiteWind(
  selection: SiteWindSelection,
  period: WindPeriodId,
  daypart: WindDaypartId = "all",
): WindPeriodStats | null {
  const record = seasonRecord(selection, period, daypart);
  if (!record) return null;
  const sectorTotals = record.sectors.map((bins) => bins.reduce((a, b) => a + b, 0));
  const windyHoursFrac = sectorTotals.reduce((a, b) => a + b, 0);
  const prevailingSector = sectorIndex(record.prevailingDirDeg);
  const meanKmh = record.meanSpeedMs * 3.6;

  return {
    period,
    totalHours: 1,
    calmHours: record.calmPct / 100,
    calmPercent: record.calmPct,
    sectorFrequency: sectorTotals.map((f) => (windyHoursFrac > 0 ? f / windyHoursFrac : 0)),
    prevailingSector,
    prevailingLabel: sectorLabel(prevailingSector, true),
    prevailingMedianKmh: meanKmh,
    prevailingMeanSpeedMs: record.meanSpeedMs,
    sectorSpeedBins: record.sectors,
    speedBinEdgesMs: selection.asset.speedBinEdgesMs,
  };
}

export function stackedSectorArmLength(stats: WindPeriodStats, sector: number): number {
  const bins = stats.sectorSpeedBins?.[sector];
  if (!bins) return stats.sectorFrequency[sector] ?? 0;
  return bins.reduce((a, b) => a + b, 0);
}