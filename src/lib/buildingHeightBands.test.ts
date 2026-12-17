import { describe, expect, it } from "vitest";
import { HEIGHT_BANDS, heightBandFromLayerName, heightBandIndex, heightBandLayerName } from "./buildingHeightBands";
import { activeViewStyle, DEFAULT_VIEW3D_DISPLAY, heightViewActive, selectViewStyle3d } from "./view3dDisplay";

describe("building height bands", () => {
  it("puts heights into six bands: <10, 10–25, 25–50, 50–100, 100–200, 200+", () => {
    expect(HEIGHT_BANDS.map((band) => band.label)).toEqual(["<10", "10–25", "25–50", "50–100", "100–200", "200+"]);
    expect([0, 9.9, 10, 24.9, 25, 49, 50, 99, 100, 199, 200, 320].map(heightBandIndex)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5,
    ]);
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
