import { describe, expect, it } from "vitest";
import { lotAtPoint } from "./masterPlanPick";
import type { CityModel, Pt } from "../types";

const center = { lat: -37.8105, lon: 144.952 };

function feature(ring: [number, number][]) {
  return {
    type: "FeatureCollection",
    features: [{ type: "Feature", properties: { parcel_pfi: "123", parcel_spi: "1\\PS1" }, geometry: { type: "Polygon", coordinates: [ring] } }],
  };
}

describe("lotAtPoint", () => {
  it("uses the NSW lot under the click when the cut has cadastre lots", async () => {
    const outer: Pt[] = [[0, 0], [30, 0], [30, 40], [0, 40], [0, 0]];
    const model = { center, sideM: 500, nsw: { lots: [{ outer, holes: [], info: {} }] } } as unknown as CityModel;
    const lot = await lotAtPoint(model, [10, 10], { fetchImpl: async () => null });
    expect(lot.ring).toEqual(outer);
  });

  it("adds the Vicmap parcel under the click in Victoria", async () => {
    const d = 0.0003;
    const ring: [number, number][] = [
      [center.lon - d, center.lat - d],
      [center.lon + d, center.lat - d],
      [center.lon + d, center.lat + d],
      [center.lon - d, center.lat + d],
      [center.lon - d, center.lat - d],
    ];
    const model = { center, sideM: 500, nsw: null } as unknown as CityModel;
    const lot = await lotAtPoint(model, [0, 0], { fetchImpl: async () => feature(ring) });
    expect(lot.ring).not.toBeNull();
    expect(lot.ring!.length).toBeGreaterThanOrEqual(4);
  });

  it("says so and adds nothing when no parcel comes back", async () => {
    const model = { center, sideM: 500, nsw: null } as unknown as CityModel;
    const lot = await lotAtPoint(model, [0, 0], { fetchImpl: async () => null });
    expect(lot.ring).toBeNull();
    if (lot.ring === null) expect(lot.note).toMatch(/No property parcel/);
  });
});
