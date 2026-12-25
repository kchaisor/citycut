import { normaliseZoneCode } from "./buildingUse";
import { centroidOf, type StandardRules } from "./masterPlan";
import { pointInRing } from "./useCascade";
import { openRing } from "./geo";
import type { Pt } from "../types";

export const VIC_STANDARDS = {
  source: "Victoria Planning Provisions clauses 55, 57 and 58 (VC330)",
  largeSite: { areaM2: 1000, frontageM: 20 },
  coverage: { NRZ: 0.6, TZ: 0.6, GRZ: 0.65, RGZ: 0.7, MUZ: 0.7, HCTZ: 0.7, c57: 0.7 } as Record<string, number>,
  heightM: {
    NRZ: { base: 9 },
    GRZ: { base: 11 },
    HCTZ2: { base: 11, large: 13.5 },
    HCTZ1: { base: 13.5, large: 21.5 },
    RGZ: { base: 13.5 },
  } as Record<string, { base: number; large?: number }>,
  c55: { frontM: 4, sideBaseM: 1, sideLowFromM: 3.6, sideLowToM: 6.9, sideLowRate: 0.3, sideHighRate: 1, flatSideM: 3, flatSideHighM: 4.5, southM: 6, southHighM: 9, highAboveM: 11 },
  c57: { frontM: 4.5, sideM: 4.5, southM: 6, southHighM: 12, highAboveM: 13.5, separationM: 9 },
  zones57: ["MUZ", "RGZ", "HCTZ", "TZ"],
  zones58: ["C1Z", "C2Z", "ACZ", "CCZ", "DZ", "CDZ", "PDZ"],
  residential: ["NRZ", "GRZ", "RGZ", "MUZ", "HCTZ", "TZ"],
  zoneNames: {
    NRZ: "Neighbourhood Residential",
    GRZ: "General Residential",
    RGZ: "Residential Growth",
    MUZ: "Mixed Use",
    HCTZ: "Housing Choice and Transport",
    TZ: "Township",
    C1Z: "Commercial 1",
    C2Z: "Commercial 2",
    ACZ: "Activity Centre",
    CCZ: "Capital City",
    DZ: "Docklands",
    CDZ: "Comprehensive Development",
    PDZ: "Priority Development",
  } as Record<string, string>,
};

export function parcelZone(ring: Pt[], zoned: { ring: Pt[]; zoneCode: string }[]): string | null {
  const open = openRing(ring);
  const counts = new Map<string, number>();
  for (const z of zoned) {
    if (!pointInRing(centroidOf(z.ring), open)) continue;
    const code = z.zoneCode.trim().toUpperCase();
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  let best: string | null = null;
  let most = 0;
  for (const [code, n] of counts) if (n > most) [best, most] = [code, n];
  return best;
}

function c55Side(heightM: number): number {
  const c = VIC_STANDARDS.c55;
  const low = Math.min(Math.max(heightM, c.sideLowFromM), c.sideLowToM) - c.sideLowFromM;
  const high = Math.max(0, heightM - c.sideLowToM);
  const stepped = c.sideBaseM + low * c.sideLowRate + high * c.sideHighRate;
  const flat = heightM > c.highAboveM ? c.flatSideHighM : c.flatSideM;
  return Math.min(stepped, flat);
}

export function standardRules(
  zoneCode: string | null,
  storeys: number,
  storeyHeightM: number,
  site: { areaM2: number; frontageM: number },
): StandardRules | null {
  if (!zoneCode) return null;
  const family = normaliseZoneCode(zoneCode);
  const v = VIC_STANDARDS;
  const zone = v.zoneNames[family];
  if (!zone) return null;
  const large = site.areaM2 >= v.largeSite.areaM2 && site.frontageM >= v.largeSite.frontageM;
  const heightKey = family === "HCTZ" ? `HCTZ${zoneCode.trim().toUpperCase().endsWith("1") ? "1" : "2"}` : family;
  const limit = v.heightM[heightKey];
  const capM = limit ? (large && limit.large ? limit.large : limit.base) : null;
  const maxStoreys = capM !== null ? Math.max(1, Math.floor(capM / storeyHeightM + 1e-6)) : null;
  const built = maxStoreys !== null ? Math.min(storeys, maxStoreys) : storeys;
  const heightM = built * storeyHeightM;
  const residential = v.residential.includes(family);
  const clause: 55 | 57 | 58 =
    !residential || built >= 7 ? 58 : built >= 4 && v.zones57.includes(family) ? 57 : 55;
  if (clause === 58) return { clause, zone, maxStoreys, coverageCap: null, sideM: 0, frontM: 0, southM: 0, separationM: null };
  if (clause === 57) {
    const c = v.c57;
    return {
      clause,
      zone,
      maxStoreys,
      coverageCap: v.coverage.c57!,
      sideM: c.sideM,
      frontM: c.frontM,
      southM: heightM > c.highAboveM ? c.southHighM : c.southM,
      separationM: c.separationM,
    };
  }
  const c = v.c55;
  return {
    clause,
    zone,
    maxStoreys,
    coverageCap: v.coverage[family] ?? null,
    sideM: Math.round(c55Side(heightM) * 10) / 10,
    frontM: c.frontM,
    southM: heightM > c.highAboveM ? c.southHighM : c.southM,
    separationM: null,
  };
}

export function rulesWords(r: StandardRules): string {
  if (r.clause === 58) return `Clause 58 in ${r.zone}: no fixed setbacks or coverage, so tower spacing is our own`;
  const parts = [`${r.sideM} m side setbacks`, `${r.frontM} m front`];
  if (r.coverageCap !== null) parts.push(`${Math.round(r.coverageCap * 100)}% coverage`);
  if (r.separationM !== null) parts.push(`${r.separationM} m between buildings`);
  if (r.maxStoreys !== null) parts.push(`up to ${r.maxStoreys} storeys`);
  return `Clause ${r.clause} in ${r.zone}: ${parts.join(", ")}`;
}
