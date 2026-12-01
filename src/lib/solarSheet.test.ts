// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { A3_SHEET_SIZES, sheetLayout, type SheetStyle } from "./a3Sheet";
import { SUN_STUDY_DATES } from "./solar";
import { drawSolarSheet, solarNoonAltitudeDeg, solarSheetFilename, solarSheetInput, solarSheetsZipName, type SolarSheetDate } from "./solarSheet";
import { windSheetLayout } from "./windSheet";
import { solarSheetSkipWarning, sunHoursReadyFor, type SunHoursSheetState } from "../components/model/useSolarSheetExport";

const MELBOURNE = { lat: -37.8136, lon: 144.9631 };
const STYLE: SheetStyle = { page: "white", ink: "black", inkMuted: "grey", rule: "grey", sans: "sans-serif", mono: "monospace" };
const RESOLUTION = { cellM: 3, stepMinutes: 15, targetCellM: 3, degraded: false };
const [WINTER, EQUINOX, SUMMER]: readonly SolarSheetDate[] = SUN_STUDY_DATES;

function stubContext() {
  const texts: string[] = [];
  const target: Record<string, unknown> = {
    measureText: (value: string) => ({ width: value.length * 9 }),
    fillText: (value: string) => void texts.push(value),
    createLinearGradient: () => ({ addColorStop: () => undefined }),
  };
  const ctx = new Proxy(target, {
    get: (store, key: string) => (key in store ? store[key] : () => undefined),
    set: (store, key: string, value) => {
      store[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, texts };
}

function input(date: SolarSheetDate = WINTER, window: "day" | "9to3" = "day") {
  return solarSheetInput({ siteName: "Carlton VIC", center: MELBOURNE, year: 2026, date, window, pickedOnly: false, maxHours: 9.5, resolution: RESOLUTION });
}

describe("solarSheetInput", () => {
  it("titles each sheet with the date name and label, and lists the window, noon sun and daylight", () => {
    const sheet = input();
    expect(sheet.title).toBe("Winter solstice · 21 Jun");
    expect(sheet.subtitle).toBe("Solar Study · Direct sun hours");
    expect(sheet.figures[0]).toBe("Window Whole day");
    expect(sheet.figures[1]).toMatch(/^Noon sun \d+\.\d°$/);
    expect(sheet.figures[2]).toMatch(/^Daylight \d+h \d{2}m$/);
    expect(input(EQUINOX, "9to3").figures[0]).toBe("Window 9am–3pm");
  });

  it("gives the noon sun about 29° in winter and 76° in summer for Melbourne", () => {
    expect(solarNoonAltitudeDeg(MELBOURNE, 2026, WINTER.month, WINTER.day)).toBeCloseTo(28.8, 0);
    expect(solarNoonAltitudeDeg(MELBOURNE, 2026, SUMMER.month, SUMMER.day)).toBeCloseTo(75.6, 0);
  });

  it("uses the on-screen legend ticks and footnotes", () => {
    const sheet = input();
    expect(sheet.ticks).toEqual(["0 h", "2.4", "4.8", "7.1", "9.5 h"]);
    expect(sheet.legendNotes).toEqual(["3 m grid · 15 min steps", "ground, roofs, walls · full daylight"]);
  });
});

describe("drawSolarSheet", () => {
  it.each(Object.entries(A3_SHEET_SIZES))("draws the site, title, figures, legend and source notes at %s size", (_, size) => {
    const { ctx, texts } = stubContext();
    const sheet = input();
    const frame = { metresAcross: 600, northRad: 0 };
    const metrics = drawSolarSheet(ctx, sheetLayout(size.width, size.height), { source: {} as CanvasImageSource, width: 1600, height: 1100, frame }, sheet, STYLE, { transparent: false });
    expect(texts).toEqual(expect.arrayContaining(["Carlton VIC", "Solar Study · Direct sun hours", "Winter solstice · 21 Jun", ...sheet.figures, "DIRECT SUN HOURS", ...sheet.ticks, ...sheet.legendNotes]));
    expect(texts).toContain("Direct sun only, no cloud or diffuse light");
    expect(metrics.furniture).not.toBeNull();
    expect(metrics.furniture!.top).toBeGreaterThan(metrics.legendEnd);
    expect(metrics.furniture!.bottom).toBeLessThan(metrics.notesRule);
  });

  it("shares the wind sheet's map area and column", () => {
    const solar = sheetLayout(2480, 1754);
    const wind = windSheetLayout(2480, 1754);
    expect(solar.main).toEqual(wind.main);
    expect(solar.column).toEqual(wind.column);
    expect(solar.margin).toBe(wind.margin);
  });
});

describe("solar sheet files", () => {
  it("names each sheet by site and date, and the zip by site", () => {
    expect(solarSheetFilename("Carlton VIC", MELBOURNE, WINTER)).toBe("CityCut_carlton-vic_SunHours_21Jun.png");
    expect(solarSheetsZipName("Carlton VIC", MELBOURNE)).toBe("CityCut_carlton-vic_SunHours_Sheets.zip");
  });
});

describe("sunHoursReadyFor", () => {
  const ready: SunHoursSheetState = {
    hasResult: true,
    pending: false,
    pendingSurfaces: false,
    study: { month: 6, day: 21, window: "day" },
    scaleMaxHours: 9,
    resolution: RESOLUTION,
  };

  it("waits until the result is for the requested date and window and nothing is pending", () => {
    expect(sunHoursReadyFor(ready, WINTER, "day")).toBe(true);
    expect(sunHoursReadyFor(ready, EQUINOX, "day")).toBe(false);
    expect(sunHoursReadyFor(ready, WINTER, "9to3")).toBe(false);
    expect(sunHoursReadyFor({ ...ready, pending: true }, WINTER, "day")).toBe(false);
    expect(sunHoursReadyFor({ ...ready, pendingSurfaces: true }, WINTER, "day")).toBe(false);
    expect(sunHoursReadyFor({ ...ready, hasResult: false }, WINTER, "day")).toBe(false);
  });

  it("names skipped dates and stays quiet when none were skipped", () => {
    expect(solarSheetSkipWarning([])).toBeNull();
    expect(solarSheetSkipWarning(["21 Jun"])).toBe("Skipped 21 Jun: sun hours did not finish calculating.");
  });
});
