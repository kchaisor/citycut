import { describe, expect, it } from "vitest";
import { windSeasonSheetFilename, windSeasonSheetsZipName, windSeasonSheetViewName } from "./windSheet";
import { DEFAULT_WIND_SETTINGS } from "./windState";
import {
  windPlanReadyFor,
  windSeasonSettings,
  windSheetSkipWarning,
  type WindPlanSheetState,
} from "../components/model/useWindSheetExport";

const MELBOURNE = { lat: -37.8136, lon: 144.9631 };

describe("wind season sheet files", () => {
  it("names each sheet by site and season, and the zip by site", () => {
    expect(windSeasonSheetFilename("Carlton VIC", MELBOURNE, "annual")).toBe("CityCut_carlton-vic_Wind_Annual.png");
    expect(windSeasonSheetFilename("Carlton VIC", MELBOURNE, "winter")).toBe("CityCut_carlton-vic_Wind_Winter.png");
    expect(windSeasonSheetsZipName("Carlton VIC", MELBOURNE)).toBe("CityCut_carlton-vic_Wind_Sheets.zip");
  });

  it("titles the sheet with the map on screen", () => {
    expect(windSeasonSheetViewName("speed")).toBe("Wind Rose · Wind speed");
    expect(windSeasonSheetViewName("comfort")).toBe("Wind Rose · Pedestrian comfort");
  });
});

describe("windSeasonSettings", () => {
  it("sets the season and all day, clears any design wind, and keeps the rest", () => {
    const original = { ...DEFAULT_WIND_SETTINGS, enabled: false, period: "summer" as const, daypart: "morning" as const, designWind: "design-south" as const };
    const next = windSeasonSettings(original, "winter");
    expect(next).toEqual({ ...original, period: "winter", daypart: "all", designWind: null });
    expect(next.enabled).toBe(false);
  });
});

describe("windPlanReadyFor", () => {
  const ready: WindPlanSheetState = { period: "winter", daypart: "all", designWind: null, mapShown: true, hasData: true, ready: true };

  it("waits until the wind map is for the requested season, all day, with no design wind", () => {
    expect(windPlanReadyFor(ready, "winter")).toBe("ready");
    expect(windPlanReadyFor(ready, "summer")).toBe("waiting");
    expect(windPlanReadyFor({ ...ready, daypart: "morning" }, "winter")).toBe("waiting");
    expect(windPlanReadyFor({ ...ready, designWind: "design-south" as const }, "winter")).toBe("waiting");
    expect(windPlanReadyFor({ ...ready, ready: false }, "winter")).toBe("waiting");
  });

  it("reports a season with no records, and does not wait on the map in Flow view", () => {
    expect(windPlanReadyFor({ ...ready, hasData: false }, "winter")).toBe("no-data");
    expect(windPlanReadyFor({ ...ready, mapShown: false, ready: false }, "winter")).toBe("ready");
  });
});

describe("windSheetSkipWarning", () => {
  it("names skipped seasons by reason and stays quiet when none were skipped", () => {
    expect(windSheetSkipWarning([], [])).toBeNull();
    expect(windSheetSkipWarning(["Winter"], [])).toBe("Skipped Winter: no wind records for this station.");
    expect(windSheetSkipWarning([], ["Spring"])).toBe("Skipped Spring: the wind map did not finish calculating.");
  });
});
