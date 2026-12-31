import { melbourneLocalToUtc } from "./solar";

export const HEAT_DAYS_DIR = "heat/stations";
export const HEAT_DAY_IDS = ["hot", "summer"] as const;
export type HeatDayId = (typeof HEAT_DAY_IDS)[number];

export type HeatDay = {
  month: number;
  day: number;
  maxC: number;
  t: (number | null)[];
  rh: (number | null)[];
  ir: (number | null)[];
  ghi: (number | null)[];
  dni: (number | null)[];
  dhi: (number | null)[];
  dir: (number | null)[];
  ms: (number | null)[];
};

export type HeatStation = {
  version: number;
  id: string;
  name: string;
  sourceZip: string;
  tzHours: number;
  hot: HeatDay;
  summer: HeatDay;
  summerMedianMaxC: number;
};

export type HeatWeather = {
  airC: number;
  rh: number;
  skyIrWm2: number | null;
  ghiWm2: number;
  dniWm2: number;
  dhiWm2: number;
  windDirDeg: number | null;
  windMs: number;
};

const SERIES = ["t", "rh", "ir", "ghi", "dni", "dhi", "dir", "ms"] as const;

function validDay(day: unknown): day is HeatDay {
  if (!day || typeof day !== "object") return false;
  const d = day as Record<string, unknown>;
  return (
    typeof d.month === "number" &&
    typeof d.day === "number" &&
    typeof d.maxC === "number" &&
    SERIES.every((key) => Array.isArray(d[key]) && (d[key] as unknown[]).length === 24)
  );
}

export function parseHeatStation(raw: unknown, expectedId: string): HeatStation | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<HeatStation>;
  if (s.id !== expectedId || typeof s.tzHours !== "number" || !validDay(s.hot) || !validDay(s.summer)) return null;
  return s as HeatStation;
}

export function heatStationUrl(stationId: string, baseUrl: string = import.meta.env.BASE_URL): string {
  return `${baseUrl}${HEAT_DAYS_DIR}/${stationId}.json`;
}

export async function loadHeatStation(stationId: string, fetchImpl: typeof fetch = fetch): Promise<HeatStation | null> {
  if (!/^[A-Za-z0-9._-]{1,32}$/.test(stationId)) return null;
  try {
    const res = await fetchImpl(heatStationUrl(stationId));
    if (!res.ok) return null;
    return parseHeatStation(await res.json(), stationId);
  } catch {
    return null;
  }
}

export function heatDayYear(month: number): number {
  return month === 12 ? 2026 : 2027;
}

export function daylightSavingHours(day: Pick<HeatDay, "month" | "day">, clockHour: number, tzHours: number): number {
  const year = heatDayYear(day.month);
  const utc = melbourneLocalToUtc(year, day.month, day.day, clockHour, 0).getTime();
  const offset = (Date.UTC(year, day.month - 1, day.day, clockHour) - utc) / 3_600_000;
  return Math.max(0, Math.round(offset - tzHours));
}

function at(series: (number | null)[], pos: number): number | null {
  const i0 = Math.max(0, Math.min(23, Math.floor(pos)));
  const i1 = Math.max(0, Math.min(23, i0 + 1));
  const f = Math.max(0, Math.min(1, pos - i0));
  const a = series[i0];
  const b = series[i1];
  if (a == null) return b ?? null;
  if (b == null) return a;
  return a + (b - a) * f;
}

function angleAt(series: (number | null)[], pos: number): number | null {
  const i = Math.max(0, Math.min(23, Math.round(pos)));
  return series[i] ?? null;
}

export function heatWeatherAt(day: HeatDay, clockHour: number, tzHours: number): HeatWeather | null {
  const standardHour = clockHour - daylightSavingHours(day, clockHour, tzHours);
  const pos = standardHour - 0.5;
  const airC = at(day.t, pos);
  const rh = at(day.rh, pos);
  const ghi = at(day.ghi, pos);
  const dni = at(day.dni, pos);
  const dhi = at(day.dhi, pos);
  const ms = at(day.ms, pos);
  if (airC == null || rh == null || ghi == null || dni == null || dhi == null || ms == null) return null;
  return {
    airC,
    rh,
    skyIrWm2: at(day.ir, pos),
    ghiWm2: ghi,
    dniWm2: dni,
    dhiWm2: dhi,
    windDirDeg: angleAt(day.dir, pos),
    windMs: ms,
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function heatDayLabel(day: Pick<HeatDay, "month" | "day">): string {
  return `${day.day} ${MONTHS[day.month - 1]}`;
}
