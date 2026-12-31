import { describe, expect, it } from "vitest";
import type { Pt, RoadFeat } from "../types";
import { buildWalkGraph } from "./walkability";
import {
  buildStreetNetwork,
  countThroughRoutes,
  ordinal,
  summariseThrough,
  throughFace,
  throughJob,
  throughStep,
} from "./streetNetwork";

const road = (line: Pt[], name?: string): RoadFeat =>
  ({ kind: "road", line, width: 8, ...(name ? { name } : {}) }) as RoadFeat;

const far = () => 1000;

describe("street network through-movement", () => {
  it("gives each arm of a cross 40% of routes", () => {
    const roads = [
      road([[0, 0], [50, 0], [100, 0]], "East St"),
      road([[0, 0], [-100, 0]], "West St"),
      road([[0, 0], [0, 100]], "North St"),
      road([[0, 0], [0, -100]], "South St"),
    ];
    const network = buildStreetNetwork(buildWalkGraph(roads));
    expect(network.links).toHaveLength(4);
    expect(network.ends.length).toBe(5);
    const counts = countThroughRoutes(throughJob(network, { kind: "cut" }));
    expect(counts.pairs).toBe(10);
    const result = summariseThrough(network, counts, far);
    for (const piece of result.pieces) expect(piece.share).toBeCloseTo(0.4);
    expect(result.top.map((s) => s.label).sort()).toEqual(["East St", "North St", "South St", "West St"]);
  });

  it("splits tied routes around a square", () => {
    const roads = [
      road([[0, 0], [100, 0]]),
      road([[100, 0], [100, 100]]),
      road([[100, 100], [0, 100]]),
      road([[0, 100], [0, 0]]),
      road([[0, 0], [-50, 0]]),
      road([[100, 100], [150, 100]]),
    ];
    const network = buildStreetNetwork(buildWalkGraph(roads));
    const counts = countThroughRoutes(throughJob(network, { kind: "cut" }));
    const result = summariseThrough(network, counts, far);
    const sides = network.links.map((link, i) => ({ link, share: result.pieces[i]!.share })).filter((x) => x.link.lengthM === 200);
    expect(sides).toHaveLength(2);
    expect(sides[0]!.share).toBeCloseTo(sides[1]!.share);
    expect(sides[0]!.share).toBeGreaterThan(0);
  });

  it("counts only routes that start and end inside the walk circle", () => {
    const roads = [road([[-300, 0], [0, 0], [300, 0]], "Long St"), road([[0, 0], [0, 50]], "Short St")];
    const network = buildStreetNetwork(buildWalkGraph(roads));
    const all = countThroughRoutes(throughJob(network, { kind: "cut" }));
    const inside = countThroughRoutes(throughJob(network, { kind: "circle", centre: [0, 0], radiusM: 100 }));
    expect(all.pairs).toBe(6);
    expect(inside.pairs).toBe(1);
  });

  it("leaves pieces near the cut edge unshaded and names the street a building faces", () => {
    const roads = [
      road([[-200, 0], [0, 0]], "Main St"),
      road([[0, 0], [200, 0]], "Main St"),
      road([[0, 0], [0, 80]], "Lane"),
      road([[0, 0], [0, -200]], "Side St"),
    ];
    const network = buildStreetNetwork(buildWalkGraph(roads));
    const counts = countThroughRoutes(throughJob(network, { kind: "cut" }));
    const result = summariseThrough(network, counts, (at) => 250 - Math.max(Math.abs(at[0]), Math.abs(at[1])));
    expect(result.pieces.filter((p) => p.counted).map((p) => p.name)).toEqual(["Lane"]);
    const face = throughFace(result, [[5, 30], [20, 30], [20, 50], [5, 50]]);
    expect(face).toMatchObject({ label: "Lane", rank: 1, of: 1 });
  });

  it("steps shares and writes ranks", () => {
    expect(throughStep(0, 1)).toBe(0);
    expect(throughStep(1, 1)).toBe(3);
    expect(throughStep(0.3, 1)).toBe(2);
    expect([1, 2, 3, 4, 11, 12, 21, 41, 112].map(ordinal)).toEqual([
      "1st", "2nd", "3rd", "4th", "11th", "12th", "21st", "41st", "112th",
    ]);
  });
});
