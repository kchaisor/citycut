import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BUILDING_EDGE_THRESHOLD_DEG } from "./buildingEdges";
import { buildMassingGroup } from "./massingScene";
import { withMassingEdges } from "./massingEdges";
import { qaSchemeMassing } from "./qaSchemeFixture";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";

function outlinePositions(group: THREE.Group): number[][] {
  return group.children
    .filter((child): child is LineSegments2 => child instanceof LineSegments2)
    .map((line) => {
      const start = line.geometry.getAttribute("instanceStart") as THREE.InterleavedBufferAttribute;
      const end = line.geometry.getAttribute("instanceEnd") as THREE.InterleavedBufferAttribute;
      const out: number[] = [];
      for (let i = 0; i < start.count; i++) out.push(start.getX(i), start.getY(i), start.getZ(i), end.getX(i), end.getY(i), end.getZ(i));
      return out;
    });
}

describe("precomputed massing outlines", () => {
  const origin = { lon: 144.9645, lat: -37.8216 };

  it("give the same outline as computing edges in the view", () => {
    const plain = qaSchemeMassing(0);
    const withEdges = withMassingEdges(plain);
    expect(withEdges.edgePositions!.length).toBeGreaterThan(0);
    const a = outlinePositions(buildMassingGroup([plain], origin, 55)!);
    const b = outlinePositions(buildMassingGroup([withEdges], origin, 55)!);
    expect(b.length).toBe(a.length);
    for (let i = 0; i < a.length; i++) {
      expect(b[i]!.length).toBe(a[i]!.length);
      for (let k = 0; k < a[i]!.length; k++) expect(b[i]![k]!).toBeCloseTo(a[i]![k]!, 3);
    }
  });

  it("keeps each building's own edges", () => {
    const parsed = withMassingEdges(qaSchemeMassing(0));
    for (const building of parsed.buildings) {
      expect(building.edgeEnd! - building.edgeStart!).toBeGreaterThan(0);
      expect((building.edgeEnd! - building.edgeStart!) % 6).toBe(0);
    }
    expect(BUILDING_EDGE_THRESHOLD_DEG).toBe(25);
  });
});
