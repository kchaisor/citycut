import { describe, expect, it } from "vitest";
import type { BuildingFeat, Ring } from "../types";
import { skyAllWalls, skyBandIndex, skyScene, skySection } from "./skyAngle";

function box(id: number, x0: number, y0: number, x1: number, y1: number, height: number): BuildingFeat {
  const ring: Ring = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  return { id, ring, holes: [], height, use: "residential", source: "none" };
}

function northPiece(scene: ReturnType<typeof skyScene>, buildingId: number): number {
  return scene.pieces.findIndex((p) => {
    const wall = scene.walls[p.wall]!;
    return wall.buildingId === buildingId && wall.normal[1] > 0.9;
  });
}

describe("skySection", () => {
  it("measures the angle to the top of the building opposite", () => {
    const scene = skyScene({ buildings: [box(1, 0, 0, 30, 10, 12), box(2, 0, 30, 30, 40, 22)], terrain: null, sideM: 500 });
    const section = skySection(scene, northPiece(scene, 1), 2);
    expect(section.worst!.buildingId).toBe(2);
    expect(section.worst!.nearM).toBeCloseTo(20, 1);
    expect(section.angleDeg!).toBeCloseTo((Math.atan(20 / 20) * 180) / Math.PI, 0);
    expect(section.over).toBe(true);
  });

  it("takes the worst of several buildings along the section", () => {
    const scene = skyScene({
      buildings: [box(1, 0, 0, 30, 10, 12), box(2, 0, 20, 30, 25, 4), box(3, 0, 60, 30, 70, 60)],
      terrain: null,
      sideM: 500,
    });
    const section = skySection(scene, northPiece(scene, 1), 2);
    expect(section.obstructions.map((o) => o.buildingId)).toEqual([2, 3]);
    expect(section.worst!.buildingId).toBe(3);
  });

  it("reads under 25° for a low building far away and lower for a higher window", () => {
    const scene = skyScene({ buildings: [box(1, 0, 0, 30, 10, 12), box(2, 0, 50, 30, 60, 20)], terrain: null, sideM: 500 });
    const low = skySection(scene, northPiece(scene, 1), 2);
    const high = skySection(scene, northPiece(scene, 1), 11);
    expect(low.over).toBe(false);
    expect(high.angleDeg!).toBeLessThan(low.angleDeg!);
  });

  it("reads open sky with nothing within 100 m", () => {
    const scene = skyScene({ buildings: [box(1, 0, 0, 30, 10, 12)], terrain: null, sideM: 500 });
    const section = skySection(scene, northPiece(scene, 1), 2);
    expect(section.angleDeg).toBeNull();
    expect(section.over).toBe(false);
  });
});

describe("party walls", () => {
  it("skips a wall with a building under 2 m away", () => {
    const scene = skyScene({ buildings: [box(1, 0, 0, 30, 10, 12), box(2, 0, 11, 30, 20, 30)], terrain: null, sideM: 500 });
    const section = skySection(scene, northPiece(scene, 1), 2);
    expect(section.party).toBe(true);
    expect(section.angleDeg).toBeNull();
    expect(skyAllWalls(scene, 2).angles[northPiece(scene, 1)]).toBeUndefined();
  });
});

describe("skyAllWalls", () => {
  it("bands every wall tall enough to have the window", () => {
    const scene = skyScene({ buildings: [box(1, 0, 0, 30, 10, 12), box(2, 0, 16, 30, 26, 3)], terrain: null, sideM: 500 });
    const all = skyAllWalls(scene, 5);
    const short = scene.pieces.findIndex((p) => scene.walls[p.wall]!.buildingId === 2);
    expect(all.angles[short]).toBeUndefined();
    expect(all.bandLengthM.reduce((a, b) => a + b, 0) + all.openLengthM).toBeGreaterThan(0);
    expect(skyBandIndex(10)).toBe(0);
    expect(skyBandIndex(30)).toBe(1);
    expect(skyBandIndex(50)).toBe(3);
    expect(skyBandIndex(null)).toBeNull();
  });
});
