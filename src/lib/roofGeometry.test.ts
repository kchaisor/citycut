import { describe, expect, it } from "vitest";
import { roofFrame, roofHeightAt, roofedPartGeometry } from "./roofGeometry";
import type { Ring } from "../types";

const rect: Ring = [
  [0, 0],
  [20, 0],
  [20, 10],
  [0, 10],
];

function maxY(ring: Ring, shape: "gable" | "hip" | "pyramid" | "shed", height: number, rise: number): number {
  const geometry = roofedPartGeometry(ring, [], height, 0, { shape, maxRiseM: rise });
  if (!geometry) throw new Error("no geometry");
  const position = geometry.getAttribute("position");
  let top = -Infinity;
  for (let i = 0; i < position.count; i++) top = Math.max(top, position.getY(i));
  return top;
}

describe("roofGeometry", () => {
  it("finds the long axis of a rectangle", () => {
    const frame = roofFrame(rect);
    expect(frame?.hu).toBeCloseTo(10);
    expect(frame?.hv).toBeCloseTo(5);
  });

  it("puts the gable ridge on the centre line and the eaves at the edges", () => {
    const frame = roofFrame(rect);
    if (!frame) throw new Error("no frame");
    expect(roofHeightAt("gable", frame, 3, 10, 5)).toBeCloseTo(3);
    expect(roofHeightAt("gable", frame, 3, 10, 0)).toBeCloseTo(0);
    expect(roofHeightAt("hip", frame, 3, 0, 5)).toBeCloseTo(0);
    expect(roofHeightAt("pyramid", frame, 3, 10, 5)).toBeCloseTo(3);
  });

  it("keeps the ridge at the part height", () => {
    expect(maxY(rect, "hip", 12, 2.5)).toBeCloseTo(12);
    expect(maxY(rect, "gable", 12, 2.5)).toBeCloseTo(12);
  });

  it("falls back to a box when the roof would be too low", () => {
    expect(roofedPartGeometry(rect, [], 12, 0, { shape: "hip", maxRiseM: 0.2 })).toBeNull();
  });
});
