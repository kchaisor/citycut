export const HEAT_DAYS_VERSION = 1;
export const SUMMER_MONTHS = [12, 1, 2];

const MISSING = { t: 99.9, rh: 999, rad: 9999, dir: 999, ms: 999 };

function num(value, missing) {
  const n = Number(value);
  if (!Number.isFinite(n) || n >= missing) return null;
  return n;
}

export function parseEpwTimeZone(text) {
  const line = text.split(/\r?\n/, 1)[0] ?? "";
  if (!line.startsWith("LOCATION,")) return null;
  const tz = Number(line.split(",")[8]);
  return Number.isFinite(tz) ? tz : null;
}

export function parseEpwHeatRows(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!/^\d{4},/.test(line)) continue;
    const p = line.split(",");
    if (p.length < 22) continue;
    rows.push({
      month: Number(p[1]),
      day: Number(p[2]),
      hour: Number(p[3]),
      t: num(p[6], MISSING.t),
      rh: num(p[8], MISSING.rh),
      ir: num(p[12], MISSING.rad),
      ghi: num(p[13], MISSING.rad),
      dni: num(p[14], MISSING.rad),
      dhi: num(p[15], MISSING.rad),
      dir: num(p[20], MISSING.dir),
      ms: num(p[21], MISSING.ms),
    });
  }
  return rows;
}

function groupDays(rows) {
  const days = new Map();
  for (const row of rows) {
    if (!SUMMER_MONTHS.includes(row.month)) continue;
    const key = row.month * 100 + row.day;
    const list = days.get(key) ?? [];
    list.push(row);
    days.set(key, list);
  }
  const complete = [];
  for (const list of days.values()) {
    if (list.length !== 24) continue;
    list.sort((a, b) => a.hour - b.hour);
    const ok = list.every((r) => r.t !== null && r.rh !== null && r.ghi !== null && r.dni !== null && r.dhi !== null && r.ms !== null);
    if (!ok) continue;
    complete.push({ month: list[0].month, day: list[0].day, maxC: Math.max(...list.map((r) => r.t)), hours: list });
  }
  return complete;
}

function compactDay(day) {
  const pick = (k, digits) => day.hours.map((r) => (r[k] === null ? null : Number(r[k].toFixed(digits))));
  return {
    month: day.month,
    day: day.day,
    maxC: Number(day.maxC.toFixed(1)),
    t: pick("t", 1),
    rh: pick("rh", 0),
    ir: pick("ir", 0),
    ghi: pick("ghi", 0),
    dni: pick("dni", 0),
    dhi: pick("dhi", 0),
    dir: pick("dir", 0),
    ms: pick("ms", 1),
  };
}

export function pickHeatDays(rows) {
  const days = groupDays(rows);
  if (days.length < 30) return null;
  const hot = days.reduce((best, d) => (d.maxC > best.maxC ? d : best));
  const sorted = [...days].map((d) => d.maxC).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const summer = days.reduce((best, d) => {
    const gap = Math.abs(d.maxC - median);
    const bestGap = Math.abs(best.maxC - median);
    if (gap !== bestGap) return gap < bestGap ? d : best;
    return d.month * 100 + d.day < best.month * 100 + best.day ? d : best;
  });
  return { hot: compactDay(hot), summer: compactDay(summer), summerMedianMaxC: Number(median.toFixed(1)) };
}
