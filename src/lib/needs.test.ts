import { describe, expect, it } from "vitest";
import type { Pt, RoadFeat } from "../types";
import {
  computeNeeds,
  needsBand,
  overtureParkNeed,
  overturePlaceNeed,
  overturePropsFromTile,
  overtureStopNeed,
  vicmapFoiNeed,
  vicmapRailNeed,
  WALK_M_PER_MIN,
  type NeedPlace,
} from "./needs";

function road(id: number, line: Pt[], extra: Partial<RoadFeat> = {}): RoadFeat {
  return { id, line, width: 6, kind: "road", grade: "local", ...extra };
}

const centre = { kind: "centre" as const, at: [0, 0] as Pt };
const props = (primary: string, extra: Partial<ReturnType<typeof overturePropsFromTile>> = {}) => ({
  primary,
  basic: "",
  confidence: 0.9,
  closed: false,
  ...extra,
});
const noExtras = { schools: false, hospitals: false };

describe("15-minute needs", () => {
  it("sorts Overture places into needs", () => {
    expect(overturePlaceNeed(props("grocery_store"), noExtras)).toBe("food");
    expect(overturePlaceNeed(props("korean_grocery_store"), noExtras)).toBe("food");
    expect(overturePlaceNeed(props("doctors_office"), noExtras)).toBe("health");
    expect(overturePlaceNeed(props("x", { basic: "pharmacy_and_drug_store" }), noExtras)).toBe(null);
    expect(overturePlaceNeed(props("pharmacy"), noExtras)).toBe("health");
    expect(overturePlaceNeed(props("day_care_preschool"), noExtras)).toBe("childcare");
    expect(overturePlaceNeed(props("cafe"), noExtras)).toBe("shops");
    expect(overturePlaceNeed(props("dental_clinic"), noExtras)).toBe(null);
  });

  it("uses Overture schools and hospitals only when asked", () => {
    expect(overturePlaceNeed(props("elementary_school"), noExtras)).toBe(null);
    expect(overturePlaceNeed(props("elementary_school"), { schools: true, hospitals: false })).toBe("school");
    expect(overturePlaceNeed(props("music_school"), { schools: true, hospitals: false })).toBe(null);
    expect(overturePlaceNeed(props("hospital"), noExtras)).toBe(null);
    expect(overturePlaceNeed(props("hospital"), { schools: false, hospitals: true })).toBe("health");
  });

  it("drops closed and low-confidence places", () => {
    expect(overturePlaceNeed(props("cafe", { closed: true }), noExtras)).toBe(null);
    expect(overturePlaceNeed(props("cafe", { confidence: 0.4 }), noExtras)).toBe(null);
  });

  it("reads tile properties", () => {
    const read = overturePropsFromTile({
      taxonomy: JSON.stringify({ primary: "grocery_store", hierarchy: ["shopping"] }),
      basic_category: "food_and_beverage_store",
      confidence: 0.8,
      operating_status: "open",
    });
    expect(read).toEqual({ primary: "grocery_store", basic: "food_and_beverage_store", confidence: 0.8, closed: false });
    expect(overturePropsFromTile({ taxonomy: "not json" }).primary).toBe("");
  });

  it("sorts state layers, stops and parks into needs", () => {
    expect(vicmapFoiNeed("education centre", "primary/secondary school")).toBe("school");
    expect(vicmapFoiNeed("education centre", "university")).toBe(null);
    expect(vicmapFoiNeed("hospital", "general hospital")).toBe("health");
    expect(vicmapFoiNeed("care facility", "child care")).toBe("childcare");
    expect(vicmapFoiNeed("care facility", "aged care")).toBe(null);
    expect(vicmapRailNeed("rail_station")).toBe("transport");
    expect(vicmapRailNeed("bridge_rail_o")).toBe(null);
    expect(overtureStopNeed("transit", "bus_stop")).toBe("transport");
    expect(overtureStopNeed("transit", "bicycle_parking")).toBe(null);
    expect(overtureParkNeed("park", "park", 5000)).toBe("park");
    expect(overtureParkNeed("park", "park", 500)).toBe(null);
    expect(overtureParkNeed("recreation", "playground", 1200)).toBe("park");
  });

  it("walks along streets from the street points near the site, not in a straight line", () => {
    const roads = [road(1, [[0, -1500], [0, 400], [0, 1500]]), road(2, [[0, 400], [600, 400]])];
    const places: NeedPlace[] = [
      { need: "food", name: "Grocer", at: [600, 410], source: "Overture" },
      { need: "food", name: "Far grocer", at: [0, -1300], source: "Overture" },
      { need: "shops", name: "Cut off", at: [600, -400], source: "Overture" },
    ];
    const result = computeNeeds(roads, centre, places);
    if (result.status !== "ready") throw new Error(result.status);
    const food = result.rows.find((row) => row.need === "food")!;
    expect(food.nearest?.name).toBe("Grocer");
    expect(food.nearest!.minutes).toBeCloseTo((350 + 600 + 10) / WALK_M_PER_MIN, 0);
    expect(food.within).toBe(1);
    const shops = result.rows.find((row) => row.need === "shops")!;
    expect(shops.nearest).toBe(null);
    expect(result.metCount).toBe(1);
  });

  it("measures a park from its nearest edge", () => {
    const roads = [road(1, [[0, -1000], [0, 1000]])];
    const park: NeedPlace = {
      need: "park",
      name: "Big park",
      at: [500, 800],
      edge: [[20, 600], [900, 600], [900, 1000], [20, 1000]],
      source: "Overture",
    };
    const result = computeNeeds(roads, centre, [park]);
    if (result.status !== "ready") throw new Error(result.status);
    expect(result.rows.find((row) => row.need === "park")!.nearest!.minutes).toBeCloseTo(570 / WALK_M_PER_MIN, 0);
  });

  it("marks a need whose source failed and leaves it out of the count", () => {
    const roads = [road(1, [[0, -500], [0, 500]])];
    const result = computeNeeds(roads, centre, [{ need: "food", name: "A", at: [5, 100], source: "Overture" }], {
      food: "Source didn't answer",
    });
    if (result.status !== "ready") throw new Error(result.status);
    expect(result.rows.find((row) => row.need === "food")!.unavailable).toBe("Source didn't answer");
    expect(result.metCount).toBe(0);
  });

  it("says when there are no streets", () => {
    expect(computeNeeds([], centre, []).status).toBe("no-streets");
    expect(computeNeeds([road(1, [[300, -500], [300, 500]])], centre, []).status).toBe("no-street-near-site");
  });

  it("bands minutes at 5, 10 and 15", () => {
    expect(needsBand(3)).toBe(0);
    expect(needsBand(5)).toBe(0);
    expect(needsBand(9)).toBe(1);
    expect(needsBand(14.9)).toBe(2);
    expect(needsBand(16)).toBe(3);
  });
});
