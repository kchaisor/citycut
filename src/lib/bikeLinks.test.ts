import { describe, expect, it } from "vitest";
import type { Pt, RoadFeat } from "../types";
import { bikeComponents, computeBikeLinks, findBreaks, mainRoadCoverage, type BikeSeg } from "./bikeLinks";

const seg = (line: Pt[], type: BikeSeg["type"] = "painted"): BikeSeg => ({ type, line, name: "" });
const road = (line: Pt[], extra: Partial<RoadFeat> = {}): RoadFeat => ({ id: 1, line, width: 12, kind: "road", grade: "arterial", ...extra });
const noEdge = () => false;

describe("bike links", () => {
  it("joins lines that meet, including across a tile seam", () => {
    const comps = bikeComponents([seg([[0, 0], [100, 0]]), seg([[100.5, 0.4], [200, 0]]), seg([[0, 500], [100, 500]])]);
    expect(comps[0]).toBe(comps[1]);
    expect(comps[2]).not.toBe(comps[0]);
  });

  it("finds a short break between two routes and ignores long gaps", () => {
    const segs = [seg([[0, 0], [100, 0]]), seg([[160, 0], [300, 0]]), seg([[700, 0], [900, 0]])];
    const breaks = findBreaks(segs, noEdge);
    expect(breaks).toHaveLength(1);
    expect(breaks[0]!.lengthM).toBeCloseTo(60, 5);
  });

  it("does not call a route's end at the cut edge a break", () => {
    const segs = [seg([[0, 0], [100, 0]]), seg([[160, 0], [300, 0]])];
    expect(findBreaks(segs, (p) => p[0] >= 100 && p[0] <= 160)).toHaveLength(0);
  });

  it("does not count a junction end as a break", () => {
    const segs = [seg([[0, 0], [100, 0]]), seg([[100, 0], [100, 100]]), seg([[100, 0], [200, 0]])];
    expect(findBreaks(segs, noEdge)).toHaveLength(0);
  });

  it("measures how much main road has a lane", () => {
    const roads = [road([[0, 0], [1000, 0]]), road([[0, 300], [1000, 300]], { grade: "local" })];
    const coverage = mainRoadCoverage(roads, [seg([[0, 6], [400, 6]]), seg([[400, 6], [1000, 6]], "shared")]);
    expect(coverage.mainRoadKm).toBeCloseTo(1, 3);
    expect(coverage.withLaneKm).toBeCloseTo(0.4, 1);
    expect(coverage.missing).toHaveLength(1);
  });

  it("leaves the main road share out without on-road data", () => {
    const result = computeBikeLinks([road([[0, 0], [1000, 0]])], [seg([[0, 50], [500, 50]], "path")], {
      onRoadData: false,
      nearEdge: noEdge,
    });
    expect(result.mainRoadWithLaneShare).toBe(null);
    expect(result.kmByType.path).toBeCloseTo(0.5, 5);
    expect(result.totalKm).toBeCloseTo(0.5, 5);
  });

  it("skips motorways when it counts main roads", () => {
    const result = computeBikeLinks([road([[0, 0], [1000, 0]], { motorway: true })], [], { onRoadData: true, nearEdge: noEdge });
    expect(result.mainRoadKm).toBe(0);
    expect(result.mainRoadWithLaneShare).toBe(null);
  });
});
