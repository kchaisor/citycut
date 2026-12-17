// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { exportKind, initAnalytics, track } from "./analytics";
import { aiFilename, downloadBlob, fileStem, pngFilename, sitePlan3dmFilename, svgFilename } from "./download";
import { sunStudySiteSlug, sunStudyZipName } from "./sunStudyExport";
import { SUN_STUDY_DATES } from "./solar";
import { solarSheetFilename, solarSheetsZipName } from "./solarSheet";
import { windSeasonSheetFilename, windSeasonSheetsZipName } from "./windSheet";
import { viewPngFilenames, viewsZipName } from "./namedViews";
import type { CityModel } from "../types";

const model = { center: { lat: -37.8136, lon: 144.9631 }, sideM: 400, placeLabel: "Melbourne CBD" } as CityModel;
const center = model.center;

afterEach(() => {
  vi.unstubAllEnvs();
  document.head.querySelectorAll("script").forEach((node) => node.remove());
  delete window.umami;
  vi.restoreAllMocks();
});

describe("exportKind", () => {
  const stem = fileStem(model);
  const site = sunStudySiteSlug(model.placeLabel, center);
  const cases: Array<[string, string]> = [
    [`${stem}.3dm`, "3dm"],
    [sitePlan3dmFilename(model, 500), "3dm"],
    [aiFilename(model, "view"), "ai"],
    [aiFilename(model, "site", 500), "ai"],
    [aiFilename(model, "figure", 500), "ai"],
    [aiFilename(model, "exploded", 500), "ai"],
    [aiFilename(model, "isometric", 500), "ai"],
    [svgFilename(model, "site", 500), "svg"],
    [svgFilename(model, "figure", 500), "svg"],
    [svgFilename(model, "isometric", 500), "svg"],
    [pngFilename(model), "png"],
    [sunStudyZipName(site, { year: 2026, month: 12, day: 21 }), "sun-zip"],
    [solarSheetFilename(model.placeLabel, center, SUN_STUDY_DATES[0]), "solar-sheets"],
    [solarSheetsZipName(model.placeLabel, center), "solar-sheets"],
    [windSeasonSheetFilename(model.placeLabel, center, "summer"), "wind-sheets"],
    [windSeasonSheetsZipName(model.placeLabel, center), "wind-sheets"],
    [viewsZipName(stem), "views-zip"],
    [viewPngFilenames([{ name: "Street view" }])[0]!, "views-zip"],
    [`${stem}-section-knife-1.svg`, "section"],
    [`${stem}-section-knife-1.3dm`, "section"],
    ["citycut-building-heights.json", "json"],
    ["notes.txt", "other"],
  ];
  it.each(cases)("%s -> %s", (filename, kind) => {
    expect(exportKind(filename)).toBe(kind);
  });
});

describe("initAnalytics", () => {
  it("adds no script when the id is unset", () => {
    vi.stubEnv("VITE_UMAMI_WEBSITE_ID", "");
    initAnalytics();
    expect(document.querySelectorAll("script")).toHaveLength(0);
  });

  it("adds exactly one script when the id is set, even if called twice", () => {
    vi.stubEnv("VITE_UMAMI_WEBSITE_ID", "site-id");
    initAnalytics();
    initAnalytics();
    const scripts = document.querySelectorAll("script");
    expect(scripts).toHaveLength(1);
    const script = scripts[0]!;
    expect(script.getAttribute("src")).toBe("https://cloud.umami.is/script.js");
    expect(script.getAttribute("data-website-id")).toBe("site-id");
    expect(script.getAttribute("data-domains")).toBe("citycut.kchaisor.com,citycut-kchai.vercel.app,kchaisor.github.io");
    expect(script.getAttribute("data-do-not-track")).toBe("true");
    expect(script.defer).toBe(true);
  });
});

describe("track", () => {
  it("does nothing without window.umami", () => {
    expect(() => track("export", { format: "png" })).not.toThrow();
  });

  it("forwards to window.umami and never throws", () => {
    const spy = vi.fn();
    window.umami = { track: spy };
    track("export", { format: "png" });
    expect(spy).toHaveBeenCalledWith("export", { format: "png" });
    window.umami = {
      track: () => {
        throw new Error("boom");
      },
    };
    expect(() => track("export")).not.toThrow();
  });
});

describe("downloadBlob", () => {
  it("tracks the export by format", () => {
    const spy = vi.fn();
    window.umami = { track: spy };
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    downloadBlob(pngFilename(model), new Blob(["x"]));
    expect(spy).toHaveBeenCalledWith("export", { format: "png" });
  });
});
