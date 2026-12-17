import { describe, expect, it } from "vitest";
import { buildingStoreys, HEIGHT_BANDS, heightBandFromLayerName, heightBandIndexForStoreys, heightBandLayerName } from "./buildingHeightBands";
import type { BuildingFeat } from "../types";

function building(extra: Partial<BuildingFeat>): BuildingFeat {
  return { id: 1, ring: [], holes: [], height: 12, use: "residential", source: "osm", heightTier: "com", ...extra } as BuildingFeat;
}
import { activeViewStyle, DEFAULT_VIEW3D_DISPLAY, heightViewActive, selectViewStyle3d } from "./view3dDisplay";

describe("building height bands", () => {
  it("puts storeys into six bands: 1–2, 3–5, 6–10, 11–25, 26–50, 51+", () => {
    expect(HEIGHT_BANDS.map((band) => band.label)).toEqual(["1–2", "3–5", "6–10", "11–25", "26–50", "51+"]);
    expect([1, 2, 3, 5, 6, 10, 11, 25, 26, 50, 51, 90].map(heightBandIndexForStoreys)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5,
    ]);
  });

  it("uses recorded storeys, else height over 3 m", () => {
    expect(buildingStoreys(building({ numFloors: 7, height: 44 }))).toBe(7);
    expect(buildingStoreys(building({ developmentFloors: 9, numFloors: 7 }))).toBe(9);
    expect(buildingStoreys(building({ height: 44 }))).toBe(15);
    expect(buildingStoreys(building({ height: 1 }))).toBe(1);
    expect(buildingStoreys(building({ numFloors: 7, height: 44, heightManual: true }))).toBe(15);
    expect(buildingStoreys(building({ numFloors: 3, height: 150 }))).toBe(50);
  });

  it("round-trips a band through its layer name", () => {
    for (let index = 0; index < HEIGHT_BANDS.length; index++) {
      expect(heightBandFromLayerName(heightBandLayerName(index))).toBe(index);
    }
    expect(heightBandFromLayerName("Buildings::Residential")).toBeUndefined();
  });
});

describe("Height view style", () => {
  it("turns Primary and B&W off, and any other style turns Height off", () => {
    const height = selectViewStyle3d(DEFAULT_VIEW3D_DISPLAY, "height", true);
    expect(height.display.primaryView).toBe(false);
    expect(height.display.monoView).toBe(false);
    expect(heightViewActive(height.display)).toBe(true);
    expect(height.colourByUse).toBe(false);
    expect(height.showSource).toBe(false);
    expect(activeViewStyle(height.display, height.colourByUse, height.showSource)).toBe("height");
    for (const style of ["primary", "use", "source", "uniform", "mono"] as const) {
      const next = selectViewStyle3d(height.display, style, false);
      expect(heightViewActive(next.display), style).toBe(false);
      expect(activeViewStyle(next.display, next.colourByUse, next.showSource)).toBe(style);
    }
  });
});
