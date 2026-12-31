import { describe, expect, it } from "vitest";
import { buildCityGroup } from "./buildCity";
import { DEFAULT_BLOCK_SETTINGS, type MasterPlanParcel } from "./masterPlan";
import {
  emptyMasterPlanStore,
  parcelsInCut,
  parseMasterPlanStore,
  planParcels,
  storedParcelFromLocal,
  upsertStoredParcel,
  plannedParcelRings,
  proposedFeatures,
  withMasterPlan,
  withoutParcels,
} from "./masterPlanStore";
import type { AreaFeat, BuildingFeat, CityModel, Pt } from "../types";

const origin = { lat: -37.8136, lon: 144.9631 };

function parcel(): MasterPlanParcel {
  const ring: Pt[] = [
    [-60, -45],
    [60, -45],
    [60, 45],
    [-60, 45],
    [-60, -45],
  ];
  return { id: "a", ring, source: "drawn", settings: { ...DEFAULT_BLOCK_SETTINGS.perimeter } };
}

function mapBuilding(id: number, at: Pt): BuildingFeat {
  const [x, y] = at;
  return {
    id,
    ring: [
      [x - 5, y - 5],
      [x + 5, y - 5],
      [x + 5, y + 5],
      [x - 5, y + 5],
      [x - 5, y - 5],
    ],
    holes: [],
    height: 12,
    use: "commercial",
    source: "osm_tag",
  };
}

describe("master plan store", () => {
  it("round-trips a parcel through lon/lat storage", () => {
    const store = upsertStoredParcel(emptyMasterPlanStore(), storedParcelFromLocal(parcel(), origin));
    const back = parcelsInCut(parseMasterPlanStore(JSON.stringify(store)), origin, 500);
    expect(back).toHaveLength(1);
    expect(back[0]!.ring[0]![0]).toBeCloseTo(-60, 3);
    expect(back[0]!.ring[0]![1]).toBeCloseTo(-45, 3);
    expect(back[0]!.settings.type).toBe("perimeter");
  });

  it("leaves out parcels outside the cut and drops bad entries", () => {
    const store = upsertStoredParcel(emptyMasterPlanStore(), storedParcelFromLocal(parcel(), origin));
    expect(parcelsInCut(store, { lat: origin.lat + 0.1, lon: origin.lon }, 500)).toHaveLength(0);
    expect(parseMasterPlanStore('{"v":1,"parcels":[{"id":"x","lonLat":[[1,2]],"settings":{}}]}').parcels).toHaveLength(0);
    expect(parseMasterPlanStore("not json").parcels).toHaveLength(0);
  });

  it("swaps map buildings inside a parcel for proposed buildings and courtyards", () => {
    const parcels = [parcel()];
    const plans = planParcels(parcels);
    const model = {
      buildings: [mapBuilding(1, [0, 0]), mapBuilding(2, [200, 0])],
      areas: [] as AreaFeat[],
      trees: [{ at: [10, 10] as Pt }, { at: [200, 10] as Pt }],
    };
    const out = withMasterPlan(model, parcels, plans);
    expect(out.buildings.some((b) => b.id === 1)).toBe(false);
    expect(out.buildings.some((b) => b.id === 2)).toBe(true);
    const proposed = out.buildings.filter((b) => b.proposed);
    expect(proposed.filter((b) => b.proposed!.role !== "core").length).toBe(plans[0]!.buildings.length);
    expect(proposed[0]!.height).toBe(18);
    const cores = proposed.filter((b) => b.proposed!.role === "core");
    expect(cores.length).toBe(plans[0]!.homes!.coreCount);
    expect(cores[0]!.height).toBeCloseTo(18 + 2.7);
    expect(out.areas.filter((a) => a.kind === "green").length).toBeGreaterThan(0);
    expect(out.trees).toEqual([{ at: [200, 10] }]);
  });

  it("hides a parcel's blocks and cores while its search plays, and shows both once it stops", () => {
    const plans = planParcels([parcel(), { ...parcel(), id: "other" }]);
    const [first, other] = plans.map((plan) => plan.parcelId);
    const drawn = (searchingId: string | null) => proposedFeatures(plans, searchingId).buildings.map((b) => b.proposed!);
    expect(drawn(first!).every((b) => b.parcelId === other)).toBe(true);
    expect(drawn(first!).some((b) => b.role === "core")).toBe(true);
    expect(drawn(null).filter((b) => b.parcelId === first && b.role === "core").length).toBe(plans[0]!.homes!.coreCount);
  });

  it("puts proposed buildings on their own bucket in 3D and a per-parcel Proposed layer for Rhino", () => {
    const parcels = [parcel()];
    const base = {
      center: origin,
      sideM: 500,
      buildings: [] as BuildingFeat[],
      roads: [],
      areas: [],
      trees: [],
      layers: { buildings: true, roads: false, waterGreen: false, trees: false },
    } as unknown as CityModel;
    const model = withMasterPlan(base, parcels, planParcels(parcels));
    const names = (split: boolean) => {
      const seen = new Set<string>();
      buildCityGroup(model, { splitBuildings: split }).traverse((o) => seen.add(o.name));
      return seen;
    };
    expect(names(false).has("Buildings::Proposed")).toBe(true);
    expect(names(true).has("Proposed::Parcel 1")).toBe(true);
  });
});

describe("planParcels cache", () => {
  it("re-plans only the parcel that changed", () => {
    const ctx = { lat: -37.81, lon: 144.96, roads: [], neighbours: [] };
    const ring = (x: number): Pt[] => [[x, 0], [x + 60, 0], [x + 60, 60], [x, 60], [x, 0]];
    const a: MasterPlanParcel = { id: "a", ring: ring(0), source: "drawn", settings: { ...DEFAULT_BLOCK_SETTINGS.slabs } };
    const b: MasterPlanParcel = { id: "b", ring: ring(200), source: "drawn", settings: { ...DEFAULT_BLOCK_SETTINGS.slabs } };
    const first = planParcels([a, b], ctx);
    const second = planParcels([a, { ...b, settings: { ...b.settings, storeys: 9 } }], ctx);
    expect(second[0]).toBe(first[0]);
    expect(second[1]).not.toBe(first[1]);
  });
});

describe("clearing a parcel", () => {
  const square = (x: number, y: number, s: number): Pt[] => [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]];
  const building = (id: number, ring: Pt[]): BuildingFeat => ({ id, ring, height: 10, use: "residential", source: "none" }) as BuildingFeat;

  it("removes buildings mostly on the lot, even with no blocks yet, and keeps neighbours that only touch it", () => {
    const lot = square(0, 0, 40);
    const model = {
      buildings: [
        building(1, square(5, 5, 10)),
        building(2, square(30, 10, 16)),
        building(3, square(36, 10, 16)),
        building(4, square(100, 100, 10)),
      ],
      areas: [] as AreaFeat[],
    };
    const ids = withoutParcels(model, [lot]).buildings.map((b) => b.id);
    expect(ids).toEqual([3, 4]);
    const parcel: MasterPlanParcel = { id: "x", ring: lot, source: "lot", settings: { ...DEFAULT_BLOCK_SETTINGS.perimeter } };
    const empty = { parcelId: "x", buildings: [], green: [], stats: { parcelAreaM2: 1600, footprintM2: 0, gfaM2: 0, coverage: 0, fsr: 0 }, warning: "Too narrow" };
    expect(plannedParcelRings([parcel], [empty])).toHaveLength(1);
  });
});
