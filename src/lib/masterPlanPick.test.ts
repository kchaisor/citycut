import { describe, expect, it } from "vitest";
import { lotAtPoint, siteParcelRing } from "./masterPlanPick";
import { parseSiteParcelFeature } from "./vicmapSiteParcel";
import type { CityModel, Pt } from "../types";

const center = { lat: -37.8105, lon: 144.952 };

function feature(ring: [number, number][]) {
  return {
    type: "FeatureCollection",
    features: [{ type: "Feature", properties: { parcel_pfi: "123", parcel_spi: "1\\PS1" }, geometry: { type: "Polygon", coordinates: [ring] } }],
  };
}

describe("siteParcelRing", () => {
  const square = (x: number, y: number, half: number): Pt[] => [[x - half, y - half], [x + half, y - half], [x + half, y + half], [x - half, y + half], [x - half, y - half]];
  const round: Pt[] = Array.from({ length: 25 }, (_, i) => [90 + 20 * Math.cos((i * Math.PI) / 12), 20 * Math.sin((i * Math.PI) / 12)]);

  it("takes the largest piece of a lot, not the one with the most corners", () => {
    expect(siteParcelRing({ siteParcelRings: [round, square(0, 0, 60)] })).toEqual(square(0, 0, 60));
    expect(siteParcelRing({ siteParcelRings: [] })).toBeNull();
    expect(siteParcelRing({})).toBeNull();
  });

  it("keeps the largest piece whole when it crosses the edge of the cut", () => {
    const lonLat = (ring: Pt[]) => ring.map(([x, y]) => [center.lon + x / 88000, center.lat + y / 111000]);
    const json = {
      features: [{ properties: { parcel_pfi: "1" }, geometry: { type: "MultiPolygon", coordinates: [[lonLat(square(0, 0, 60))], [lonLat(square(20, 80, 10))]] } }],
    };
    const parcel = parseSiteParcelFeature(json, center, center, 40)!;
    const ring = siteParcelRing({ siteParcelRings: parcel.polygons.map((poly) => poly.outer) })!;
    expect(Math.max(...ring.map((p) => p[0])) - Math.min(...ring.map((p) => p[0]))).toBeGreaterThan(110);
  });
});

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
